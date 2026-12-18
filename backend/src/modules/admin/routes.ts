import { Router } from 'express';
import { pool } from '../../db';
import { adminAuth, AuthenticatedRequest } from '../../middleware/adminAuth';
import { validate } from '../../middleware/validate';
import { createFarmaciaSchema, updateFarmaciaSchema, idParamSchema } from './farmaciasSchemas';
import { acompanhamentoRoutes } from './acompanhamento';
import {
  getMarcas, criarMarca, atualizarMarca, excluirMarca, uploadLogo,
  getTransacoes, criarTransacao, getMetricasFinanceiras, getResumoEstafetas,
  liquidarEstafeta, confirmarGanhos,
} from './financeController';
import { marcaSchema, marcasQuerySchema, transacaoSchema, transacoesQuerySchema, estafetaLiquidacaoSchema, confirmarSchema } from './financeSchemas';
import { logoUploadSingle } from '../../middleware/upload';
import bcrypt from 'bcrypt';
import { logger } from '../../utils/logger';

const SUPERADMIN_ID = 0;

const router = Router();

// Acompanhamento com IA (métricas, relatório e chat) — definido em ./acompanhamento
router.use('/', acompanhamentoRoutes);

// Listar usuários (apenas admin/superadmin)
router.get('/usuarios', adminAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const result = await pool.query(
      'SELECT id, nome, email, tipo, telefone, ativo, criado_em FROM usuarios ORDER BY criado_em DESC'
    );
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Criar usuário (apenas admin/superadmin)
router.post('/usuarios', adminAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { nome, email, senha, tipo, telefone } = req.body;

    if (!nome || !email || !senha || !tipo) {
      return res.status(400).json({ error: 'Campos obrigatórios: nome, email, senha, tipo' });
    }

    const senhaHash = await bcrypt.hash(senha, 12);
    const result = await pool.query(
      'INSERT INTO usuarios (nome, email, senha, tipo, telefone) VALUES ($1, $2, $3, $4, $5) RETURNING id, nome, email, tipo, telefone, ativo, criado_em',
      [nome, email, senhaHash, tipo, telefone]
    );
    logger.info(`admin criou utilizador id=${result.rows[0].id} tipo=${tipo}`);

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Email já cadastrado' });
    }
    res.status(500).json({ error: error.message });
  }
});

