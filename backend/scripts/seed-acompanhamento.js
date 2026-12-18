/**
 * Seed de dados de teste para o "Acompanhamento com IA" (tarefa 5 do checklist).
 * Cria: 1 farmácia, 5 clientes, 10 produtos e 25 encomendas com itens (últimos 60 dias).
 * Uso: cd backend && node scripts/seed-acompanhamento.js
 * Idempotente: não duplica clientes/produtos já existentes; encomendas são apagadas e recriadas.
 */
require('dotenv').config();
const { Pool } = require('pg');
const bcrypt = require('bcrypt');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const CLIENTES = [
  ['Nzinga Domingos', 'nzinga.domingos@exemplo.ao', '+244923111001'],
  ['Carlos Alberto', 'carlos.alberto@exemplo.ao', '+244923111002'],
  ['Eduarda Joaquim', 'eduarda.joaquim@exemplo.ao', '+244923111003'],
  ['Paulo Miguel', 'paulo.miguel@exemplo.ao', '+244923111004'],
  ['Teresa António', 'teresa.antonio@exemplo.ao', '+244923111005'],
];

// Preços em Kwanza (AOA)
const PRODUTOS = [
  ['Dipirona 500mg', 'Analgésico e antitérmico', 1500],
  ['Paracetamol 750mg', 'Analgésico e antitérmico', 1800],
  ['Ibuprofeno 400mg', 'Anti-inflamatório', 2400],
  ['Amoxicilina 500mg', 'Antibiótico (receita)', 8500],
  ['Vitamina C 1000mg', 'Suplemento vitamínico', 5200],
  ['Protetor Solar FPS 60', 'Proteção solar facial', 12500],
  ['Soro Fisiológico 500ml', 'Solução para hidratação', 2100],
  ['Antigripine Multi', 'Gripe e constipação', 4900],
  ['Omeprazol 20mg', 'Redutor de acidez gástrica', 3700],
  ['Dorflex', 'Relaxante muscular', 3200],
];

