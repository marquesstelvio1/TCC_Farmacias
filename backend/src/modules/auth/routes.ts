import { Router } from 'express';
import { pool } from '../../db';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { logger } from '../../utils/logger';

const router = Router();

router.post('/login', async (req, res) => {
  try {
    const { email, senha } = req.body;

    if (!email || !senha || typeof email !== 'string' || typeof senha !== 'string') {
      return res.status(400).json({ error: 'Email e senha são obrigatórios' });
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      logger.error('JWT_SECRET não definido no ambiente');
      return res.status(500).json({ error: 'Erro de configuração do servidor' });
    }

    const superadminEmail = process.env.SUPERADMIN_EMAIL;
    const superadminPassword = process.env.SUPERADMIN_PASSWORD;

    let usuario: any = null;

    // Verifica se é o superadmin com credenciais fixas do .env
    if (superadminEmail && superadminPassword && email === superadminEmail && senha === superadminPassword) {
      usuario = {
        id: 0,
        nome: 'Super Admin',
        email: superadminEmail,
        tipo: 'superadmin',
        ativo: true,
      };
    } else {
      // Busca o usuário no banco de dados
      const result = await pool.query(
        'SELECT id, nome, email, senha, tipo, telefone, ativo FROM usuarios WHERE email = $1',
        [email]
      );

      if (result.rows.length === 0) {
        logger.debug(`login falhou: email não encontrado (${email})`);
        return res.status(401).json({ error: 'Credenciais inválidas' });
      }

      usuario = result.rows[0];

      const senhaValida = await bcrypt.compare(senha, usuario.senha);
      if (!senhaValida) {
        logger.debug(`login falhou: senha incorreta (user=${usuario.id})`);
        return res.status(401).json({ error: 'Credenciais inválidas' });
      }

      if (!usuario.ativo) {
        logger.warn(`login bloqueado: utilizador desativado (user=${usuario.id})`);
        return res.status(403).json({ error: 'Usuário desativado' });
      }
    }

    const token = jwt.sign(
      { id: usuario.id, email: usuario.email, tipo: usuario.tipo },
      jwtSecret,
      { expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as jwt.SignOptions['expiresIn'] }
    );
    logger.info(`login efetuado com sucesso (user=${usuario.id}, tipo=${usuario.tipo})`);

    res.json({
      token,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        tipo: usuario.tipo,
        ativo: usuario.ativo,
      },
    });
  } catch (error: any) {
    logger.error('Erro no login', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

export { router as authRoutes };
