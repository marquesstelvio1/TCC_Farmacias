import { supabase } from './supabase';

const API_BASE = '/api/admin';

/**
 * Em 401 (token expirado/inválido): limpa a sessão e volta para o login.
 * Lança erro para o caller tratar na UI antes do redirect.
 */
function sessaoExpirada(): never {
  localStorage.removeItem('admin_token');
  localStorage.removeItem('admin_usuario');
  if (!window.location.pathname.startsWith('/admin/login')) {
    window.location.assign('/admin/login?expirada=1');
  }
  throw new Error('Sessão expirada. Faça login novamente.');
}

async function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  const authAtual = headers.get('Authorization');
  if (!authAtual || authAtual === 'Bearer null' || authAtual === 'Bearer undefined') {
    const tokenSalvo = localStorage.getItem('admin_token');
    if (tokenSalvo) {
      headers.set('Authorization', `Bearer ${tokenSalvo}`);
    } else {
      headers.delete('Authorization');
    }
  }
  const response = await globalThis.fetch(url, { ...init, headers });
  if (response.status === 401) sessaoExpirada();
  return response;
}

interface AdminUser {
  id: number;
  nome: string;
  email: string;
  tipo: string;
  telefone?: string;
  ativo: boolean;
  criado_em: string;
}

interface Pharmacy {
  id: number;
  nome: string;
  cnpj: string;
  cidade: string;
  bairro: string;
  rua: string;
  numero: string;
  cep: string;
  telefone?: string;
  email?: string;
  responsavel?: string | null;
  estado: 'ativa' | 'inativa';
  ativa: boolean;
  criado_em: string;
  atualizado_em?: string;
  latitude?: number;
  longitude?: number;
}

interface DashboardStats {
  // legado
  totalUsuarios: number;
  totalFarmacias: number;
  totalEncomendas: number;
  // cartões
  encomendasHoje: number;
  variacaoEncomendas: number | null;
  farmaciasAtivas: number;
  farmaciasNovaSemana: number;
  estafetasDisponiveis: number;
  estafetasEmEntrega: number;
  tempoMedioEntregaMin: number | null;
  volume7dias: { dia: string; qtd: number }[];
  encomendasRecentes: {
    id: number;
    status: string;
    total: number;
    farmacia: string;
    localidade: string;
    hora: string;
  }[];
  requerAtencao: { adesoesFarmacias: number; estafetasAnalise: number };
}

interface AcompanhamentoMetricas {
  resumo: {
    total_encomendas: string;
    total_clientes: string;
    total_produtos: string;
    receita_total: string;
  };
  topProdutos: { nome: string; unidades: string; receita: string }[];
  topClientes: { nome: string; encomendas: string; total_gasto: string }[];
  encomendasPorStatus: { status: string; qtd: string; total: string }[];
  encomendasPorMes: { mes: string; qtd: string; total: string }[];
  encomendasPorDia: { dia: string; qtd: string }[];
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface LoginResponse {
  token: string;
  usuario: {
    id: number;
    nome: string;
    email: string;
    tipo: string;
    ativo: boolean;
  };
}

export interface Marca {
  id: number;
  nome: string;
  logo_url: string | null;
  ativo: boolean;
  produtos_count?: number;
  farmacias_count?: number;
  criado_em: string;
  atualizado_em: string;
}

export interface Transacao {
  id: number;
  tipo: 'receita' | 'despesa';
  descricao: string;
  valor: string | number;
  comissao: string | number;
  liquido: string | number;
  data: string;
  status: 'pendente' | 'concluido' | 'cancelado';
  farmacia_id: number | null;
  estafeta_id: number | null;
}

export interface MetricasFinanceiras {
  receitas: string;
  despesas: string;
  comissao_total: string;
  total_pedidos: string;
  pedidos_entregues: string;
  pedidos_nao_pagos: string;
  receita_pendente?: string;
  receita_perdida?: string;
}

export interface FaturamentoFarmaciaItem {
  id: number;
  nome: string;
  estado: 'ativa' | 'inativa';
  ativa: boolean;
  faturamento: number;
  concluido: number;
  pedidos_entregues: number;
  pedidos_total: number;
  lucro: number;
  valor_a_liquidar: number;
}

export interface FaturamentoFarmaciasResponse {
  mes: string;
  taxa_comissao: number;
  faturamento_periodo: number;
  lucro_plataforma: number;
  total_a_liquidar: number;
  farmacias: FaturamentoFarmaciaItem[];
}

export interface ResumoEstafeta {
  id: number;
  nome: string;
  ganhos_liquidos: string;
  pagos: string;
  pendentes: string;
  confirmados: string;
  entregas: string;
}

export const adminApi = {
  async login(email: string, senha: string): Promise<LoginResponse> {
    // fetch puro (sem tratamento de 401): 401 aqui é senha errada, não sessão expirada
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, senha }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao fazer login');
    }

