import { Router } from 'express';
import { pool } from '../../db';
import { adminAuth, AuthenticatedRequest } from '../../middleware/adminAuth';
import { validate } from '../../middleware/validate';
import { createFarmaciaSchema, updateFarmaciaSchema, idParamSchema, verCredenciaisSchema } from './farmaciasSchemas';
import { acompanhamentoRoutes } from './acompanhamento';
import {
  getMarcas, criarMarca, atualizarMarca, excluirMarca, uploadLogo,
  getTransacoes, criarTransacao, getMetricasFinanceiras, getResumoEstafetas,
  liquidarEstafeta, confirmarGanhos, getFaturamentoFarmacias,
} from './financeController';
import { marcaSchema, marcasQuerySchema, transacaoSchema, transacoesQuerySchema, estafetaLiquidacaoSchema, confirmarSchema, faturamentoFarmaciasQuerySchema } from './financeSchemas';
import { logoUploadSingle } from '../../middleware/upload';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { z } from 'zod';
import { logger } from '../../utils/logger';

const SUPERADMIN_ID = 0;

const router = Router();

// Defesa em profundidade: toda rota /api/admin/* exige adminAuth
router.use(adminAuth);

const createUsuarioSchema = z.object({
  nome: z.string().trim().min(1, 'Nome é obrigatório').max(255),
  email: z.string().trim().email('E-mail inválido').max(255),
  senha: z.string().min(6, 'Palavra-passe deve ter pelo menos 6 caracteres').max(128),
  tipo: z.enum(['admin', 'farmacia', 'estafeta', 'cliente'], { message: 'Tipo inválido' }),
  telefone: z.string().trim().max(20).optional().nullable(),
});

const updateUsuarioSchema = z.object({
  nome: z.string().trim().min(1, 'Nome é obrigatório').max(255),
  email: z.string().trim().email('E-mail inválido').max(255),
  tipo: z.enum(['admin', 'farmacia', 'estafeta', 'cliente'], { message: 'Tipo inválido' }),
  telefone: z.string().trim().max(20).optional().nullable(),
  ativo: z.boolean(),
});

const updateEstafetaSchema = z.object({
  ativo: z.boolean().optional(),
  telefone: z.string().trim().min(6, 'Telefone inválido').max(20).optional().nullable(),
  tipo_veiculo: z.enum(['moto', 'carro', 'bicicleta', 'outro']).optional(),
  matricula: z.string().trim().max(30).optional().nullable(),
  marca_modelo: z.string().trim().max(120).optional().nullable(),
});

const candidaturaEstafetaSchema = z.object({
  status: z.enum(['aprovada', 'rejeitada']),
  motivo_rejeicao: z.string().trim().max(500).optional().nullable(),
});

const confirmarRecargaSchema = z.object({
  acao: z.enum(['confirmar', 'rejeitar']),
});

// Acompanhamento com IA (métricas, relatório e chat) — definido em ./acompanhamento
router.use('/', acompanhamentoRoutes);

// Listar usuários (apenas clientes)
router.get('/usuarios', adminAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const result = await pool.query(
      "SELECT id, nome, email, tipo, telefone, ativo, criado_em FROM usuarios WHERE tipo = 'cliente' ORDER BY criado_em DESC"
    );
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Criar usuário (apenas admin/superadmin)
router.post('/usuarios', adminAuth, validate(createUsuarioSchema), async (req: AuthenticatedRequest, res) => {
  try {
    const { nome, email, senha, tipo, telefone } = req.body;

    const senhaHash = await bcrypt.hash(senha, 12);
    const result = await pool.query(
      'INSERT INTO usuarios (nome, email, senha, tipo, telefone) VALUES ($1, $2, $3, $4, $5) RETURNING id, nome, email, tipo, telefone, ativo, criado_em',
      [nome, email.toLowerCase(), senhaHash, tipo, telefone ?? null]
    );
    logger.info(`admin criou utilizador id=${result.rows[0].id} tipo=${tipo} por=${req.user?.id}`);

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Email já cadastrado' });
    }
    logger.error('Erro ao criar usuário', error);
    res.status(500).json({ error: 'Erro ao criar usuário' });
  }
});

