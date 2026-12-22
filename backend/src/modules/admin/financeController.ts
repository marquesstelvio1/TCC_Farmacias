import { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { z, ZodType } from 'zod';
import { pool } from '../../db';
import { logger } from '../../utils/logger';
import { ensureUploadDir } from '../../middleware/upload';
import {
  marcaSchema, marcasQuerySchema, transacaoSchema, transacoesQuerySchema,
  estafetaLiquidacaoSchema, confirmarSchema, faturamentoFarmaciasQuerySchema,
} from './financeSchemas';

/**
 * Parse com zod → 400 em vez de 500 (os schemas já foram validados pelos
 * middlewares `validate`; aqui aplicam-se defaults e é a rede de segurança).
 */
function parseInput<T>(schema: ZodType<T>, input: unknown, res: Response, fonte: string): T | null {
  const result = schema.safeParse(input);
  if (!result.success) {
    const msg = result.error.issues
      .map((i) => `${i.path.join('.') || fonte}: ${i.message}`)
      .join('; ');
    logger.warn(`Validação falhou (${fonte}) — ${msg}`);
    res.status(400).json({ error: msg });
    return null;
  }
  return result.data;
}

/** Detecta o tipo real do ficheiro pelos magic bytes (AGENTS.md — regra 9). */
function detectImageType(buf: Buffer): 'png' | 'jpg' | 'gif' | 'webp' | null {
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 6 && buf.toString('ascii', 0, 4) === 'GIF8') return 'gif';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

// MARCAS
async function fetchMarcaComContagem(id: number | string) {
  const result = await pool.query(
    `SELECT m.*,
            COUNT(p.id)::int AS produtos_count,
            COUNT(DISTINCT p.farmacia_id)::int AS farmacias_count
     FROM marcas m
     LEFT JOIN produtos p ON LOWER(TRIM(p.marca)) = LOWER(TRIM(m.nome))
     WHERE m.id = $1
     GROUP BY m.id`,
    [id]
  );
  return result.rows[0];
}

export async function getMarcas(req: Request, res: Response) {
  try {
    const data = parseInput(marcasQuerySchema, req.query, res, 'query');
    if (!data) return;
    const { ativo, busca } = data;
    let query = `
      SELECT m.*,
             COUNT(p.id)::int AS produtos_count,
             COUNT(DISTINCT p.farmacia_id)::int AS farmacias_count
      FROM marcas m
      LEFT JOIN produtos p ON LOWER(TRIM(p.marca)) = LOWER(TRIM(m.nome))
    `;
    const params: any[] = [];
    const conditions: string[] = [];

    if (ativo !== 'all') {
      params.push(ativo === 'true');
      conditions.push(`m.ativo = $${params.length}`);
    }
    if (busca) {
      params.push(`%${busca}%`);
      conditions.push(`m.nome ILIKE $${params.length}`);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' GROUP BY m.id ORDER BY m.nome';

    const result = await pool.query(query, params);
    logger.debug('Marcas listadas', { count: result.rowCount });
    res.json(result.rows);
  } catch (error: any) {
    logger.error('Erro ao listar marcas', error);
    res.status(500).json({ error: 'Erro ao listar marcas' });
  }
}

export async function criarMarca(req: Request, res: Response) {
  try {
    const data = parseInput(marcaSchema, req.body, res, 'body');
    if (!data) return;
    const result = await pool.query(
      'INSERT INTO marcas (nome, logo_url, ativo) VALUES ($1, $2, $3) RETURNING *',
      [data.nome, data.logo_url || null, data.ativo]
    );
    logger.info('Marca criada', { id: result.rows[0].id, nome: data.nome });
    res.status(201).json(await fetchMarcaComContagem(result.rows[0].id));
  } catch (error: any) {
    logger.error('Erro ao criar marca', error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Nome já existe' });
    }
    res.status(500).json({ error: 'Erro ao criar marca' });
  }
}

export async function atualizarMarca(req: Request, res: Response) {
  const client = await pool.connect();
  try {
    const data = parseInput(marcaSchema, req.body, res, 'body');
    if (!data) return;

    await client.query('BEGIN');
    const atual = await client.query('SELECT nome FROM marcas WHERE id = $1', [req.params.id]);
    if (atual.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Marca não encontrada' });
    }
    const nomeAnterior = atual.rows[0].nome;
    const nomeNovo = data.nome.trim();

    const result = await client.query(
      'UPDATE marcas SET nome = $1, logo_url = $2, ativo = $3, atualizado_em = NOW() WHERE id = $4 RETURNING *',
      [nomeNovo, data.logo_url || null, data.ativo, req.params.id]
    );

    if (nomeAnterior.toLowerCase() !== nomeNovo.toLowerCase() || nomeAnterior !== nomeNovo) {
      await client.query(
        'UPDATE produtos SET marca = $1, atualizado_em = NOW() WHERE LOWER(TRIM(marca)) = LOWER(TRIM($2))',
        [nomeNovo, nomeAnterior]
      );
    }

    await client.query('COMMIT');
    logger.info('Marca atualizada', { id: req.params.id, nome: nomeNovo });
    res.json(await fetchMarcaComContagem(req.params.id));
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    logger.error('Erro ao atualizar marca', error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Nome já existe' });
    }
    res.status(500).json({ error: 'Erro ao atualizar marca' });
  } finally {
    client.release();
  }
}

export async function excluirMarca(req: Request, res: Response) {
  try {
    const result = await pool.query('DELETE FROM marcas WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Marca não encontrada' });
    }
    logger.info('Marca excluída', { id: req.params.id });
    res.status(204).send();
  } catch (error: any) {
    logger.error('Erro ao excluir marca', error);
    res.status(500).json({ error: 'Erro ao excluir marca' });
  }
}

