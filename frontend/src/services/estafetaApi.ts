import { limparSessao, obterSessaoValida, obterTokenSessao } from '../utils/session';

export interface EstafetaUsuario {
  id: number;
  nome: string;
  email: string;
  tipo: string;
  telefone?: string | null;
  ativo: boolean;
}

export interface EstafetaPerfilCompleto extends EstafetaUsuario {
  bi_passaporte_numero: string | null;
  bi_passaporte_url: string | null;
  livrete_url: string | null;
  tipo_veiculo: 'moto' | 'carro' | 'bicicleta' | 'outro';
  matricula: string | null;
  marca_modelo: string | null;
  status_candidatura: 'pendente' | 'aprovada' | 'rejeitada';
  motivo_rejeicao: string | null;
  aprovado_em: string | null;
  saldo_aoa: number;
  saldo_minimo_aoa: number;
  elegivel_chamadas: boolean;
  online: boolean;
  em_entrega: boolean;
}

export interface EstafetaRecarga {
  id: number;
  valor_aoa: number;
  metodo: string;
  referencia: string | null;
  status: 'pendente' | 'confirmada' | 'rejeitada';
  criado_em: string;
  confirmado_em: string | null;
}

const rawBase = (import.meta.env.VITE_API_URL as string | undefined)?.trim() || '';
export const API_BASE = rawBase ? `${rawBase.replace(/\/+$/, '')}/api` : '/api';

export function getEstafetaSessao() {
  return obterSessaoValida<EstafetaUsuario>('estafeta', ['estafeta']);
}

export async function estafetaFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = obterTokenSessao('estafeta');
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && !path.includes('/conta')) {
    limparSessao('estafeta');
    window.location.href = '/estafeta/login?expirada=1';
    throw new Error('Sessão expirada');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((data as { error?: string }).error || 'Erro na comunicação com o servidor');
  }

  return data as T;
}

export const estafetaApi = {
  getPerfil: () => estafetaFetch<EstafetaPerfilCompleto>('/entregas/estafeta/perfil'),
  atualizarPerfil: (dados: {
    telefone: string;
    tipo_veiculo: 'moto' | 'carro' | 'bicicleta' | 'outro';
    matricula?: string | null;
    marca_modelo?: string | null;
    bi_passaporte_numero?: string | null;
  }) =>
    estafetaFetch('/entregas/estafeta/perfil', {
      method: 'PUT',
      body: JSON.stringify(dados),
    }),
  getRecargas: () => estafetaFetch<EstafetaRecarga[]>('/entregas/estafeta/recargas'),
  solicitarRecarga: (dados: {
    valor_aoa: number;
    metodo: 'transferencia' | 'multicaixa_express' | 'deposito';
    referencia: string;
  }) =>
    estafetaFetch<EstafetaRecarga>('/entregas/estafeta/recargas', {
      method: 'POST',
      body: JSON.stringify(dados),
    }),
  eliminarConta: (senha: string) =>
    estafetaFetch<{ message: string }>('/entregas/estafeta/conta', {
      method: 'DELETE',
      body: JSON.stringify({ senha }),
    }),
};