// Atualizar usuário (apenas admin/superadmin)
router.put('/usuarios/:id', adminAuth, validate(idParamSchema, 'params'), validate(updateUsuarioSchema), async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { nome, email, tipo, telefone, ativo } = req.body;

    const userId = parseInt(id, 10);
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
      [nome, email.toLowerCase(), tipo, telefone ?? null, ativo, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Email já cadastrado' });
    }
    logger.error(`Erro ao atualizar usuário id=${req.params.id}`, error);
    res.status(500).json({ error: 'Erro ao atualizar usuário' });
  }
});

// Excluir usuário (apenas admin/superadmin)
router.delete('/usuarios/:id', adminAuth, validate(idParamSchema, 'params'), async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;

    const userId = parseInt(id, 10);
    if (userId === SUPERADMIN_ID) {
      return res.status(403).json({ error: 'Superadmin não pode ser excluído' });
    }

    const result = await pool.query('DELETE FROM usuarios WHERE id = $1 RETURNING id', [userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    res.json({ message: 'Usuário excluído com sucesso' });
  } catch (error: any) {
    logger.error(`Erro ao excluir usuário id=${req.params.id}`, error);
    res.status(500).json({ error: 'Erro ao excluir usuário' });
  }
});

// Listar farmácias (apenas admin/superadmin)
router.get('/farmacias', adminAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const result = await pool.query(
      `SELECT id, nome, cnpj, cidade, bairro, rua, numero, cep, telefone, email,
              responsavel, estado, ativa,
              latitude::float AS latitude, longitude::float AS longitude,
              criado_em, atualizado_em
       FROM farmacias ORDER BY atualizado_em DESC`
    );
    res.json(result.rows);
  } catch (error: any) {
    logger.error('Erro ao listar farmácias', error);
    res.status(500).json({ error: 'Erro ao carregar farmácias' });
  }
});

// Criar farmácia (apenas admin/superadmin) — gera credenciais automáticas para acesso da farmácia
router.post('/farmacias', adminAuth, validate(createFarmaciaSchema), async (req: AuthenticatedRequest, res) => {
  const client = await pool.connect();
  try {
    const {
      nome, cnpj, cidade, bairro, rua, numero, cep,
      telefone, email, responsavel, estado, latitude, longitude,
    } = req.body;
    const estadoFinal = estado || 'ativa';
    const ativaFinal = estadoFinal === 'ativa';
    const loginEmail = (email && email.trim() ? email.trim() : `far.${cnpj}@cuida.app`).toLowerCase();

    await client.query('BEGIN');

    const existente = await client.query('SELECT id FROM usuarios WHERE LOWER(email) = $1', [loginEmail]);
    if (existente.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Já existe uma conta registada com este e-mail' });
    }

    const result = await client.query(
      `INSERT INTO farmacias (nome, cnpj, cidade, bairro, rua, numero, cep, telefone, email, responsavel, estado, ativa, latitude, longitude)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING id, nome, cnpj, cidade, bairro, rua, numero, cep, telefone, email,
                 responsavel, estado, ativa, latitude::float AS latitude, longitude::float AS longitude,
                 criado_em, atualizado_em`,
      [
        nome, cnpj, cidade, bairro, rua, numero, cep,
        telefone ?? null, loginEmail, responsavel ?? null,
        estadoFinal, ativaFinal, latitude ?? null, longitude ?? null,
      ]
    );

    const senhaTemporaria = `Cuida-${crypto.randomBytes(4).toString('hex')}`;
    const senhaHash = await bcrypt.hash(senhaTemporaria, 12);

    await client.query(
      `INSERT INTO usuarios (nome, email, senha, tipo, telefone, ativo)
       VALUES ($1, $2, $3, 'farmacia', $4, $5)`,
      [nome, loginEmail, senhaHash, telefone ?? null, ativaFinal]
    );

    await client.query('COMMIT');

    logger.info(`Farmácia criada id=${result.rows[0].id} nif=${cnpj} estado=${estadoFinal} por usuário=${req.user?.id}`);
    res.status(201).json({
      ...result.rows[0],
      credenciais: {
        email: loginEmail,
        senhaTemporaria,
      },
    });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    if (error.code === '23505') {
      logger.warn(`NIF/email duplicado no POST /admin/farmacias (usuário=${req.user?.id})`);
      return res.status(400).json({ error: 'NIF ou e-mail já registado' });
    }
    logger.error('Erro ao criar farmácia', error);
    res.status(500).json({ error: 'Erro ao criar farmácia' });
  } finally {
    client.release();
  }
});