/** POST /admin/marcas/:id/logo — grava o logo em uploads/marcas/ e atualiza a BD. */
export async function uploadLogo(req: Request, res: Response) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Nenhum arquivo enviado (campo "logo")' });
    }

    const tipo = detectImageType(req.file.buffer);
    if (!tipo) {
      logger.warn('Upload de logo rejeitado: conteúdo não corresponde a imagem válida', {
        marca: req.params.id,
      });
      return res.status(400).json({ error: 'Arquivo corrompido ou não é uma imagem válida' });
    }

    const marcaResult = await pool.query('SELECT id, nome FROM marcas WHERE id = $1', [req.params.id]);
    if (marcaResult.rowCount === 0) {
      return res.status(404).json({ error: 'Marca não encontrada' });
    }

    const dir = ensureUploadDir('marcas');
    const fileName = `marca-${req.params.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${tipo}`;
    fs.writeFileSync(path.join(dir, fileName), req.file.buffer);

    const logoUrl = `/api/uploads/marcas/${fileName}`;
    await pool.query(
      'UPDATE marcas SET logo_url = $1, atualizado_em = NOW() WHERE id = $2',
      [logoUrl, req.params.id]
    );

    logger.info('Logo de marca carregado', { marca: req.params.id, arquivo: fileName });
    res.json(await fetchMarcaComContagem(req.params.id));
  } catch (error: any) {
    logger.error('Erro ao fazer upload de logo', error);
    res.status(500).json({ error: 'Erro ao fazer upload de logo' });
  }
}

