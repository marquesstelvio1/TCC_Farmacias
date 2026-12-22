import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Loader2, X } from 'lucide-react';
import type { SocketHealth } from '../hooks/useSocketMonitor';

const STYLE_MAP: Record<
  SocketHealth,
  { badge: string; dot: string; label: string; toast: string }
> = {
  conectando: {
    badge: 'bg-gray-100 text-gray-600 border-gray-200',
    dot: 'bg-gray-400 animate-pulse',
    label: 'A ligar...',
    toast: 'bg-gray-900 text-white border-gray-800',
  },
  operacional: {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
    label: 'Tempo real: Operacional',
    toast: 'bg-emerald-50 text-emerald-800 border-emerald-200 shadow-lg shadow-emerald-900/5',
  },
  falha: {
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500 animate-pulse',
    label: 'Tempo real: Com falhas',
    toast: 'bg-amber-50 text-amber-800 border-amber-200 shadow-lg shadow-amber-900/5',
  },
  erro: {
    badge: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-500',
    label: 'Tempo real: Erro',
    toast: 'bg-red-50 text-red-800 border-red-200 shadow-lg shadow-red-900/5',
  },
};

export function SocketStatusBadge({
  status,
  mensagem,
}: {
  status: SocketHealth;
  mensagem?: string;
}) {
  const s = STYLE_MAP[status];
  return (
    <span
      title={mensagem || s.label}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap ${s.badge}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function SocketToast({
  status,
  mensagem,
  visivel,
  onClose,
}: {
  status: SocketHealth;
  mensagem: string;
  visivel: boolean;
  onClose: () => void;
}) {
  if (!visivel || !mensagem) return null;
  const s = STYLE_MAP[status];

  const Icon =
    status === 'operacional'
      ? CheckCircle2
      : status === 'falha'
      ? AlertTriangle
      : status === 'erro'
      ? XCircle
      : Loader2;

  return (
    <div className="fixed top-4 right-4 z-50 max-w-sm w-auto animate-fade-in">
      <div
        role="status"
        className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-xs font-semibold ${s.toast}`}
      >
        <Icon
          size={16}
          className={`shrink-0 ${status === 'conectando' ? 'animate-spin' : ''}`}
        />
        <span>{mensagem}</span>
        <button
          onClick={onClose}
          className="ml-1 p-0.5 rounded hover:bg-black/5 opacity-70 hover:opacity-100"
          aria-label="Fechar notificação"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