// Atualizar farmácia (apenas admin/superadmin)
router.put('/farmacias/:id', adminAuth, validate(idParamSchema, 'params'), validate(updateFarmaciaSchema), async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const {
      nome, cnpj, cidade, bairro, rua, numero, cep,
      telefone, email, responsavel, estado, ativa, latitude, longitude,
    } = req.body;
    const estadoFinal = estado || (ativa === true ? 'ativa' : 'inativa');

    const result = await pool.query(
      `UPDATE farmacias SET nome = $1, cnpj = $2, cidade = $3, bairro = $4, rua = $5, numero = $6,
              cep = $7, telefone = $8, email = $9, responsavel = $10, estado = $11, ativa = $12,
              latitude = COALESCE($13, latitude), longitude = COALESCE($14, longitude),
              atualizado_em = NOW()
       WHERE id = $15
       RETURNING id, nome, cnpj, cidade, bairro, rua, numero, cep, telefone, email,
                 responsavel, estado, ativa, latitude::float AS latitude, longitude::float AS longitude,
                 criado_em, atualizado_em`,
      [
        nome, cnpj, cidade, bairro, rua, numero, cep,
        telefone ?? null, email ?? null, responsavel ?? null,
        estadoFinal, estadoFinal === 'ativa', latitude ?? null, longitude ?? null, id,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Farmácia não encontrada' });
    }

    const fAtualizada = result.rows[0];
    const loginEmail = (fAtualizada.email && fAtualizada.email.trim()
      ? fAtualizada.email.trim()
      : `far.${fAtualizada.cnpj}@cuida.app`
    ).toLowerCase();
    await pool.query(
      "UPDATE usuarios SET ativo = $1 WHERE LOWER(email) = $2 AND tipo = 'farmacia'",
      [estadoFinal === 'ativa', loginEmail]
    );

    logger.info(`Farmácia atualizada id=${id} estado=${estadoFinal} por usuário=${req.user?.id}`);
    res.json(fAtualizada);
  } catch (error: any) {
    if (error.code === '23505') {
      logger.warn(`NIF duplicado no PUT /admin/farmacias id=${req.params.id} (usuário=${req.user?.id})`);
      return res.status(400).json({ error: 'NIF já registado' });
    }
    logger.error(`Erro ao atualizar farmácia id=${req.params.id}`, error);
    res.status(500).json({ error: 'Erro ao atualizar farmácia' });
  }
});