    return response.json();
  },

  async getUsuarios(token: string): Promise<AdminUser[]> {
    const response = await apiFetch(`${API_BASE}/usuarios`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error('Erro ao carregar usuários');
    }

    return response.json();
  },

  async criarUsuario(token: string, data: { nome: string; email: string; senha: string; tipo: string; telefone?: string }): Promise<AdminUser> {
    const response = await apiFetch(`${API_BASE}/usuarios`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao criar usuário');
    }

    return response.json();
  },

  async atualizarUsuario(token: string, id: number, data: { nome: string; email: string; tipo: string; telefone?: string; ativo: boolean }): Promise<AdminUser> {
    const response = await apiFetch(`${API_BASE}/usuarios/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error('Erro ao atualizar usuário');
    }

    return response.json();
  },

  async excluirUsuario(token: string, id: number): Promise<void> {
    const response = await apiFetch(`${API_BASE}/usuarios/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error('Erro ao excluir usuário');
    }
  },

  async getFarmacias(token: string): Promise<Pharmacy[]> {
    const response = await apiFetch(`${API_BASE}/farmacias`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error('Erro ao carregar farmácias');
    }

    return response.json();
  },

  async criarFarmacia(
    token: string,
    data: Partial<Pharmacy>
  ): Promise<Pharmacy & { credenciais?: { email: string; senhaTemporaria: string } }> {
    const response = await apiFetch(`${API_BASE}/farmacias`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao criar farmácia');
    }

    return response.json();
  },

  async verCredenciaisFarmacia(
    token: string,
    id: number,
    senhaAdmin: string,
    regenerarSenha = false
  ): Promise<{
    nomeFarmacia: string;
    email: string;
    contaAtiva: boolean;
    senhaTemporaria?: string;
  }> {
    const response = await apiFetch(`${API_BASE}/farmacias/${id}/credenciais`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ senhaAdmin, regenerarSenha }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao verificar credenciais');
    }

    return response.json();
  },

  async atualizarFarmacia(token: string, id: number, data: Partial<Pharmacy>): Promise<Pharmacy> {
    const response = await apiFetch(`${API_BASE}/farmacias/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao atualizar farmácia');
    }

    return response.json();
  },

  async excluirFarmacia(token: string, id: number): Promise<void> {
    const response = await apiFetch(`${API_BASE}/farmacias/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao excluir farmácia');
    }
  },

  async getDashboard(token: string): Promise<DashboardStats> {
    const response = await apiFetch(`${API_BASE}/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error('Erro ao carregar dashboard');
    }

    return response.json();
  },

  async getAcompanhamento(token: string): Promise<AcompanhamentoMetricas> {
    const response = await apiFetch(`${API_BASE}/acompanhamento`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao carregar métricas');
    }

    return response.json();
  },

  async gerarRelatorio(token: string): Promise<string> {
    const response = await apiFetch(`${API_BASE}/acompanhamento/relatorio`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao gerar relatório');
    }

    const data = await response.json();
    return data.relatorio;
  },

  async chatAcompanhamento(token: string, message: string, history: ChatMessage[]): Promise<string> {
    const response = await apiFetch(`${API_BASE}/acompanhamento/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ message, history }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao enviar mensagem');
    }

    const data = await response.json();
    return data.response;
  },

  async getEstafetas(token: string): Promise<any[]> {
    const response = await apiFetch(`${API_BASE}/estafetas`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error('Erro ao carregar estafetas');
    }

    return response.json();
  },

  async updateEstafeta(
    token: string,
    id: number,
    data: {
      ativo?: boolean;
      telefone?: string | null;
      tipo_veiculo?: 'moto' | 'carro' | 'bicicleta' | 'outro';
      matricula?: string | null;
      marca_modelo?: string | null;
    }
  ): Promise<any> {
    const response = await apiFetch(`${API_BASE}/estafetas/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao atualizar estafeta');
    }

    return response.json();
  },

  async avaliarCandidaturaEstafeta(
    token: string,
    id: number,
    status: 'aprovada' | 'rejeitada',
    motivo_rejeicao?: string
  ): Promise<any> {
    const response = await apiFetch(`${API_BASE}/estafetas/${id}/candidatura`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status, motivo_rejeicao }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao avaliar candidatura');
    }

    return response.json();
  },

  async deleteEstafeta(token: string, id: number): Promise<void> {
    const response = await apiFetch(`${API_BASE}/estafetas/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao eliminar estafeta');
    }
  },

  async getRecargasEstafetas(token: string): Promise<any[]> {
    const response = await apiFetch(`${API_BASE}/estafetas/recargas`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error('Erro ao carregar recargas');
    }

    return response.json();
  },

  async confirmarRecargaEstafeta(
    token: string,
    id: number,
    acao: 'confirmar' | 'rejeitar'
  ): Promise<any> {
    const response = await apiFetch(`${API_BASE}/estafetas/recargas/${id}/confirmar`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ acao }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao processar recarga');
    }

    return response.json();
  },

  // ---------------------------------------------------------------- MARCAS
  async getMarcas(token: string, params: { ativo?: 'true' | 'false' | 'all'; busca?: string } = {}): Promise<Marca[]> {
    const query = new URLSearchParams();
    if (params.ativo) query.set('ativo', params.ativo);
    if (params.busca) query.set('busca', params.busca);
    const qs = query.toString();

    const response = await apiFetch(`${API_BASE}/marcas${qs ? `?${qs}` : ''}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao carregar marcas');
    }

    return response.json();
  },

  async criarMarca(token: string, data: { nome: string; ativo?: boolean }): Promise<Marca> {
    const response = await apiFetch(`${API_BASE}/marcas`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao criar marca');
    }

    return response.json();
  },

  async atualizarMarca(token: string, id: number, data: { nome: string; ativo: boolean; logo_url?: string | null }): Promise<Marca> {
    const response = await apiFetch(`${API_BASE}/marcas/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao atualizar marca');
    }

    return response.json();
  },

  async excluirMarca(token: string, id: number): Promise<void> {
    const response = await apiFetch(`${API_BASE}/marcas/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao excluir marca');
    }
  },

  async uploadLogo(token: string, id: number, file: File, nome: string, ativo = true): Promise<Marca> {
    if (!file.type.startsWith('image/')) {
      throw new Error('Selecione um ficheiro de imagem válido.');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('A imagem deve ter no máximo 5 MB.');
    }

    const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
    const filePath = `marcas/marca-${id}-${crypto.randomUUID()}.${ext}`;

    const { data, error } = await supabase.storage
      .from('produtos')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type,
      });

    if (error) {
      throw new Error(error.message || 'Erro ao enviar logo para o bucket produtos');
    }

    const { data: urlData } = supabase.storage.from('produtos').getPublicUrl(data.path);
    return this.atualizarMarca(token, id, {
      nome,
      ativo,
      logo_url: urlData.publicUrl,
    });
  },

  // -------------------------------------------------------------- FINANÇAS
  async getTransacoes(token: string, params: { tipo?: 'receita' | 'despesa' | 'all'; data_inicio?: string; data_fim?: string } = {}): Promise<Transacao[]> {
    const query = new URLSearchParams();
    if (params.tipo) query.set('tipo', params.tipo);
    if (params.data_inicio) query.set('data_inicio', params.data_inicio);
    if (params.data_fim) query.set('data_fim', params.data_fim);
    const qs = query.toString();

    const response = await apiFetch(`${API_BASE}/transacoes${qs ? `?${qs}` : ''}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao carregar transações');
    }

    return response.json();
  },

  async getMetricasFinanceiras(token: string): Promise<MetricasFinanceiras> {
    const response = await apiFetch(`${API_BASE}/financas/metricas`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao carregar métricas financeiras');
    }

    return response.json();
  },

  async getResumoEstafetas(token: string): Promise<ResumoEstafeta[]> {
    const response = await apiFetch(`${API_BASE}/financas/resumo-estafetas`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao carregar resumo de estafetas');
    }

    return response.json();
  },

  async getFaturamentoFarmacias(token: string, mes?: string): Promise<FaturamentoFarmaciasResponse> {
    const qs = mes ? `?mes=${encodeURIComponent(mes)}` : '';
    const response = await apiFetch(`${API_BASE}/financas/faturamento-farmacias${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao carregar faturamento por farmácia');
    }

    return response.json();
  },

  async liquidarEstafeta(token: string, id: number, valor: number): Promise<Transacao> {
    const response = await apiFetch(`${API_BASE}/estafetas/${id}/liquidar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ valor }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao liquidar ganhos');
    }

    return response.json();
  },

  async confirmarEstafeta(token: string, id: number, transacaoId?: number): Promise<{ confirmadas: number }> {
    const response = await apiFetch(`${API_BASE}/estafetas/${id}/confirmar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(transacaoId ? { transacao_id: transacaoId } : {}),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao confirmar ganhos');
    }

    return response.json();
  },

  async getSugestoesPerguntas(token: string): Promise<string[]> {
    const response = await apiFetch(`${API_BASE}/acompanhamento/sugestoes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Erro ao gerar sugestões');
    }

    const data = await response.json();
    return data.sugestoes || [];
  },
};

export type { AdminUser, Pharmacy, DashboardStats, AcompanhamentoMetricas, ChatMessage };
