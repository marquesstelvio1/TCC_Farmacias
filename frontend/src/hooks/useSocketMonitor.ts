import { useEffect, useRef, useState } from 'react';
import { connectSocket, disconnectSocket } from '../services/socket';

export type SocketHealth = 'conectando' | 'operacional' | 'falha' | 'erro';

interface UseSocketMonitorOptions {
  onAuthError?: () => void;
  onOrderEvent?: () => void;
}

export function useSocketMonitor(token: string | null, options: UseSocketMonitorOptions = {}) {
  const [status, setStatus] = useState<SocketHealth>('conectando');
  const [mensagem, setMensagem] = useState<string>('A ligar ao servidor em tempo real...');
  const [toastVisivel, setToastVisivel] = useState(false);

  const onAuthErrorRef = useRef(options.onAuthError);
  const onOrderEventRef = useRef(options.onOrderEvent);
  onAuthErrorRef.current = options.onAuthError;
  onOrderEventRef.current = options.onOrderEvent;

  useEffect(() => {
    if (!token) {
      disconnectSocket();
      setStatus('erro');
      setMensagem('Sessão inativa para ligação em tempo real');
      return;
    }

    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleHide = (ms = 4000) => {
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(() => setToastVisivel(false), ms);
    };

    let socket: ReturnType<typeof connectSocket>;
    try {
      socket = connectSocket(token);
    } catch (err: any) {
      setStatus('erro');
      setMensagem(err?.message || 'Falha ao iniciar ligação em tempo real');
      setToastVisivel(true);
      return;
    }

    if (socket.connected) {
      setStatus('operacional');
      setMensagem('Conectado ao servidor em tempo real');
      setToastVisivel(true);
      scheduleHide();
    } else {
      setStatus('conectando');
      setMensagem('A ligar ao servidor em tempo real...');
    }

    const handleConnect = () => {
      setStatus('operacional');
      setMensagem('Conectado ao servidor em tempo real');
      setToastVisivel(true);
      scheduleHide();
    };

    const handleDisconnect = (reason: string) => {
      if (reason === 'io client disconnect') return;
      if (hideTimer) clearTimeout(hideTimer);
      setStatus('falha');
      setMensagem('Ligação em tempo real interrompida. A tentar reconectar...');
      setToastVisivel(true);
    };

    const handleConnectError = (err: Error) => {
      if (hideTimer) clearTimeout(hideTimer);
      const msg = err?.message || 'Erro de ligação';
      setStatus('erro');
      setMensagem(`Erro no Socket.IO: ${msg}`);
      setToastVisivel(true);

      const lower = msg.toLowerCase();
      if (lower.includes('token inválido') || lower.includes('autenticação necessária')) {
        onAuthErrorRef.current?.();
      }
    };

    const handleReconnectAttempt = () => {
      if (hideTimer) clearTimeout(hideTimer);
      setStatus('falha');
      setMensagem('Falha na ligação — a tentar reconectar...');
      setToastVisivel(true);
    };

    const handleReconnectError = () => {
      if (hideTimer) clearTimeout(hideTimer);
      setStatus('erro');
      setMensagem('Erro ao reconectar ao servidor em tempo real');
      setToastVisivel(true);
    };

    const handleOrderChange = () => {
      onOrderEventRef.current?.();
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.io.on('reconnect_attempt', handleReconnectAttempt);
    socket.io.on('reconnect_error', handleReconnectError);
    socket.on('encomenda:nova', handleOrderChange);
    socket.on('encomenda:atualizada', handleOrderChange);

    return () => {
      if (hideTimer) clearTimeout(hideTimer);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.io.off('reconnect_attempt', handleReconnectAttempt);
      socket.io.off('reconnect_error', handleReconnectError);
      socket.off('encomenda:nova', handleOrderChange);
      socket.off('encomenda:atualizada', handleOrderChange);
    };
  }, [token]);

  return {
    status,
    mensagem,
    toastVisivel,
    fecharToast: () => setToastVisivel(false),
  };
}
