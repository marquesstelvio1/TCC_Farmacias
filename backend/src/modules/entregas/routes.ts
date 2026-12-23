import { Router } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { pool } from '../../db';
import { auth, authorize, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { logger } from '../../utils/logger';

const router = Router();

router.use(auth, authorize('estafeta'));

const updatePerfilSchema = z.object({
  telefone: z.string().trim().min(6, 'Telefone inválido').max(20),
  tipo_veiculo: z.enum(['moto', 'carro', 'bicicleta', 'outro']),
  matricula: z.string().trim().max(30).optional().nullable(),
  marca_modelo: z.string().trim().max(120).optional().nullable(),
  bi_passaporte_numero: z.string().trim().max(60).optional().nullable(),
});

const recargaSchema = z.object({
  valor_aoa: z.coerce.number().min(500, 'O valor mínimo de recarga é 500 AOA').max(1000000),
  metodo: z.enum(['transferencia', 'multicaixa_express', 'deposito']).default('transferencia'),
  referencia: z.string().trim().min(3, 'Referência obrigatória').max(120),
});

const deleteContaSchema = z.object({
  senha: z.string().min(1, 'Palavra-passe obrigatória para confirmar eliminação'),
});

// GET /api/entregas/estafeta/perfil
router.get('/estafeta/perfil', async (req: AuthenticatedRequest, res) => {
  try {
    const estafetaId = req.user!.id;
    const result = await pool.query(
      `SELECT u.id, u.nome, u.email, u.telefone, u.ativo, u.criado_em,
              p.bi_passaporte_numero, p.bi_passaporte_url, p.livrete_url,
              p.tipo_veiculo, p.matricula, p.marca_modelo,
              p.status_candidatura, p.motivo_rejeicao, p.aprovado_em,
              COALESCE(p.saldo_aoa, 0) AS saldo_aoa,
              COALESCE(e.online, false) AS online,
              COALESCE(e.em_entrega, false) AS em_entrega
       FROM usuarios u
       LEFT JOIN estafetas_perfis p ON p.estafeta_id = u.id
       LEFT JOIN estafetas_estado e ON e.estafeta_id = u.id
       WHERE u.id = $1 AND u.tipo = 'estafeta'`,
      [estafetaId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Estafeta não encontrado' });
    }

    const row = result.rows[0];
    const saldoAoa = Number(row.saldo_aoa || 0);
    const elegivelChamadas =
      Boolean(row.ativo) && row.status_candidatura === 'aprovada' && saldoAoa >= 500;

    res.json({
      ...row,
      saldo_aoa: saldoAoa,
      elegivel_chamadas: elegivelChamadas,
      saldo_minimo_aoa: 500,
    });
  } catch (error) {
    logger.error('Erro ao obter perfil do estafeta', error);
    res.status(500).json({ error: 'Erro ao carregar perfil' });
  }
});

// PUT /api/entregas/estafeta/perfil — atualizar telefone e veículo
router.put('/estafeta/perfil', validate(updatePerfilSchema), async (req: AuthenticatedRequest, res) => {
  const estafetaId = req.user!.id;
  const { telefone, tipo_veiculo, matricula, marca_modelo, bi_passaporte_numero } = req.body;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query(
      `UPDATE usuarios SET telefone = $1 WHERE id = $2 AND tipo = 'estafeta'`,
      [telefone, estafetaId]
    );

    const perfilRes = await client.query(
      `UPDATE estafetas_perfis
       SET tipo_veiculo = $1,
           matricula = $2,
           marca_modelo = $3,
           bi_passaporte_numero = COALESCE($4, bi_passaporte_numero),
           atualizado_em = NOW()
       WHERE estafeta_id = $5
       RETURNING *`,
      [
        tipo_veiculo,
        matricula ? matricula.toUpperCase() : null,
        marca_modelo || null,
        bi_passaporte_numero || null,
        estafetaId,
      ]
    );

    await client.query('COMMIT');
    logger.info(`Perfil de estafeta atualizado (id=${estafetaId})`);
    res.json({ telefone, perfil: perfilRes.rows[0] || null });
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error(`Erro ao atualizar perfil do estafeta id=${estafetaId}`, error);
    res.status(500).json({ error: 'Erro ao atualizar perfil' });
  } finally {
    client.release();
  }
});

// GET /api/entregas/estafeta/recargas
router.get('/estafeta/recargas', async (req: AuthenticatedRequest, res) => {
  try {
    const estafetaId = req.user!.id;
    const result = await pool.query(
      `SELECT id, valor_aoa, metodo, referencia, status, criado_em, confirmado_em
       FROM estafetas_recargas
       WHERE estafeta_id = $1
       ORDER BY criado_em DESC
       LIMIT 50`,
      [estafetaId]
    );
    res.json(result.rows.map((r) => ({ ...r, valor_aoa: Number(r.valor_aoa) })));
  } catch (error) {
    logger.error('Erro ao listar recargas do estafeta', error);
    res.status(500).json({ error: 'Erro ao carregar recargas' });
  }
});

// POST /api/entregas/estafeta/recargas — pedido de recarga (>= 500 AOA)
router.post('/estafeta/recargas', validate(recargaSchema), async (req: AuthenticatedRequest, res) => {
  try {
    const estafetaId = req.user!.id;
    const { valor_aoa, metodo, referencia } = req.body;

    const perfilRes = await pool.query(
      `SELECT status_candidatura FROM estafetas_perfis WHERE estafeta_id = $1`,
      [estafetaId]
    );

    if (perfilRes.rows.length === 0 || perfilRes.rows[0].status_candidatura !== 'aprovada') {
      return res.status(403).json({
        error: 'A sua candidatura precisa de estar aprovada pelo administrador antes de fazer recargas',
      });
    }

    const result = await pool.query(
      `INSERT INTO estafetas_recargas (estafeta_id, valor_aoa, metodo, referencia, status)
       VALUES ($1, $2, $3, $4, 'pendente')
       RETURNING id, valor_aoa, metodo, referencia, status, criado_em`,
      [estafetaId, valor_aoa, metodo, referencia]
    );

    logger.info(`Pedido de recarga criado (estafeta=${estafetaId}, valor=${valor_aoa} AOA)`);
    res.status(201).json({ ...result.rows[0], valor_aoa: Number(result.rows[0].valor_aoa) });
  } catch (error) {
    logger.error('Erro ao criar recarga de estafeta', error);
    res.status(500).json({ error: 'Erro ao registar recarga' });
  }
});

// DELETE /api/entregas/estafeta/conta — deleção da própria conta
router.delete('/estafeta/conta', validate(deleteContaSchema), async (req: AuthenticatedRequest, res) => {
  try {
    const estafetaId = req.user!.id;
    const { senha } = req.body;

    const userRes = await pool.query(
      `SELECT id, senha FROM usuarios WHERE id = $1 AND tipo = 'estafeta'`,
      [estafetaId]
    );
    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: 'Conta não encontrada' });
    }

    const valida = await bcrypt.compare(senha, userRes.rows[0].senha);
    if (!valida) {
      return res.status(401).json({ error: 'Palavra-passe incorreta' });
    }

    const ativaRes = await pool.query(
      `SELECT 1 FROM entregas
       WHERE estafeta_id = $1 AND status IN ('atribuido', 'recolhido', 'em_rota')
       LIMIT 1`,
      [estafetaId]
    );
    if (ativaRes.rows.length > 0) {
      return res.status(409).json({
        error: 'Não é possível eliminar a conta com uma entrega ativa em curso',
      });
    }

    await pool.query(`DELETE FROM usuarios WHERE id = $1 AND tipo = 'estafeta'`, [estafetaId]);
    logger.info(`Conta de estafeta eliminada pelo próprio (id=${estafetaId})`);
    res.json({ message: 'Conta eliminada com sucesso' });
  } catch (error) {
    logger.error('Erro ao eliminar conta de estafeta', error);
    res.status(500).json({ error: 'Erro ao eliminar conta' });
  }
});

export { router as entregasRoutes };
