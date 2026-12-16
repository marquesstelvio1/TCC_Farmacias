import { Router } from 'express';
import { pool } from '../../db';
import { adminAuth, AuthenticatedRequest } from '../../middleware/adminAuth';
import bcrypt from 'bcrypt';
import { logger } from '../../utils/logger';

const SUPERADMIN_ID = 0;

const router = Router();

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
      'SELECT id, nome, cnpj, cidade, bairro, rua, numero, cep, telefone, email, ativa, criado_em FROM farmacias ORDER BY criado_em DESC'
    );
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Criar farmácia (apenas admin/superadmin)
router.post('/farmacias', adminAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { nome, cnpj, cidade, bairro, rua, numero, cep, telefone, email } = req.body;

    if (!nome || !cnpj || !cidade || !bairro || !rua || !numero || !cep) {
      return res.status(400).json({ error: 'Campos obrigatórios preenchimento incompleto' });
    }

    const result = await pool.query(
      'INSERT INTO farmacias (nome, cnpj, cidade, bairro, rua, numero, cep, telefone, email) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *',
      [nome, cnpj, cidade, bairro, rua, numero, cep, telefone, email]
    );

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    if (error.code === '23505') {
      return res.status(400).json({ error: 'CNPJ já cadastrado' });
    }
    res.status(500).json({ error: error.message });
  }
});

// Atualizar farmácia (apenas admin/superadmin)
router.put('/farmacias/:id', adminAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { nome, cnpj, cidade, bairro, rua, numero, cep, telefone, email, ativa } = req.body;

    const result = await pool.query(
      'UPDATE farmacias SET nome = $1, cnpj = $2, cidade = $3, bairro = $4, rua = $5, numero = $6, cep = $7, telefone = $8, email = $9, ativa = $10 WHERE id = $11 RETURNING *',
      [nome, cnpj, cidade, bairro, rua, numero, cep, telefone, email, ativa, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Farmácia não encontrada' });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Excluir farmácia (apenas admin/superadmin)
router.delete('/farmacias/:id', adminAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query('DELETE FROM farmacias WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Farmácia não encontrada' });
    }

    res.json({ message: 'Farmácia excluída com sucesso' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Dashboard com métricas gerais (apenas admin/superadmin)
router.get('/dashboard', adminAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const [usuarios, farmacias, encomendas] = await Promise.all([
      pool.query("SELECT count(*) as total FROM usuarios WHERE tipo = 'cliente'"),
      pool.query('SELECT count(*) as total FROM farmacias'),
      pool.query('SELECT count(*) as total FROM encomendas'),
    ]);

    res.json({
      totalUsuarios: parseInt(usuarios.rows[0].total),
      totalFarmacias: parseInt(farmacias.rows[0].total),
      totalEncomendas: parseInt(encomendas.rows[0].total),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export { router as adminRoutes };