function verificarSenhaEnv(fornecida: string, esperada: string): boolean {
  const hashA = crypto.createHash('sha256').update(fornecida).digest();
  const hashB = crypto.createHash('sha256').update(esperada).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

// Ver/regenerar credenciais de uma farmácia — exige reautenticação do admin/superadmin
router.post('/farmacias/:id/credenciais', adminAuth, validate(idParamSchema, 'params'), validate(verCredenciaisSchema), async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { senhaAdmin, regenerarSenha } = req.body;
    const adminId = req.user?.id;

    let senhaValida = false;
    if (adminId === SUPERADMIN_ID) {
      const superadminPassword = process.env.SUPERADMIN_PASSWORD;
      if (superadminPassword) {
        senhaValida = verificarSenhaEnv(senhaAdmin, superadminPassword);
      }
    } else if (typeof adminId === 'number') {
      const adminRow = await pool.query('SELECT senha FROM usuarios WHERE id = $1 AND ativo = true', [adminId]);
      if (adminRow.rows.length > 0 && adminRow.rows[0].senha) {
        senhaValida = await bcrypt.compare(senhaAdmin, adminRow.rows[0].senha);
      }
    }

    if (!senhaValida) {
      logger.warn(`Verificação de senha falhou ao aceder credenciais da farmácia id=${id} por usuário=${adminId}`);
      return res.status(401).json({ error: 'Palavra-passe de verificação incorreta' });
    }

    const farResult = await pool.query(
      'SELECT id, nome, cnpj, email, telefone, ativa FROM farmacias WHERE id = $1',
      [id]
    );
    if (farResult.rows.length === 0) {
      return res.status(404).json({ error: 'Farmácia não encontrada' });
    }

    const farmacia = farResult.rows[0];
    const loginEmail = (farmacia.email && farmacia.email.trim()
      ? farmacia.email.trim()
      : `far.${farmacia.cnpj}@cuida.app`
    ).toLowerCase();

    let usuarioResult = await pool.query(
      "SELECT id, email, ativo FROM usuarios WHERE LOWER(email) = $1 AND tipo = 'farmacia'",
      [loginEmail]
    );

    let senhaTemporaria: string | undefined;

    if (regenerarSenha || usuarioResult.rows.length === 0) {
      senhaTemporaria = `Cuida-${crypto.randomBytes(4).toString('hex')}`;
      const senhaHash = await bcrypt.hash(senhaTemporaria, 12);

      if (usuarioResult.rows.length === 0) {
        usuarioResult = await pool.query(
          `INSERT INTO usuarios (nome, email, senha, tipo, telefone, ativo)
           VALUES ($1, $2, $3, 'farmacia', $4, $5)
           RETURNING id, email, ativo`,
          [farmacia.nome, loginEmail, senhaHash, farmacia.telefone ?? null, farmacia.ativa]
        );
      } else {
        await pool.query('UPDATE usuarios SET senha = $1, ativo = $2 WHERE id = $3', [
          senhaHash,
          farmacia.ativa,
          usuarioResult.rows[0].id,
        ]);
      }
    } else if (usuarioResult.rows[0].ativo !== farmacia.ativa) {
      await pool.query('UPDATE usuarios SET ativo = $1 WHERE id = $2', [
        farmacia.ativa,
        usuarioResult.rows[0].id,
      ]);
      usuarioResult.rows[0].ativo = farmacia.ativa;
    }

    logger.info(
      `Credenciais da farmácia id=${id} consultadas${senhaTemporaria ? ' (nova senha gerada)' : ''} por usuário=${adminId}`
    );

    res.json({
      nomeFarmacia: farmacia.nome,
      email: usuarioResult.rows[0]?.email || loginEmail,
      contaAtiva: usuarioResult.rows[0]?.ativo ?? farmacia.ativa,
      ...(senhaTemporaria ? { senhaTemporaria } : {}),
    });
  } catch (error: any) {
    logger.error(`Erro ao consultar credenciais da farmácia id=${req.params.id}`, error);
    res.status(500).json({ error: 'Erro ao consultar credenciais' });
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
      pool.query("SELECT count(*) as total FROM farmacias WHERE estado = 'inativa'"),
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
      `SELECT u.id, u.nome, u.email, u.telefone, u.ativo, u.criado_em,
              p.bi_passaporte_numero, p.bi_passaporte_url, p.livrete_url,
              p.tipo_veiculo, p.matricula, p.marca_modelo,
              COALESCE(p.status_candidatura, 'aprovada') AS status_candidatura,
              p.motivo_rejeicao, p.aprovado_em,
              COALESCE(p.saldo_aoa, 0) AS saldo_aoa
       FROM usuarios u
       LEFT JOIN estafetas_perfis p ON p.estafeta_id = u.id
       WHERE u.tipo = 'estafeta'
       ORDER BY
         CASE COALESCE(p.status_candidatura, 'aprovada')
           WHEN 'pendente' THEN 0
           WHEN 'aprovada' THEN 1
           ELSE 2
         END,
         u.criado_em DESC`
    );
    res.json(result.rows.map((r) => ({ ...r, saldo_aoa: Number(r.saldo_aoa || 0) })));
  } catch (error: any) {
    logger.error('Erro ao listar estafetas', error);
    res.status(500).json({ error: 'Erro ao carregar estafetas' });
  }
});

