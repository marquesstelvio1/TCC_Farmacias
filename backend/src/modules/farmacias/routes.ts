import { Router } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import PDFDocument from 'pdfkit';
import { pool } from '../../db';
import { auth, authorize, AuthenticatedRequest } from '../../middleware/auth';
import { ensureUploadDir, imagemUploadSingle } from '../../middleware/upload';
import { z } from 'zod';
import { logger } from '../../utils/logger';

const router = Router();

router.use(auth);
router.use(authorize('farmacia'));

const updateStatusSchema = z.object({
  status: z.enum(['pendente', 'confirmada', 'em_preparacao', 'pronta', 'em_entrega', 'entregue', 'cancelada']),
});

const horarioDiaSchema = z.object({
  fechado: z.boolean(),
  abre: z.string().max(10),
  fecha: z.string().max(10),
});

const perfilSchema = z.object({
  logo_url: z.string().max(500).nullable().optional(),
  banner_url: z.string().max(500).nullable().optional(),
  galeria: z.array(z.string().max(500)).max(24).optional(),
  servicos: z.array(z.string().trim().min(1).max(120)).max(50).optional(),
  metodos_pagamento: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  telefone: z.string().max(30).nullable().optional(),
  whatsapp: z.string().max(30).nullable().optional(),
  morada: z.string().max(500).nullable().optional(),
  descricao: z.string().max(2000).nullable().optional(),
  website: z.string().max(255).nullable().optional(),
  email_publico: z.string().max(255).nullable().optional(),
  instagram: z.string().max(255).nullable().optional(),
  facebook: z.string().max(255).nullable().optional(),
  aberto_24h: z.boolean().optional(),
  horarios: z.record(z.string(), horarioDiaSchema).optional(),
});

async function resolverFarmaciaId(req: AuthenticatedRequest): Promise<number | null> {
  const email = req.user?.email;
  if (email) {
    const byEmail = await pool.query(
      'SELECT id FROM farmacias WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [email]
    );
    if (byEmail.rows.length > 0) return byEmail.rows[0].id;
  }
  return typeof req.user?.id === 'number' ? req.user.id : null;
}

const PERFIL_COLUMNS = `
  id, nome, telefone, email, cidade, bairro, rua, numero,
  logo_url, banner_url, galeria, servicos, metodos_pagamento,
  whatsapp, morada, descricao, website, email_publico,
  instagram, facebook, aberto_24h, horarios
`;