// TRANSAÇÕES
export async function getTransacoes(req: Request, res: Response) {
  try {
    const data = parseInput(transacoesQuerySchema, req.query, res, 'query');
    if (!data) return;
    const { tipo, data_inicio, data_fim } = data;
    let query = 'SELECT * FROM transacoes';
    const params: any[] = [];
    const conditions: string[] = [];

    if (tipo !== 'all') {
      params.push(tipo);
      conditions.push(`tipo = $${params.length}`);
    }
    if (data_inicio) {
      params.push(data_inicio);
      conditions.push(`data >= $${params.length}`);
    }
    if (data_fim) {
      params.push(data_fim);
      conditions.push(`data <= $${params.length}`);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY data DESC, id DESC';

    const result = await pool.query(query, params);
    logger.debug('Transações listadas', { count: result.rowCount });
    res.json(result.rows);
  } catch (error: any) {
    logger.error('Erro ao listar transações', error);
    res.status(500).json({ error: 'Erro ao listar transações' });
  }
}

export async function criarTransacao(req: Request, res: Response) {
  try {
    const data = parseInput(transacaoSchema, req.body, res, 'body');
    if (!data) return;
    const result = await pool.query(
      'INSERT INTO transacoes (tipo, descricao, valor, comissao, data, status, farmacia_id, estafeta_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *',
      [data.tipo, data.descricao, data.valor, data.comissao, data.data, data.status, data.farmacia_id || null, data.estafeta_id || null]
    );
    logger.info('Transação criada', { id: result.rows[0].id, tipo: data.tipo });
    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    logger.error('Erro ao criar transação', error);
    res.status(500).json({ error: 'Erro ao criar transação' });
  }
}

export async function getMetricasFinanceiras(req: Request, res: Response) {
  try {
    const result = await pool.query(`
      SELECT
        COALESCE(SUM(CASE WHEN tipo = 'receita' THEN valor ELSE 0 END), 0) as receitas,
        COALESCE(SUM(CASE WHEN tipo = 'despesa' THEN valor ELSE 0 END), 0) as despesas,
        COALESCE(SUM(CASE WHEN tipo = 'receita' THEN comissao ELSE 0 END), 0) as comissao_total,
        COUNT(CASE WHEN tipo = 'receita' THEN 1 END) as total_pedidos,
        COUNT(CASE WHEN tipo = 'receita' AND status = 'concluido' THEN 1 END) as pedidos_entregues,
        COUNT(CASE WHEN tipo = 'receita' AND status = 'pendente' THEN 1 END) as pedidos_nao_pagos,
        COALESCE(SUM(CASE WHEN tipo = 'receita' AND status = 'pendente' THEN valor ELSE 0 END), 0) as receita_pendente,
        COALESCE(SUM(CASE WHEN tipo = 'receita' AND status = 'cancelado' THEN valor ELSE 0 END), 0) as receita_perdida
      FROM transacoes
      WHERE data >= CURRENT_DATE - INTERVAL '30 days'
    `);
    logger.debug('Métricas financeiras calculadas');
    res.json(result.rows[0]);
  } catch (error: any) {
    logger.error('Erro ao calcular métricas financeiras', error);
    res.status(500).json({ error: 'Erro ao calcular métricas' });
  }
}

export async function getResumoEstafetas(req: Request, res: Response) {
  try {
    const result = await pool.query(`
      SELECT
        u.id,
        u.nome,
        COALESCE(SUM(CASE WHEN t.tipo = 'receita' THEN t.valor - t.comissao END), 0) as ganhos_liquidos,
        COALESCE(SUM(CASE WHEN t.tipo = 'despesa' AND t.status = 'concluido' THEN t.valor END), 0) as pagos,
        COALESCE(SUM(CASE WHEN t.tipo = 'receita' AND t.status = 'pendente' THEN t.valor - t.comissao END), 0) as pendentes,
        COALESCE(SUM(CASE WHEN t.tipo = 'receita' AND t.status = 'concluido' THEN t.valor - t.comissao END), 0) as confirmados,
        COUNT(t.id) FILTER (WHERE t.tipo = 'receita') as entregas
      FROM usuarios u
      LEFT JOIN transacoes t ON t.estafeta_id = u.id
      WHERE u.tipo = 'estafeta'
      GROUP BY u.id, u.nome
      ORDER BY ganhos_liquidos DESC, u.nome
    `);
    logger.debug('Resumo estafetas calculado', { count: result.rowCount });
    res.json(result.rows);
  } catch (error: any) {
    logger.error('Erro ao calcular resumo estafetas', error);
    res.status(500).json({ error: 'Erro ao calcular resumo' });
  }
}

/** POST /admin/estafetas/:id/liquidar — regista o pagamento dos ganhos ao estafeta. */
export async function liquidarEstafeta(req: Request, res: Response) {
  try {
    const data = parseInput(estafetaLiquidacaoSchema, req.body, res, 'body');
    if (!data) return;
    const { valor } = data;
    const { id } = req.params;

    const estafeta = await pool.query(
      "SELECT id, nome FROM usuarios WHERE id = $1 AND tipo = 'estafeta'",
      [id]
    );
    if (estafeta.rowCount === 0) {
      return res.status(404).json({ error: 'Estafeta não encontrado' });
    }

    const result = await pool.query(
      `INSERT INTO transacoes (tipo, descricao, valor, comissao, data, status, estafeta_id)
       VALUES ('despesa', $1, $2, 0, CURRENT_DATE, 'concluido', $3) RETURNING *`,
      [`Liquidação de ganhos — ${estafeta.rows[0].nome}`, valor, id]
    );

    logger.info('Ganhos liquidados', { estafeta: id, valor, transacao: result.rows[0].id });
    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    logger.error('Erro ao liquidar ganhos do estafeta', error);
    res.status(500).json({ error: 'Erro ao liquidar ganhos' });
  }
}

/** POST /admin/estafetas/:id/confirmar — confirma ganhos pendentes (ou um por transacao_id). */
export async function confirmarGanhos(req: Request, res: Response) {
  try {
    const data = parseInput(confirmarSchema, req.body ?? {}, res, 'body');
    if (!data) return;
    const { transacao_id } = data;
    const { id } = req.params;

    const estafeta = await pool.query(
      "SELECT id FROM usuarios WHERE id = $1 AND tipo = 'estafeta'",
      [id]
    );
    if (estafeta.rowCount === 0) {
      return res.status(404).json({ error: 'Estafeta não encontrado' });
    }

    let result;
    if (transacao_id) {
      result = await pool.query(
        `UPDATE transacoes SET status = 'concluido'
         WHERE id = $1 AND estafeta_id = $2 AND tipo = 'receita' AND status = 'pendente'
         RETURNING id`,
        [transacao_id, id]
      );
      if (result.rowCount === 0) {
        return res.status(404).json({ error: 'Transação pendente não encontrada para este estafeta' });
      }
    } else {
      result = await pool.query(
        `UPDATE transacoes SET status = 'concluido'
         WHERE estafeta_id = $1 AND tipo = 'receita' AND status = 'pendente'
         RETURNING id`,
        [id]
      );
    }

    logger.info('Ganhos confirmados', { estafeta: id, confirmadas: result.rowCount, transacao_id });
    res.json({ confirmadas: result.rowCount });
  } catch (error: any) {
    logger.error('Erro ao confirmar ganhos do estafeta', error);
    res.status(500).json({ error: 'Erro ao confirmar ganhos' });
  }
}

const TAXA_PLATAFORMA = 0.10;

/** GET /admin/financas/faturamento-farmacias?mes=YYYY-MM */
export async function getFaturamentoFarmacias(req: Request, res: Response) {
  try {
    const data = parseInput(faturamentoFarmaciasQuerySchema, req.query, res, 'query');
    if (!data) return;

    const now = new Date();
    const defaultMes = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const mes = data.mes || defaultMes;

    const result = await pool.query(
      `WITH periodo AS (
         SELECT
           date_trunc('month', to_date($1 || '-01', 'YYYY-MM-DD')) AS inicio,
           date_trunc('month', to_date($1 || '-01', 'YYYY-MM-DD')) + INTERVAL '1 month' AS fim
       ),
       enc AS (
         SELECT
           e.farmacia_id,
           COALESCE(SUM(CASE WHEN e.status <> 'cancelada' THEN e.total ELSE 0 END), 0)::numeric AS faturamento,
           COALESCE(SUM(CASE WHEN e.status IN ('entregue', 'concluida') THEN e.total ELSE 0 END), 0)::numeric AS concluido,
           COUNT(e.id) FILTER (WHERE e.status IN ('entregue', 'concluida'))::int AS pedidos_entregues,
           COUNT(e.id)::int AS pedidos_total
         FROM encomendas e, periodo p
         WHERE e.criado_em >= p.inicio AND e.criado_em < p.fim
         GROUP BY e.farmacia_id
       ),
       liq AS (
         SELECT
           t.farmacia_id,
           COALESCE(SUM(t.valor), 0)::numeric AS liquidado
         FROM transacoes t, periodo p
         WHERE t.tipo = 'despesa'
           AND t.status = 'concluido'
           AND t.farmacia_id IS NOT NULL
           AND t.data >= p.inicio::date
           AND t.data < p.fim::date
         GROUP BY t.farmacia_id
       )
       SELECT
         f.id,
         f.nome,
         f.estado,
         f.ativa,
         COALESCE(enc.faturamento, 0)::float AS faturamento,
         COALESCE(enc.concluido, 0)::float AS concluido,
         COALESCE(enc.pedidos_entregues, 0)::int AS pedidos_entregues,
         COALESCE(enc.pedidos_total, 0)::int AS pedidos_total,
         ROUND(COALESCE(enc.concluido, 0) * $2, 2)::float AS lucro,
         GREATEST(
           ROUND(COALESCE(enc.concluido, 0) * (1 - $2), 2) - COALESCE(liq.liquidado, 0),
           0
         )::float AS valor_a_liquidar
       FROM farmacias f
       LEFT JOIN enc ON enc.farmacia_id = f.id
       LEFT JOIN liq ON liq.farmacia_id = f.id
       ORDER BY faturamento DESC, f.nome ASC`,
      [mes, TAXA_PLATAFORMA]
    );

    const farmacias = result.rows;
    const totais = farmacias.reduce(
      (acc, f) => {
        acc.faturamento_periodo += Number(f.faturamento || 0);
        acc.lucro_plataforma += Number(f.lucro || 0);
        acc.total_a_liquidar += Number(f.valor_a_liquidar || 0);
        return acc;
      },
      { faturamento_periodo: 0, lucro_plataforma: 0, total_a_liquidar: 0 }
    );

    logger.debug('Faturamento mensal por farmácia calculado', { mes, count: farmacias.length });
    res.json({
      mes,
      taxa_comissao: TAXA_PLATAFORMA * 100,
      faturamento_periodo: Number(totais.faturamento_periodo.toFixed(2)),
      lucro_plataforma: Number(totais.lucro_plataforma.toFixed(2)),
      total_a_liquidar: Number(totais.total_a_liquidar.toFixed(2)),
      farmacias,
    });
  } catch (error: any) {
    logger.error('Erro ao calcular faturamento mensal por farmácia', error);
    res.status(500).json({ error: 'Erro ao calcular faturamento por farmácia' });
  }
}
