const API_BASE = '/api/admin';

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
  ativa: boolean;
  criado_em: string;
}

interface DashboardStats {
  totalUsuarios: number;
  totalFarmacias: number;
  totalEncomendas: number;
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

export const adminApi = {
  async login(email: string, senha: string): Promise<LoginResponse> {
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
    const response = await fetch(`${API_BASE}/usuarios`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error('Erro ao carregar usuários');
    }

    return response.json();
  },

  async criarUsuario(token: string, data: { nome: string; email: string; senha: string; tipo: string; telefone?: string }): Promise<AdminUser> {
    const response = await fetch(`${API_BASE}/usuarios`, {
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
    const response = await fetch(`${API_BASE}/usuarios/${id}`, {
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
    const response = await fetch(`${API_BASE}/usuarios/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error('Erro ao excluir usuário');
    }
  },

  async getFarmacias(token: string): Promise<Pharmacy[]> {
    const response = await fetch(`${API_BASE}/farmacias`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error('Erro ao carregar farmácias');
    }

    return response.json();
  },

  async criarFarmacia(token: string, data: Partial<Pharmacy>): Promise<Pharmacy> {
    const response = await fetch(`${API_BASE}/farmacias`, {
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

  async atualizarFarmacia(token: string, id: number, data: Partial<Pharmacy>): Promise<Pharmacy> {
    const response = await fetch(`${API_BASE}/farmacias/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error('Erro ao atualizar farmácia');
    }

    return response.json();
  },

  async excluirFarmacia(token: string, id: number): Promise<void> {
    const response = await fetch(`${API_BASE}/farmacias/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error('Erro ao excluir farmácia');
    }
  },

  async getDashboard(token: string): Promise<DashboardStats> {
    const response = await fetch(`${API_BASE}/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error('Erro ao carregar dashboard');
    }

    return response.json();
  },
};

export type { AdminUser, Pharmacy, DashboardStats };
