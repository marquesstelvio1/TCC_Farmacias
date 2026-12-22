import { io, Socket } from 'socket.io-client';

/**
 * Cliente WebSocket (Socket.IO) — ligação autenticada com o JWT da sessão.
 *
 * Salas protegidas no servidor: `user:<id>` (privada, automática) e
 * `role:<tipo>` (só com o tipo certo). Usar `joinSala()` para salas extra —
 * o servidor recusa qualquer sala não autorizada.
 *
 * Uso:
 *   const socket = connectSocket();        // lê o token da persona atual
 *   socket.on('evento', handler);
 *   await joinSala('role:admin');          // ack { ok } ou { ok:false, error }
 */

let socket: Socket | null = null;

/** Tokens por persona guardados no localStorage. */
const CHAVES_TOKEN = ['admin_token', 'estafeta_token', 'cliente_token', 'farmacia_token'];

function detectarToken(): string | null {
  for (const chave of CHAVES_TOKEN) {
    const valor = sessionStorage.getItem(chave) || localStorage.getItem(chave);
    if (valor) return valor;
  }
  return null;
}

export function connectSocket(token?: string): Socket {
  const t = token || detectarToken();
  if (!t) throw new Error('Sem token de sessão para ligar ao WebSocket');
  const currentAuth = socket?.auth as { token?: string } | undefined;
  if (socket && currentAuth?.token === t) {
    if (!socket.connected) socket.connect();
    return socket;
  }

  socket?.disconnect();
  socket = io('/', {
    path: '/socket.io',
    auth: { token: t },
    reconnection: true,
    reconnectionAttempts: Infinity,
    transports: ['websocket', 'polling'],
  });

  socket.on('connect', () => {
    console.info(`[socket] ligado (${socket?.id})`);
  });
  socket.on('connect_error', (err) => {
    // erros de UI: aceitável (AGENTS.md — logs frontend)
    console.error(`[socket] falha na ligação: ${err.message}`);
  });

  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

/** Junta a uma sala protegida; resolve com a resposta do servidor. */
export function joinSala(sala: string): Promise<{ ok: boolean; error?: string }> {
  return new Promise((resolve, reject) => {
    if (!socket) return reject(new Error('WebSocket não ligado'));
    socket.timeout(5000).emit('join', sala, (err: Error | null, resp?: { ok: boolean; error?: string }) => {
      if (err) return reject(new Error('Servidor não respondeu'));
      resolve(resp || { ok: false, error: 'sem resposta' });
    });
  });
}

export function leaveSala(sala: string): void {
  socket?.emit('leave', sala);
}

export function disconnectSocket(): void {
  socket?.disconnect();
  socket = null;
}
