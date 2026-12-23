import { Router } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { pool } from '../../db';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { logger } from '../../utils/logger';
import {
  detectarExtensaoDocumento,
  ensureUploadDir,
  estafetaDocsFields,
} from '../../middleware/upload';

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
      { expiresIn: (process.env.JWT_EXPIRES_IN || '12h') as jwt.SignOptions['expiresIn'] }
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

// Registro público (estafetas) com documentos obrigatórios (BI/Passaporte + Livrete)
router.post('/register', estafetaDocsFields, async (req, res) => {
  const savedPaths: string[] = [];
  try {
    const {
      nome,
      email,
      senha,
      telefone,
      tipo,
      tipo_veiculo,
      matricula,
      marca_modelo,
      bi_passaporte_numero,
    } = req.body;

    if (!nome || !email || !senha || !telefone) {
      return res.status(400).json({ error: 'Nome, email, telefone e palavra-passe são obrigatórios' });
    }

    if (typeof senha !== 'string' || senha.length < 6) {
      return res.status(400).json({ error: 'A palavra-passe deve ter pelo menos 6 caracteres' });
    }

    if (tipo && tipo !== 'estafeta') {
      return res.status(400).json({ error: 'Tipo não permitido para registro público' });
    }

    const veiculoValido = ['moto', 'carro', 'bicicleta', 'outro'].includes(tipo_veiculo)
      ? tipo_veiculo
      : 'moto';

    const files = (req as any).files as Record<string, Express.Multer.File[]> | undefined;
    const biFile = files?.bi_passaporte?.[0];
    const livreteFile = files?.livrete?.[0];

    if (!biFile || !livreteFile) {
      return res.status(400).json({
        error: 'É obrigatório enviar o BI/Passaporte e o Livrete do veículo',
      });
    }

    const biExt = detectarExtensaoDocumento(biFile.buffer);
    const livreteExt = detectarExtensaoDocumento(livreteFile.buffer);
    if (!biExt || !livreteExt) {
      return res.status(400).json({
        error: 'Ficheiros inválidos. Envie apenas imagens (PNG/JPG/WEBP) ou PDF válidos.',
      });
    }

    const dir = ensureUploadDir('estafetas');
    const biName = `bi-${crypto.randomBytes(16).toString('hex')}${biExt}`;
    const livreteName = `livrete-${crypto.randomBytes(16).toString('hex')}${livreteExt}`;
    const biPath = path.join(dir, biName);
    const livretePath = path.join(dir, livreteName);

    fs.writeFileSync(biPath, biFile.buffer);
    savedPaths.push(biPath);
    fs.writeFileSync(livretePath, livreteFile.buffer);
    savedPaths.push(livretePath);

    const biUrl = `/api/uploads/estafetas/${biName}`;
    const livreteUrl = `/api/uploads/estafetas/${livreteName}`;

    const hashedPassword = await bcrypt.hash(senha, 12);
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const userResult = await client.query(
        `INSERT INTO usuarios (nome, email, senha, telefone, tipo, ativo)
         VALUES ($1, $2, $3, $4, 'estafeta', true)
         RETURNING id, nome, email, telefone, tipo, ativo, criado_em`,
        [String(nome).trim(), String(email).trim().toLowerCase(), hashedPassword, String(telefone).trim()]
      );

      const usuario = userResult.rows[0];

      await client.query(
        `INSERT INTO estafetas_perfis (
           estafeta_id, bi_passaporte_numero, bi_passaporte_url, livrete_url,
           tipo_veiculo, matricula, marca_modelo, status_candidatura, saldo_aoa
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'pendente', 0)`,
        [
          usuario.id,
          bi_passaporte_numero ? String(bi_passaporte_numero).trim() : null,
          biUrl,
          livreteUrl,
          veiculoValido,
          matricula ? String(matricula).trim().toUpperCase() : null,
          marca_modelo ? String(marca_modelo).trim() : null,
        ]
      );

      await client.query(
        `INSERT INTO estafetas_estado (estafeta_id, online, em_entrega)
         VALUES ($1, false, false)
         ON CONFLICT (estafeta_id) DO NOTHING`,
        [usuario.id]
      );

      await client.query('COMMIT');
      logger.info(`Candidatura de estafeta registada (id=${usuario.id})`);
      res.status(201).json({ ...usuario, status_candidatura: 'pendente' });
    } catch (txError) {
      await client.query('ROLLBACK');
      throw txError;
    } finally {
      client.release();
    }
  } catch (error: any) {
    for (const p of savedPaths) {
      try { fs.unlinkSync(p); } catch { /* ignora */ }
    }
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Email já cadastrado' });
    }
    logger.error('Erro no registro de estafeta', error);
    res.status(500).json({ error: 'Erro ao registrar candidatura' });
  }
});

export { router as authRoutes };
