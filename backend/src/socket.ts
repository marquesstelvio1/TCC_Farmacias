import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { logger } from './utils/logger';

/**
 * WebSocket (Socket.IO) com protecção de salas — AGENTS.md regra 2/8.
 *
 * - Ligação exige JWT válido (`auth.token` ou header Authorization) — verificado
 *   no middleware `io.use` antes de qualquer evento.
 * - Salas protegidas:
 *     `user:<id>`  → privada do utilizador; só entra quem é dono (auto-join).
 *     `role:<tipo>` → exige o tipo correspondente (admin/superadmin entra em
 *                     qualquer `role:*` para observação).
 *   Qualquer outra sala é rejeitada — não há "salas livres".
 * - Nunca se logam tokens ou dados pessoais (regra 11).
 */

export interface UserJwt {
  id: number;
  email: string;
  tipo: string;
}

let io: Server | null = null;

export const salas = {
  user: (id: number | string) => `user:${id}`,
  role: (tipo: string) => `role:${tipo}`,
};

/** Roles com sala própria — salas `role:*` fora desta lista não existem. */
const ROLES_VALIDOS = ['admin', 'estafeta', 'cliente', 'farmacia'];

function isAdmin(tipo: string): boolean {
  return tipo === 'admin' || tipo === 'superadmin';
}

/** Pode este utilizador entrar nesta sala? */
function podeEntrar(room: string, user: UserJwt): boolean {
  if (room.startsWith('user:')) {
    return String(user.id) === room.slice('user:'.length);
  }
  if (room.startsWith('role:')) {
    const tipo = room.slice('role:'.length);
    if (!ROLES_VALIDOS.includes(tipo)) return false; // role inexistente
    return isAdmin(user.tipo) || user.tipo === tipo;
  }
  return false; // salas desconhecidas: proibido
}

export function initSocket(server: HttpServer): Server {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    // sem segredo não há como validar ligação — falhar em claro (regra 1)
    throw new Error('JWT_SECRET não definido — WebSocket não pode arrancar');
  }

  const allowedOrigins = (process.env.ALLOWED_ORIGINS ||
    'http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:5176')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  io = new Server(server, {
    path: '/socket.io',
    cors: { origin: allowedOrigins, methods: ['GET', 'POST'] },
  });

  // ---- autenticação no handshake ----
  io.use((socket, next) => {
    const auth = socket.handshake.auth as { token?: string } | undefined;
    const header = socket.handshake.headers.authorization;
    const token = auth?.token || (header?.startsWith('Bearer ') ? header.slice(7) : undefined);

    if (!token) {
      logger.warn(`socket: ligação sem token rejeitada (ip=${socket.handshake.address})`);
      return next(new Error('autenticação necessária'));
    }

    try {
      const decoded = jwt.verify(token, jwtSecret) as UserJwt;
      if (!decoded || typeof decoded !== 'object' || typeof decoded.id !== 'number') {
        throw new Error('payload inválido');
      }
      socket.data.user = decoded;
      next();
    } catch {
      logger.warn(`socket: ligação com token inválido rejeitada (ip=${socket.handshake.address})`);
      next(new Error('token inválido'));
    }
  });

  // ---- ligação aceite: salas automáticas + controlo de join ----
  io.on('connection', (socket: Socket) => {
    const user = socket.data.user as UserJwt;

    socket.join(salas.user(user.id));
    // superadmin entra na sala dos admins (papel é observar/gestir)
    if (user.tipo) socket.join(salas.role(isAdmin(user.tipo) ? 'admin' : user.tipo));

    logger.info(`socket: ligada (user=${user.id}, tipo=${user.tipo}, socket=${socket.id})`);

    socket.on('join', (room: unknown, ack?: (r: { ok: boolean; error?: string }) => void) => {
      if (typeof room !== 'string' || !room || room.length > 100) {
        logger.warn(`socket: join inválido recusado (user=${user.id})`);
        return ack?.({ ok: false, error: 'sala inválida' });
      }
      if (!podeEntrar(room, user)) {
        logger.warn(`socket: join não autorizado recusado (user=${user.id}, sala=${room})`);
        return ack?.({ ok: false, error: 'sala não autorizada' });
      }
      socket.join(room);
      logger.debug(`socket: join aceite (user=${user.id}, sala=${room})`);
      ack?.({ ok: true });
    });

    socket.on('leave', (room: unknown, ack?: (r: { ok: boolean }) => void) => {
      if (typeof room === 'string' && room) socket.leave(room);
      ack?.({ ok: true });
    });

    // depuração: sala em que este socket está (só as suas — nunca as de terceiros)
    socket.on('rooms', (ack?: (rooms: string[]) => void) => {
      ack?.([...socket.rooms]);
    });

    socket.on('disconnect', () => {
      logger.info(`socket: desligada (user=${user.id}, socket=${socket.id})`);
    });
  });

  return io;
}

/** Instância ativa — usar para emitir eventos (ex.: notificações). */
export function getIO(): Server {
  if (!io) throw new Error('Socket.IO ainda não foi inicializado (initSocket)');
  return io;
}

/** Emite para a sala privada de um utilizador. */
export function emitToUser(id: number | string, event: string, payload: unknown): void {
  getIO().to(salas.user(id)).emit(event, payload);
}

/** Emite para todos os utilizadores de um tipo (ex.: 'admin', 'estafeta'). */
export function emitToRole(tipo: string, event: string, payload: unknown): void {
  getIO().to(salas.role(tipo)).emit(event, payload);
}