router.get('/encomendas', async (req: AuthenticatedRequest, res) => {
  try {
    const farmaciaId = await resolverFarmaciaId(req);
    if (!farmaciaId) {
      return res.status(401).json({ error: 'ID da farmácia não identificado' });
    }

    const result = await pool.query(
      `SELECT e.id, e.usuario_id, u.nome as cliente, e.status, e.total, e.criado_em
       FROM encomendas e
       LEFT JOIN usuarios u ON u.id = e.usuario_id
       WHERE e.farmacia_id = $1
       ORDER BY e.criado_em DESC`,
      [farmaciaId]
    );

    res.json(result.rows);
  } catch (error: any) {
    logger.error('Erro ao buscar encomendas da farmácia', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.put('/encomendas/:id/status', async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const body = updateStatusSchema.parse(req.body);
    const farmaciaId = await resolverFarmaciaId(req);

    if (!farmaciaId) {
      return res.status(401).json({ error: 'ID da farmácia não identificado' });
    }

    const result = await pool.query(
      `UPDATE encomendas
       SET status = $1, atualizado_em = NOW()
       WHERE id = $2 AND farmacia_id = $3
       RETURNING *`,
      [body.status, id, farmaciaId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Encomenda não encontrada' });
    }

    logger.info(`Status da encomenda ${id} atualizado para ${body.status} pela farmácia ${farmaciaId}`);
    res.json(result.rows[0]);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.issues[0].message });
    }
    logger.error('Erro ao atualizar status da encomenda', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.get('/perfil', async (req: AuthenticatedRequest, res) => {
  try {
    const farmaciaId = await resolverFarmaciaId(req);
    if (!farmaciaId) {
      return res.status(401).json({ error: 'Farmácia não identificada' });
    }

    const result = await pool.query(
      `SELECT ${PERFIL_COLUMNS} FROM farmacias WHERE id = $1`,
      [farmaciaId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Farmácia não encontrada' });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    logger.error('Erro ao carregar perfil da farmácia', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.put('/perfil', async (req: AuthenticatedRequest, res) => {
  try {
    const farmaciaId = await resolverFarmaciaId(req);
    if (!farmaciaId) {
      return res.status(401).json({ error: 'Farmácia não identificada' });
    }

    const data = perfilSchema.parse(req.body);

    const result = await pool.query(
      `UPDATE farmacias
       SET
         logo_url = COALESCE($1, logo_url),
         banner_url = COALESCE($2, banner_url),
         galeria = COALESCE($3, galeria),
         servicos = COALESCE($4, servicos),
         metodos_pagamento = COALESCE($5, metodos_pagamento),
         telefone = $6,
         whatsapp = $7,
         morada = $8,
         descricao = $9,
         website = $10,
         email_publico = $11,
         instagram = $12,
         facebook = $13,
         aberto_24h = COALESCE($14, aberto_24h),
         horarios = COALESCE($15::jsonb, horarios),
         atualizado_em = NOW()
       WHERE id = $16
       RETURNING ${PERFIL_COLUMNS}`,
      [
        data.logo_url ?? null,
        data.banner_url ?? null,
        data.galeria ?? null,
        data.servicos ?? null,
        data.metodos_pagamento ?? null,
        data.telefone ?? null,
        data.whatsapp ?? null,
        data.morada ?? null,
        data.descricao ?? null,
        data.website ?? null,
        data.email_publico ?? null,
        data.instagram ?? null,
        data.facebook ?? null,
        data.aberto_24h ?? null,
        data.horarios ? JSON.stringify(data.horarios) : null,
        farmaciaId,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Farmácia não encontrada' });
    }

    logger.info(`Perfil da farmácia id=${farmaciaId} atualizado por usuário=${req.user?.id}`);
    res.json(result.rows[0]);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.issues[0].message });
    }
    logger.error('Erro ao guardar perfil da farmácia', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.post('/perfil/upload', imagemUploadSingle('imagem'), async (req: AuthenticatedRequest, res) => {
  try {
    const farmaciaId = await resolverFarmaciaId(req);
    if (!farmaciaId) {
      return res.status(401).json({ error: 'Farmácia não identificada' });
    }

    const file = (req as any).file as Express.Multer.File | undefined;
    if (!file) {
      return res.status(400).json({ error: 'Nenhuma imagem enviada' });
    }

    const dir = ensureUploadDir('farmacias');
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    const filename = `farmacia_${farmaciaId}_${crypto.randomUUID()}${ext}`;
    fs.writeFileSync(path.join(dir, filename), file.buffer);

    const url = `/api/uploads/farmacias/${filename}`;
    logger.info(`Imagem enviada para perfil da farmácia id=${farmaciaId}: ${filename}`);
    res.status(201).json({ url });
  } catch (error: any) {
    logger.error('Erro ao fazer upload de imagem da farmácia', error);
    res.status(500).json({ error: 'Erro ao fazer upload da imagem' });
  }
});

// ==================== CATÁLOGO DE PRODUTOS ====================

const produtoSchema = z.object({
  nome: z.string().trim().min(1, 'Nome obrigatório').max(255),
  descricao: z.string().max(2000).nullable().optional(),
  preco: z.coerce.number().min(0, 'Preço inválido'),
  quantidade: z.coerce.number().int().min(0, 'Stock inválido').default(0),
  sku: z.string().trim().max(100).nullable().optional(),
  marca: z.string().trim().max(150).nullable().optional(),
  categoria: z.string().trim().max(100).nullable().optional(),
  unidade: z.string().trim().min(1).max(20).default('un'),
  imagem_url: z.string().max(1000).nullable().optional(),
});

const stockSchema = z.object({
  quantidade: z.coerce.number().int().min(0, 'Stock inválido'),
});

const importarProdutosSchema = z.object({
  produtos: z.array(produtoSchema).min(1).max(500),
});

const PRODUTO_COLUMNS = `
  id, nome, descricao, preco::float AS preco, quantidade,
  sku, marca, categoria, unidade, imagem_url, farmacia_id, criado_em, atualizado_em
`;

function gerarSkuAutomatico(farmaciaId: number): string {
  const sufixo = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CM-${farmaciaId}-${sufixo}`;
}

async function resolverOuCriarMarca(
  marcaInput: string | null | undefined,
  db: { query: (text: string, params?: any[]) => Promise<any> } = pool
): Promise<string | null> {
  const limpa = marcaInput?.trim();
  if (!limpa) return null;

  const existente = await db.query(
    'SELECT nome FROM marcas WHERE LOWER(TRIM(nome)) = LOWER($1) LIMIT 1',
    [limpa]
  );
  if (existente.rows.length > 0) {
    return existente.rows[0].nome;
  }

  const inserida = await db.query(
    `INSERT INTO marcas (nome, ativo)
     VALUES ($1, true)
     ON CONFLICT ((LOWER(TRIM(nome)))) DO NOTHING
     RETURNING nome`,
    [limpa]
  );
  if (inserida.rows.length > 0) {
    return inserida.rows[0].nome;
  }

  const recheck = await db.query(
    'SELECT nome FROM marcas WHERE LOWER(TRIM(nome)) = LOWER($1) LIMIT 1',
    [limpa]
  );
  return recheck.rows[0]?.nome ?? limpa;
}

router.get('/marcas', async (req: AuthenticatedRequest, res) => {
  try {
    const farmaciaId = await resolverFarmaciaId(req);
    if (!farmaciaId) return res.status(401).json({ error: 'Farmácia não identificada' });

    const result = await pool.query(
      `SELECT m.id, m.nome, m.logo_url,
              COUNT(p.id)::int AS total_produtos
       FROM marcas m
       LEFT JOIN produtos p ON LOWER(TRIM(p.marca)) = LOWER(TRIM(m.nome))
       WHERE m.ativo = true
       GROUP BY m.id, m.nome, m.logo_url
       ORDER BY m.nome ASC`
    );
    res.json(result.rows);
  } catch (error: any) {
    logger.error('Erro ao listar marcas para farmácia', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.get('/produtos', async (req: AuthenticatedRequest, res) => {
  try {
    const farmaciaId = await resolverFarmaciaId(req);
    if (!farmaciaId) return res.status(401).json({ error: 'Farmácia não identificada' });

    const result = await pool.query(
      `SELECT ${PRODUTO_COLUMNS} FROM produtos WHERE farmacia_id = $1 ORDER BY id DESC`,
      [farmaciaId]
    );
    res.json(result.rows);
  } catch (error: any) {
    logger.error('Erro ao listar produtos da farmácia', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.post('/produtos', async (req: AuthenticatedRequest, res) => {
  try {
    const farmaciaId = await resolverFarmaciaId(req);
    if (!farmaciaId) return res.status(401).json({ error: 'Farmácia não identificada' });

    const d = produtoSchema.parse(req.body);
    const skuFinal = d.sku?.trim() || gerarSkuAutomatico(farmaciaId);
    const marcaFinal = await resolverOuCriarMarca(d.marca);

    const result = await pool.query(
      `INSERT INTO produtos (nome, descricao, preco, quantidade, sku, marca, categoria, unidade, imagem_url, farmacia_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING ${PRODUTO_COLUMNS}`,
      [
        d.nome, d.descricao ?? null, d.preco, d.quantidade,
        skuFinal, marcaFinal, d.categoria ?? null,
        d.unidade, d.imagem_url ?? null, farmaciaId,
      ]
    );

    logger.info(`Produto criado id=${result.rows[0].id} na farmácia id=${farmaciaId}`);
    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.issues[0].message });
    }
    logger.error('Erro ao criar produto da farmácia', error);
    res.status(500).json({ error: 'Erro ao criar produto' });
  }
});

router.put('/produtos/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const farmaciaId = await resolverFarmaciaId(req);
    if (!farmaciaId) return res.status(401).json({ error: 'Farmácia não identificada' });

    const d = produtoSchema.parse(req.body);
    const skuFinal = d.sku?.trim() || gerarSkuAutomatico(farmaciaId);
    const marcaFinal = await resolverOuCriarMarca(d.marca);

    const result = await pool.query(
      `UPDATE produtos
       SET nome = $1, descricao = $2, preco = $3, quantidade = $4,
           sku = $5, marca = $6, categoria = $7, unidade = $8,
           imagem_url = $9, atualizado_em = NOW()
       WHERE id = $10 AND farmacia_id = $11
       RETURNING ${PRODUTO_COLUMNS}`,
      [
        d.nome, d.descricao ?? null, d.preco, d.quantidade,
        skuFinal, marcaFinal, d.categoria ?? null,
        d.unidade, d.imagem_url ?? null, req.params.id, farmaciaId,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Produto não encontrado' });
    }

    logger.info(`Produto atualizado id=${req.params.id} na farmácia id=${farmaciaId}`);
    res.json(result.rows[0]);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.issues[0].message });
    }
    logger.error('Erro ao atualizar produto da farmácia', error);
    res.status(500).json({ error: 'Erro ao atualizar produto' });
  }
});

router.patch('/produtos/:id/stock', async (req: AuthenticatedRequest, res) => {
  try {
    const farmaciaId = await resolverFarmaciaId(req);
    if (!farmaciaId) return res.status(401).json({ error: 'Farmácia não identificada' });

    const { quantidade } = stockSchema.parse(req.body);
    const result = await pool.query(
      `UPDATE produtos
       SET quantidade = $1, atualizado_em = NOW()
       WHERE id = $2 AND farmacia_id = $3
       RETURNING ${PRODUTO_COLUMNS}`,
      [quantidade, req.params.id, farmaciaId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Produto não encontrado' });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.issues[0].message });
    }
    logger.error('Erro ao atualizar stock do produto', error);
    res.status(500).json({ error: 'Erro ao atualizar stock' });
  }
});

router.delete('/produtos/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const farmaciaId = await resolverFarmaciaId(req);
    if (!farmaciaId) return res.status(401).json({ error: 'Farmácia não identificada' });

    const result = await pool.query(
      'DELETE FROM produtos WHERE id = $1 AND farmacia_id = $2 RETURNING id',
      [req.params.id, farmaciaId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Produto não encontrado' });
    }

    logger.info(`Produto excluído id=${req.params.id} na farmácia id=${farmaciaId}`);
    res.json({ ok: true });
  } catch (error: any) {
    logger.error('Erro ao excluir produto da farmácia', error);
    res.status(500).json({ error: 'Erro ao excluir produto' });
  }
});

router.post('/produtos/importar', async (req: AuthenticatedRequest, res) => {
  const client = await pool.connect();
  try {
    const farmaciaId = await resolverFarmaciaId(req);
    if (!farmaciaId) return res.status(401).json({ error: 'Farmácia não identificada' });

    const { produtos } = importarProdutosSchema.parse(req.body);

    await client.query('BEGIN');
    const inseridos = [];
    for (const d of produtos) {
      const skuFinal = d.sku?.trim() || gerarSkuAutomatico(farmaciaId);
      const marcaFinal = await resolverOuCriarMarca(d.marca, client);
      const r = await client.query(
        `INSERT INTO produtos (nome, descricao, preco, quantidade, sku, marca, categoria, unidade, imagem_url, farmacia_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING ${PRODUTO_COLUMNS}`,
        [
          d.nome, d.descricao ?? null, d.preco, d.quantidade,
          skuFinal, marcaFinal, d.categoria ?? null,
          d.unidade, d.imagem_url ?? null, farmaciaId,
        ]
      );
      inseridos.push(r.rows[0]);
    }
    await client.query('COMMIT');

    logger.info(`Importação em lote: ${inseridos.length} produtos na farmácia id=${farmaciaId}`);
    res.status(201).json({ inseridos: inseridos.length, produtos: inseridos });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.issues[0].message });
    }
    logger.error('Erro ao importar produtos', error);
    res.status(500).json({ error: 'Erro ao importar produtos' });
  } finally {
    client.release();
  }
});

router.get('/produtos/exportar-pdf', async (req: AuthenticatedRequest, res) => {
  try {
    const farmaciaId = await resolverFarmaciaId(req);
    if (!farmaciaId) return res.status(401).json({ error: 'Farmácia não identificada' });

    const [farRes, prodRes] = await Promise.all([
      pool.query('SELECT id, nome, cnpj, cidade, bairro, email FROM farmacias WHERE id = $1', [farmaciaId]),
      pool.query(`SELECT ${PRODUTO_COLUMNS} FROM produtos WHERE farmacia_id = $1 ORDER BY categoria ASC NULLS LAST, nome ASC`, [farmaciaId]),
    ]);

    if (farRes.rows.length === 0) {
      return res.status(404).json({ error: 'Farmácia não encontrada' });
    }

    const farmacia = farRes.rows[0];
    const produtos = prodRes.rows;

    const totalProdutos = produtos.length;
    const totalUnidades = produtos.reduce((acc: number, p: any) => acc + Number(p.quantidade || 0), 0);
    const semStock = produtos.filter((p: any) => Number(p.quantidade || 0) === 0).length;
    const stockBaixo = produtos.filter((p: any) => Number(p.quantidade || 0) > 0 && Number(p.quantidade || 0) <= 10).length;
    const valorInventario = produtos.reduce(
      (acc: number, p: any) => acc + Number(p.preco || 0) * Number(p.quantidade || 0),
      0
    );

    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="catalogo-ayla-farmacia-${farmaciaId}.pdf"`);
    doc.pipe(res);

    // Cabeçalho estruturado para leitura humana e interpretação pela Ayla
    doc.fontSize(18).fillColor('#0F2E23').text('cuida+ | Catálogo de Produtos (Formato Ayla)');
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#4B5563').text(`Farmácia: ${farmacia.nome} (ID: ${farmacia.id} | NIF: ${farmacia.cnpj})`);
    doc.text(`Localização: ${[farmacia.bairro, farmacia.cidade].filter(Boolean).join(', ')}`);
    doc.text(`Exportado em: ${new Date().toISOString()}`);
    doc.moveDown(0.8);

    // Resumo operacional estruturado (chave: valor) para a Ayla
    doc.fontSize(12).fillColor('#0F2E23').text('Resumo do Inventário (Ayla)');
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#111827');
    doc.text(`TOTAL_PRODUTOS: ${totalProdutos}`);
    doc.text(`UNIDADES_EM_STOCK: ${totalUnidades}`);
    doc.text(`PRODUTOS_SEM_STOCK: ${semStock}`);
    doc.text(`PRODUTOS_STOCK_BAIXO: ${stockBaixo}`);
    doc.text(`VALOR_TOTAL_INVENTARIO_AOA: ${valorInventario.toFixed(2)} Kz`);
    doc.moveDown(1);

    // Lista estruturada de produtos
    doc.fontSize(12).fillColor('#0F2E23').text('Itens do Catálogo');
    doc.moveDown(0.4);

    if (produtos.length === 0) {
      doc.fontSize(10).fillColor('#6B7280').text('Nenhum produto registado no catálogo.');
    } else {
      produtos.forEach((p: any, idx: number) => {
        if (doc.y > 740) doc.addPage();
        const linha = `${idx + 1}. [ID:${p.id}] [SKU:${p.sku || '-'}] ${p.nome} | Marca: ${p.marca || '-'} | Categoria: ${p.categoria || '-'} | Preço: ${Number(p.preco || 0).toFixed(2)} Kz/${p.unidade || 'un'} | Stock: ${p.quantidade} ${p.unidade || 'un'}`;
        doc.fontSize(9.5).fillColor('#111827').text(linha);
        if (p.descricao) {
          doc.fontSize(8.5).fillColor('#6B7280').text(`   Descrição: ${String(p.descricao).slice(0, 200)}`);
        }
        doc.moveDown(0.25);
      });
    }

    doc.end();
    logger.info(`Catálogo PDF (Ayla) exportado pela farmácia id=${farmaciaId} (${totalProdutos} produtos)`);
  } catch (error: any) {
    logger.error('Erro ao exportar PDF do catálogo', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Erro ao exportar catálogo em PDF' });
    }
  }
});

export { router as farmaciasRoutes };