// [diasAtras, status, [[produtoIdx, quantidade], ...]]
const ENCOMENDAS = [
  [2, 'concluida', [[0, 2], [4, 1]]],
  [3, 'concluida', [[1, 1]]],
  [5, 'concluida', [[2, 1], [7, 2]]],
  [7, 'concluida', [[0, 3]]],
  [9, 'concluida', [[5, 1], [3, 1]]],
  [11, 'concluida', [[8, 2]]],
  [13, 'concluida', [[1, 2], [9, 1]]],
  [15, 'concluida', [[4, 2]]],
  [17, 'concluida', [[0, 1], [6, 1]]],
  [19, 'concluida', [[7, 1], [2, 1]]],
  [21, 'concluida', [[3, 1]]],
  [23, 'concluida', [[9, 2], [1, 1]]],
  [25, 'concluida', [[0, 4]]],
  [27, 'concluida', [[6, 2], [8, 1]]],
  [29, 'concluida', [[5, 1]]],
  [32, 'concluida', [[2, 2], [4, 2]]],
  [35, 'concluida', [[1, 1], [0, 1]]],
  [38, 'concluida', [[7, 3]]],
  [41, 'concluida', [[9, 1], [6, 1]]],
  [44, 'concluida', [[4, 1]]],
  [47, 'concluida', [[3, 2]]],
  [50, 'concluida', [[8, 1], [2, 1]]],
  [53, 'cancelada', [[5, 1]]],
  [56, 'pendente', [[0, 2], [1, 1]]],
  [58, 'em_transito', [[7, 1], [9, 2]]],
];

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Farmácia (dados de Angola) — também corrige a seed antiga brasileira, se existir
    let farmaciaId;
    const existing = await client.query('SELECT id FROM farmacias LIMIT 1');
    if (existing.rows.length) {
      farmaciaId = existing.rows[0].id;
      await client.query(
        `UPDATE farmacias
         SET nome = 'Farmácia Central', cnpj = '5417029381', cidade = 'Luanda',
             bairro = 'Maianga', rua = 'Rua Rainha Ginga', numero = '12', cep = '',
             telefone = '+244923111222', responsavel = 'Gerência de Redes', estado = 'ativa', ativa = true,
             atualizado_em = NOW()
         WHERE id = $1 AND (cidade IN ('São Paulo', 'Rio de Janeiro') OR cnpj = '11223344000155')`,
        [farmaciaId]
      );
    } else {
      const f = await client.query(
        `INSERT INTO farmacias (nome, cnpj, cidade, bairro, rua, numero, cep, telefone, email, responsavel, estado, ativa)
         VALUES ('Farmácia Central', '5417029381', 'Luanda', 'Maianga', 'Rua Rainha Ginga', '12', '', '+244923111222', 'central@cuida.app', 'Gerência de Redes', 'ativa', true)
         RETURNING id`
      );
      farmaciaId = f.rows[0].id;
    }
    console.log('farmacia id:', farmaciaId);

    // 2. Clientes (senha de teste: SenhaTeste123!)
    const hash = await bcrypt.hash('SenhaTeste123!', 12);
    const clienteIds = [];
    for (const [nome, email, telefone] of CLIENTES) {
      const r = await client.query(
        `INSERT INTO usuarios (nome, email, senha, tipo, telefone, ativo)
         VALUES ($1, $2, $3, 'cliente', $4, true)
         ON CONFLICT (email) DO UPDATE SET nome = EXCLUDED.nome
         RETURNING id`,
        [nome, email, hash, telefone]
      );
      clienteIds.push(r.rows[0].id);
    }
    console.log('clientes:', clienteIds.join(', '));

    // 3. Produtos
    const produtoIds = [];
    for (const [nome, descricao, preco] of PRODUTOS) {
      const r = await client.query(
        `INSERT INTO produtos (nome, descricao, preco, quantidade, farmacia_id)
         VALUES ($1, $2, $3, 100, $4)
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [nome, descricao, preco, farmaciaId]
      );
      if (r.rows.length) {
        produtoIds.push(r.rows[0].id);
      } else {
        const found = await client.query('SELECT id FROM produtos WHERE nome = $1', [nome]);
        produtoIds.push(found.rows[0].id);
        // seed antiga em BRL (< 100) → atualizar para preço em Kz
        await client.query('UPDATE produtos SET preco = $1 WHERE id = $2 AND preco < 100', [preco, found.rows[0].id]);
      }
    }
    console.log('produtos:', produtoIds.length);

    // 4. Encomendas (sempre recriar para ser idempotente)
    await client.query('DELETE FROM itens_encomenda');
    await client.query('DELETE FROM encomendas');

    let criadas = 0;
    for (let i = 0; i < ENCOMENDAS.length; i++) {
      const [diasAtras, status, itens] = ENCOMENDAS[i];
      const usuarioId = clienteIds[i % clienteIds.length];
      const total = itens.reduce((s, [pIdx, qtd]) => s + PRODUTOS[pIdx][2] * qtd, 0);

      const enc = await client.query(
        `INSERT INTO encomendas (usuario_id, farmacia_id, status, total, criado_em, atualizado_em)
         VALUES ($1, $2, $3, $4, NOW() - ($5 || ' days')::INTERVAL, NOW() - ($5 || ' days')::INTERVAL)
         RETURNING id`,
        [usuarioId, farmaciaId, status, total.toFixed(2), diasAtras]
      );
      const encomendaId = enc.rows[0].id;

      for (const [pIdx, qtd] of itens) {
        await client.query(
          'INSERT INTO itens_encomenda (encomenda_id, produto_id, quantidade, preco) VALUES ($1, $2, $3, $4)',
          [encomendaId, produtoIds[pIdx], qtd, PRODUTOS[pIdx][2]]
        );
      }
      criadas++;
    }

    await client.query('COMMIT');
    console.log(`OK: ${criadas} encomendas criadas (últimos 60 dias)`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Seed falhou:', err.message);
  process.exit(1);
});