// Listar recargas pendentes/histórico de estafetas
router.get('/estafetas/recargas', adminAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const result = await pool.query(
      `SELECT r.id, r.estafeta_id, u.nome AS estafeta_nome, u.email AS estafeta_email,
              u.telefone AS estafeta_telefone, r.valor_aoa, r.metodo, r.referencia,
              r.status, r.criado_em, r.confirmado_em
       FROM estafetas_recargas r
       JOIN usuarios u ON u.id = r.estafeta_id
       ORDER BY
         CASE r.status WHEN 'pendente' THEN 0 ELSE 1 END,
         r.criado_em DESC
       LIMIT 100`
    );
    res.json(result.rows.map((r) => ({ ...r, valor_aoa: Number(r.valor_aoa) })));
  } catch (error: any) {
    logger.error('Erro ao listar recargas de estafetas', error);
    res.status(500).json({ error: 'Erro ao carregar recargas' });
  }
});

// Confirmar ou rejeitar recarga (credita saldo_aoa atomicamente)
router.put('/estafetas/recargas/:id/confirmar', adminAuth, validate(idParamSchema, 'params'), validate(confirmarRecargaSchema), async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const { acao } = req.body;
  const adminId = req.user?.id && req.user.id > 0 ? req.user.id : null;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const recRes = await client.query(
      `SELECT id, estafeta_id, valor_aoa, status FROM estafetas_recargas WHERE id = $1 FOR UPDATE`,
      [id]
    );

    if (recRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Recarga não encontrada' });
    }

    const rec = recRes.rows[0];
    if (rec.status !== 'pendente') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Esta recarga já foi processada' });
    }

    const novoStatus = acao === 'confirmar' ? 'confirmada' : 'rejeitada';
    await client.query(
      `UPDATE estafetas_recargas
       SET status = $1, aprovado_por = $2, confirmado_em = NOW()
       WHERE id = $3`,
      [novoStatus, adminId, id]
    );

    let novoSaldo: number | null = null;
    if (acao === 'confirmar') {
      const saldoRes = await client.query(
        `UPDATE estafetas_perfis
         SET saldo_aoa = saldo_aoa + $1, atualizado_em = NOW()
         WHERE estafeta_id = $2
         RETURNING saldo_aoa`,
        [rec.valor_aoa, rec.estafeta_id]
      );
      novoSaldo = saldoRes.rows[0] ? Number(saldoRes.rows[0].saldo_aoa) : null;
    }

    await client.query('COMMIT');
    logger.info(`Recarga id=${id} ${novoStatus} (estafeta=${rec.estafeta_id}) por admin=${req.user?.id}`);
    res.json({ id: Number(id), status: novoStatus, saldo_aoa: novoSaldo });
  } catch (error: any) {
    await client.query('ROLLBACK');
    logger.error(`Erro ao processar recarga id=${id}`, error);
    res.status(500).json({ error: 'Erro ao processar recarga' });
  } finally {
    client.release();
  }
});

// Aprovar ou rejeitar candidatura do estafeta
router.put('/estafetas/:id/candidatura', adminAuth, validate(idParamSchema, 'params'), validate(candidaturaEstafetaSchema), async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const { status, motivo_rejeicao } = req.body;
  const adminId = req.user?.id && req.user.id > 0 ? req.user.id : null;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const perfilRes = await client.query(
      `UPDATE estafetas_perfis
       SET status_candidatura = $1,
           motivo_rejeicao = $2,
           aprovado_por = $3,
           aprovado_em = CASE WHEN $1 = 'aprovada' THEN NOW() ELSE NULL END,
           atualizado_em = NOW()
       WHERE estafeta_id = $4
       RETURNING *`,
      [status, status === 'rejeitada' ? (motivo_rejeicao || 'Documentação não aprovada') : null, adminId, id]
    );

    if (perfilRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Candidatura de estafeta não encontrada' });
    }

    await client.query(
      `UPDATE usuarios SET ativo = $1 WHERE id = $2 AND tipo = 'estafeta'`,
      [status === 'aprovada', id]
    );

    await client.query('COMMIT');
    logger.info(`Candidatura estafeta id=${id} marcada como ${status} por admin=${req.user?.id}`);
    res.json(perfilRes.rows[0]);
  } catch (error: any) {
    await client.query('ROLLBACK');
    logger.error(`Erro ao avaliar candidatura id=${id}`, error);
    res.status(500).json({ error: 'Erro ao avaliar candidatura' });
  } finally {
    client.release();
  }
});

