import { limparSessao, obterTokenSessao } from '../utils/session';
import { supabase } from './supabase';

const API_BASE = '/api';

export interface Encomenda {
  id: number;
  usuario_id: number;
  cliente: string;
  status: 'pendente' | 'confirmada' | 'em_preparacao' | 'pronta' | 'em_entrega' | 'entregue' | 'cancelada';
  total: number;
  criado_em: string;
}

export interface HorarioDia {
  fechado: boolean;
  abre: string;
  fecha: string;
}

export interface FarmaciaPerfil {
  id: number;
  nome: string;
  telefone: string | null;
  email: string | null;
  cidade: string;
  bairro: string;
  rua: string;
  numero: string;
  logo_url: string | null;
  banner_url: string | null;
  galeria: string[];
  servicos: string[];
  metodos_pagamento: string[];
  whatsapp: string | null;
  morada: string | null;
  descricao: string | null;
  website: string | null;
  email_publico: string | null;
  instagram: string | null;
  facebook: string | null;
  aberto_24h: boolean;
  horarios: Record<string, HorarioDia>;
}

export class SessaoInvalidaError extends Error {
  constructor(message = 'Sessão expirada ou inválida') {
    super(message);
    this.name = 'SessaoInvalidaError';
  }
}

function exigirToken(): string {
  const token = obterTokenSessao('farmacia');
  if (!token) {
    limparSessao('farmacia');
    throw new SessaoInvalidaError();
  }
  return token;
}

function handleAuthFailure(status: number) {
  if (status === 401 || status === 403) {
    limparSessao('farmacia');
    throw new SessaoInvalidaError();
  }
}

export async function getEncomendas(): Promise<Encomenda[]> {
  const token = exigirToken();
  const response = await fetch(`${API_BASE}/farmacias/encomendas`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  handleAuthFailure(response.status);
  if (!response.ok) throw new Error('Erro ao buscar encomendas');
  return response.json();
}

export async function updateEncomendaStatus(id: number, status: Encomenda['status']): Promise<Encomenda> {
  const token = exigirToken();
  const response = await fetch(`${API_BASE}/farmacias/encomendas/${id}/status`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status }),
  });
  handleAuthFailure(response.status);
  if (!response.ok) throw new Error('Erro ao atualizar status');
  return response.json();
}

export async function getPerfilFarmacia(): Promise<FarmaciaPerfil> {
  const token = exigirToken();
  const response = await fetch(`${API_BASE}/farmacias/perfil`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  handleAuthFailure(response.status);
  if (!response.ok) throw new Error('Erro ao carregar perfil da farmácia');
  return response.json();
}

export async function savePerfilFarmacia(
  payload: Partial<FarmaciaPerfil>
): Promise<FarmaciaPerfil> {
  const token = exigirToken();
  const response = await fetch(`${API_BASE}/farmacias/perfil`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  handleAuthFailure(response.status);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Erro ao guardar perfil da farmácia');
  }
  return response.json();
}

export async function uploadImagemPerfil(file: File): Promise<string> {
  const token = exigirToken();
  const form = new FormData();
  form.append('imagem', file);

  const response = await fetch(`${API_BASE}/farmacias/perfil/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  handleAuthFailure(response.status);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Erro ao enviar imagem');
  }
  const data = await response.json();
  return data.url as string;
}

export interface ProdutoFarmacia {
  id: number;
  nome: string;
  descricao: string | null;
  preco: number;
  quantidade: number;
  sku: string | null;
  marca: string | null;
  categoria: string | null;
  unidade: string;
  imagem_url: string | null;
  farmacia_id: number;
  criado_em: string;
  atualizado_em: string;
}

export type ProdutoPayload = {
  nome: string;
  descricao?: string | null;
  preco: number;
  quantidade: number;
  sku?: string | null;
  marca?: string | null;
  categoria?: string | null;
  unidade?: string;
  imagem_url?: string | null;
};

export interface MarcaSugestao {
  id: number;
  nome: string;
  logo_url: string | null;
  total_produtos: number;
}

export async function getMarcasFarmacia(): Promise<MarcaSugestao[]> {
  const token = exigirToken();
  const response = await fetch(`${API_BASE}/farmacias/marcas`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  handleAuthFailure(response.status);
  if (!response.ok) throw new Error('Erro ao carregar marcas');
  return response.json();
}

export async function getProdutosFarmacia(): Promise<ProdutoFarmacia[]> {
  const token = exigirToken();
  const response = await fetch(`${API_BASE}/farmacias/produtos`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  handleAuthFailure(response.status);
  if (!response.ok) throw new Error('Erro ao carregar produtos');
  return response.json();
}

export async function createProdutoFarmacia(payload: ProdutoPayload): Promise<ProdutoFarmacia> {
  const token = exigirToken();
  const response = await fetch(`${API_BASE}/farmacias/produtos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  handleAuthFailure(response.status);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Erro ao criar produto');
  }
  return response.json();
}

export async function updateProdutoFarmacia(id: number, payload: ProdutoPayload): Promise<ProdutoFarmacia> {
  const token = exigirToken();
  const response = await fetch(`${API_BASE}/farmacias/produtos/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  handleAuthFailure(response.status);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Erro ao atualizar produto');
  }
  return response.json();
}

export async function updateProdutoStock(id: number, quantidade: number): Promise<ProdutoFarmacia> {
  const token = exigirToken();
  const response = await fetch(`${API_BASE}/farmacias/produtos/${id}/stock`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ quantidade }),
  });
  handleAuthFailure(response.status);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Erro ao atualizar stock');
  }
  return response.json();
}

export async function deleteProdutoFarmacia(id: number): Promise<void> {
  const token = exigirToken();
  const response = await fetch(`${API_BASE}/farmacias/produtos/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  handleAuthFailure(response.status);
  if (!response.ok) throw new Error('Erro ao excluir produto');
}

export async function importarProdutosFarmacia(produtos: ProdutoPayload[]): Promise<{ inseridos: number; produtos: ProdutoFarmacia[] }> {
  const token = exigirToken();
  const response = await fetch(`${API_BASE}/farmacias/produtos/importar`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ produtos }),
  });
  handleAuthFailure(response.status);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Erro ao importar produtos');
  }
  return response.json();
}

export async function uploadImagemProduto(file: File): Promise<string> {
  exigirToken();

  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um ficheiro de imagem válido.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('A imagem deve ter no máximo 5 MB.');
  }

  const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
  const filePath = `catalogo/${crypto.randomUUID()}.${ext}`;

  const { data, error } = await supabase.storage
    .from('produtos')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (error) {
    throw new Error(error.message || 'Erro ao enviar imagem para o bucket produtos');
  }

  const { data: urlData } = supabase.storage.from('produtos').getPublicUrl(data.path);
  return urlData.publicUrl;
}

export async function exportarCatalogoPdfAyla(): Promise<void> {
  const token = exigirToken();
  const response = await fetch(`${API_BASE}/farmacias/produtos/exportar-pdf`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  handleAuthFailure(response.status);
  if (!response.ok) throw new Error('Erro ao exportar PDF do catálogo');

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `catalogo-ayla-${new Date().toISOString().slice(0, 10)}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