// Atualizar usuário (apenas admin/superadmin)
router.put('/usuarios/:id', adminAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { nome, email, tipo, telefone, ativo } = req.body;

    const userId = parseInt(id);
    if (userId === SUPERADMIN_ID) {
      return res.status(403).json({ error: 'Superadmin não pode ser alterado' });
    }

    // Não permite alterar tipo de um usuário admin para não-admin se o solicitante não for superadmin
    if (tipo && tipo !== 'admin' && req.user?.tipo !== 'superadmin') {
      const targetUser = await pool.query('SELECT tipo FROM usuarios WHERE id = $1', [userId]);
      if (targetUser.rows.length > 0 && targetUser.rows[0].tipo === 'admin') {
        return res.status(403).json({ error: 'Não é permitido alterar o tipo de um administrador' });
      }
    }

    const result = await pool.query(
      'UPDATE usuarios SET nome = $1, email = $2, tipo = $3, telefone = $4, ativo = $5 WHERE id = $6 RETURNING id, nome, email, tipo, telefone, ativo, criado_em',
      [nome, email, tipo, telefone, ativo, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Excluir usuário (apenas admin/superadmin)
router.delete('/usuarios/:id', adminAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;

    const userId = parseInt(id);
    if (userId === SUPERADMIN_ID) {
      return res.status(403).json({ error: 'Superadmin não pode ser excluído' });
    }

    const result = await pool.query('DELETE FROM usuarios WHERE id = $1 RETURNING id', [userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    res.json({ message: 'Usuário excluído com sucesso' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Listar farmácias (apenas admin/superadmin)
router.get('/farmacias', adminAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const result = await pool.query(
      `SELECT id, nome, cnpj, cidade, bairro, rua, numero, cep, telefone, email,
              responsavel, estado, ativa, criado_em, atualizado_em
       FROM farmacias ORDER BY atualizado_em DESC`
    );
    res.json(result.rows);
  } catch (error: any) {
    logger.error('Erro ao listar farmácias', error);
    res.status(500).json({ error: 'Erro ao carregar farmácias' });
  }
});

// Criar farmácia (apenas admin/superadmin) — nova adesão entra em "em_analise"
router.post('/farmacias', adminAuth, validate(createFarmaciaSchema), async (req: AuthenticatedRequest, res) => {
  try {
    const { nome, cnpj, cidade, bairro, rua, numero, cep, telefone, email, responsavel, estado } = req.body;
    const estadoFinal = estado || 'em_analise';

    const result = await pool.query(
      `INSERT INTO farmacias (nome, cnpj, cidade, bairro, rua, numero, cep, telefone, email, responsavel, estado, ativa)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
      [nome, cnpj, cidade, bairro, rua, numero, cep, telefone ?? null, email ?? null, responsavel ?? null, estadoFinal, estadoFinal === 'ativa']
    );

    logger.info(`Farmácia criada id=${result.rows[0].id} nif=${cnpj} estado=${estadoFinal} por usuário=${req.user?.id}`);
    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    if (error.code === '23505') {
      logger.warn(`NIF duplicado no POST /admin/farmacias (usuário=${req.user?.id})`);
      return res.status(400).json({ error: 'NIF já registado' });
    }
    logger.error('Erro ao criar farmácia', error);
    res.status(500).json({ error: 'Erro ao criar farmácia' });
  }
});

// Atualizar farmácia (apenas admin/superadmin)
router.put('/farmacias/:id', adminAuth, validate(idParamSchema, 'params'), validate(updateFarmaciaSchema), async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { nome, cnpj, cidade, bairro, rua, numero, cep, telefone, email, responsavel, estado, ativa } = req.body;
    const estadoFinal = estado || (ativa === true ? 'ativa' : 'inativa');

    const result = await pool.query(
      `UPDATE farmacias SET nome = $1, cnpj = $2, cidade = $3, bairro = $4, rua = $5, numero = $6,
              cep = $7, telefone = $8, email = $9, responsavel = $10, estado = $11, ativa = $12,
              atualizado_em = NOW()
       WHERE id = $13 RETURNING *`,
      [nome, cnpj, cidade, bairro, rua, numero, cep, telefone ?? null, email ?? null, responsavel ?? null, estadoFinal, estadoFinal === 'ativa', id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Farmácia não encontrada' });
    }

    logger.info(`Farmácia atualizada id=${id} estado=${estadoFinal} por usuário=${req.user?.id}`);
    res.json(result.rows[0]);
  } catch (error: any) {
    if (error.code === '23505') {
      logger.warn(`NIF duplicado no PUT /admin/farmacias id=${req.params.id} (usuário=${req.user?.id})`);
      return res.status(400).json({ error: 'NIF já registado' });
    }
    logger.error(`Erro ao atualizar farmácia id=${req.params.id}`, error);
    res.status(500).json({ error: 'Erro ao atualizar farmácia' });
  }
});

// Excluir farmácia (apenas admin/superadmin)
router.delete('/farmacias/:id', adminAuth, validate(idParamSchema, 'params'), async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query('DELETE FROM farmacias WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Farmácia não encontrada' });
    }

    logger.info(`Farmácia excluída id=${id} por usuário=${req.user?.id}`);
    res.json({ message: 'Farmácia excluída com sucesso' });
  } catch (error: any) {
    logger.error(`Erro ao excluir farmácia id=${req.params.id}`, error);
    res.status(500).json({ error: 'Erro ao excluir farmácia' });
  }
});

// Dashboard com métricas gerais (apenas admin/superadmin)
router.get('/dashboard', adminAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const [
      usuarios,
      farmacias,
      encomendas,
      encomendasHoje,
      encomendasOntem,
      farmaciasAtivas,
      farmaciasSemana,
      estafetasAtivos,
      estafetasEmEntrega,
      tempoMedio,
      volume7,
      recentes,
      adesoesPendentes,
      estafetasAnalise,
    ] = await Promise.all([
      pool.query("SELECT count(*) as total FROM usuarios WHERE tipo = 'cliente'"),
      pool.query('SELECT count(*) as total FROM farmacias'),
      pool.query('SELECT count(*) as total FROM encomendas'),
      pool.query("SELECT count(*) as total FROM encomendas WHERE criado_em >= date_trunc('day', NOW())"),
      pool.query(
        "SELECT count(*) as total FROM encomendas WHERE criado_em >= date_trunc('day', NOW()) - INTERVAL '1 day' AND criado_em < date_trunc('day', NOW())"
      ),
      pool.query("SELECT count(*) as total FROM farmacias WHERE estado = 'ativa'"),
      pool.query("SELECT count(*) as total FROM farmacias WHERE criado_em > NOW() - INTERVAL '7 days'"),
      pool.query("SELECT count(*) as total FROM usuarios WHERE tipo = 'estafeta' AND ativo = true"),
      pool.query("SELECT count(*) as total FROM entregas WHERE status NOT IN ('entregue', 'cancelada')"),
      pool.query(
        `SELECT ROUND(AVG(EXTRACT(EPOCH FROM (ent.criado_em - enc.criado_em))) / 60) AS minutos
         FROM entregas ent JOIN encomendas enc ON enc.id = ent.encomenda_id`
      ),
      pool.query(
        `WITH dias AS (SELECT generate_series((NOW()::date - 6), NOW()::date, '1 day')::date AS d)
         SELECT to_char(d, 'YYYY-MM-DD') AS dia, COUNT(e.id)::int AS qtd
         FROM dias LEFT JOIN encomendas e ON e.criado_em::date = dias.d
         GROUP BY d ORDER BY d`
      ),
      pool.query(
        `SELECT e.id, e.status, e.total, e.criado_em, f.nome AS farmacia, f.cidade AS localidade
         FROM encomendas e LEFT JOIN farmacias f ON f.id = e.farmacia_id
         ORDER BY e.criado_em DESC LIMIT 6`
      ),
      pool.query("SELECT count(*) as total FROM farmacias WHERE estado = 'em_analise'"),
      pool.query("SELECT count(*) as total FROM usuarios WHERE tipo = 'estafeta' AND ativo = false"),
    ]);

    const hoje = parseInt(encomendasHoje.rows[0].total, 10);
    const ontem = parseInt(encomendasOntem.rows[0].total, 10);

    res.json({
      // métricas legadas (mantidas por compatibilidade)
      totalUsuarios: parseInt(usuarios.rows[0].total, 10),
      totalFarmacias: parseInt(farmacias.rows[0].total, 10),
      totalEncomendas: parseInt(encomendas.rows[0].total, 10),
      // cartões do dashboard
      encomendasHoje: hoje,
      variacaoEncomendas: ontem > 0 ? Math.round(((hoje - ontem) / ontem) * 100) : null,
      farmaciasAtivas: parseInt(farmaciasAtivas.rows[0].total, 10),
      farmaciasNovaSemana: parseInt(farmaciasSemana.rows[0].total, 10),
      estafetasDisponiveis: parseInt(estafetasAtivos.rows[0].total, 10),
      estafetasEmEntrega: parseInt(estafetasEmEntrega.rows[0].total, 10),
      tempoMedioEntregaMin: tempoMedio.rows[0].minutos === null ? null : parseInt(tempoMedio.rows[0].minutos, 10),
      volume7dias: volume7.rows,
      encomendasRecentes: recentes.rows.map((r) => ({
        id: r.id,
        status: r.status,
        total: parseFloat(r.total),
        farmacia: r.farmacia || '—',
        localidade: r.localidade || '—',
        hora: new Date(r.criado_em).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }),
      })),
      requerAtencao: {
        adesoesFarmacias: parseInt(adesoesPendentes.rows[0].total, 10),
        estafetasAnalise: parseInt(estafetasAnalise.rows[0].total, 10),
      },
    });
  } catch (error: any) {
    logger.error('Erro ao carregar dashboard', error);
    res.status(500).json({ error: 'Erro ao carregar dashboard' });
  }
});

// Visualização e gestão de estafetas (apenas admin/superadmin)
router.get('/estafetas', adminAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const result = await pool.query(
      `SELECT id, nome, email, telefone, ativo, criado_em
       FROM usuarios WHERE tipo = 'estafeta'
       ORDER BY criado_em DESC`
    );
    res.json(result.rows);
  } catch (error: any) {
    logger.error('Erro ao listar estafetas', error);
    res.status(500).json({ error: 'Erro ao carregar estafetas' });
  }
});

router.put('/estafetas/:id', adminAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { ativo } = req.body;

    const result = await pool.query(
      `UPDATE usuarios SET ativo = $1 WHERE id = $2 AND tipo = 'estafeta' RETURNING id, nome, email, ativo`,
      [ativo !== false, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Estafeta não encontrado' });
    }

    logger.info(`Estafeta atualizado id=${id} por usuário=${req.user?.id}`);
    res.json(result.rows[0]);
  } catch (error: any) {
    logger.error(`Erro ao atualizar estafeta id=${req.params.id}`, error);
    res.status(500).json({ error: 'Erro ao atualizar estafeta' });
  }
});

// ---------------------------------------------------------------------------
// MARCAS (CRUD + upload de logo) — admin/superadmin
// ---------------------------------------------------------------------------
router.get('/marcas', adminAuth, validate(marcasQuerySchema, 'query'), getMarcas);
router.post('/marcas', adminAuth, validate(marcaSchema), criarMarca);
router.put('/marcas/:id', adminAuth, validate(idParamSchema, 'params'), validate(marcaSchema), atualizarMarca);
router.delete('/marcas/:id', adminAuth, validate(idParamSchema, 'params'), excluirMarca);
router.post('/marcas/:id/logo', adminAuth, validate(idParamSchema, 'params'), logoUploadSingle, uploadLogo);

// ---------------------------------------------------------------------------
// FINANÇAS (transações, métricas, resumo de estafetas) — admin/superadmin
// ---------------------------------------------------------------------------
router.get('/transacoes', adminAuth, validate(transacoesQuerySchema, 'query'), getTransacoes);
router.post('/transacoes', adminAuth, validate(transacaoSchema), criarTransacao);
router.get('/financas/metricas', adminAuth, getMetricasFinanceiras);
router.get('/financas/resumo-estafetas', adminAuth, getResumoEstafetas);

// Ganhos dos estafetas: liquidar (pagar) e confirmar
router.post('/estafetas/:id/liquidar', adminAuth, validate(idParamSchema, 'params'), validate(estafetaLiquidacaoSchema), liquidarEstafeta);
router.post('/estafetas/:id/confirmar', adminAuth, validate(idParamSchema, 'params'), validate(confirmarSchema), confirmarGanhos);

export { router as adminRoutes };