router.put('/estafetas/:id', adminAuth, validate(idParamSchema, 'params'), validate(updateEstafetaSchema), async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const { ativo, telefone, tipo_veiculo, matricula, marca_modelo } = req.body;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const userRes = await client.query(
      `UPDATE usuarios
       SET ativo = COALESCE($1, ativo),
           telefone = COALESCE($2, telefone)
       WHERE id = $3 AND tipo = 'estafeta'
       RETURNING id, nome, email, telefone, ativo`,
      [typeof ativo === 'boolean' ? ativo : null, telefone ?? null, id]
    );

    if (userRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Estafeta não encontrado' });
    }

    if (tipo_veiculo || matricula !== undefined || marca_modelo !== undefined) {
      await client.query(
        `UPDATE estafetas_perfis
         SET tipo_veiculo = COALESCE($1, tipo_veiculo),
             matricula = COALESCE($2, matricula),
             marca_modelo = COALESCE($3, marca_modelo),
             atualizado_em = NOW()
         WHERE estafeta_id = $4`,
        [
          tipo_veiculo ?? null,
          matricula !== undefined ? (matricula ? matricula.toUpperCase() : null) : null,
          marca_modelo !== undefined ? marca_modelo : null,
          id,
        ]
      );
    }

    await client.query('COMMIT');
    logger.info(`Estafeta atualizado id=${id} por usuário=${req.user?.id}`);
    res.json(userRes.rows[0]);
  } catch (error: any) {
    await client.query('ROLLBACK');
    logger.error(`Erro ao atualizar estafeta id=${req.params.id}`, error);
    res.status(500).json({ error: 'Erro ao atualizar estafeta' });
  } finally {
    client.release();
  }
});

// Deletar conta de estafeta (admin)
router.delete('/estafetas/:id', adminAuth, validate(idParamSchema, 'params'), async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const ativaRes = await pool.query(
      `SELECT 1 FROM entregas
       WHERE estafeta_id = $1 AND status IN ('atribuido', 'recolhido', 'em_rota')
       LIMIT 1`,
      [id]
    );
    if (ativaRes.rows.length > 0) {
      return res.status(409).json({
        error: 'Estafeta tem uma entrega ativa em curso',
      });
    }

    const delRes = await pool.query(
      `DELETE FROM usuarios WHERE id = $1 AND tipo = 'estafeta' RETURNING id`,
      [id]
    );
    if (delRes.rows.length === 0) {
      return res.status(404).json({ error: 'Estafeta não encontrado' });
    }

    logger.info(`Estafeta eliminado id=${id} por admin=${req.user?.id}`);
    res.json({ message: 'Estafeta eliminado com sucesso' });
  } catch (error: any) {
    logger.error(`Erro ao eliminar estafeta id=${req.params.id}`, error);
    res.status(500).json({ error: 'Erro ao eliminar estafeta' });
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
router.get('/financas/faturamento-farmacias', adminAuth, validate(faturamentoFarmaciasQuerySchema, 'query'), getFaturamentoFarmacias);

// Ganhos dos estafetas: liquidar (pagar) e confirmar
router.post('/estafetas/:id/liquidar', adminAuth, validate(idParamSchema, 'params'), validate(estafetaLiquidacaoSchema), liquidarEstafeta);
router.post('/estafetas/:id/confirmar', adminAuth, validate(idParamSchema, 'params'), validate(confirmarSchema), confirmarGanhos);

export { router as adminRoutes };
