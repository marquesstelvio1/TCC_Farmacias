import React, { useState, useEffect } from 'react';
import {
  Search,
  Shield,
  ShieldAlert,
  Mail,
  Phone,
  CheckCircle,
  XCircle,
  FileText,
  Bike,
  Trash2,
  Pencil,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminApi } from '../../services/adminApi';
import { EstafetasSkeleton } from '../../components/Skeleton';

interface Estafeta {
  id: number;
  nome: string;
  email: string;
  telefone: string | null;
  ativo: boolean;
  criado_em: string;
  bi_passaporte_numero?: string | null;
  bi_passaporte_url?: string | null;
  livrete_url?: string | null;
  tipo_veiculo?: 'moto' | 'carro' | 'bicicleta' | 'outro' | null;
  matricula?: string | null;
  marca_modelo?: string | null;
  status_candidatura?: 'pendente' | 'aprovada' | 'rejeitada';
  motivo_rejeicao?: string | null;
  saldo_aoa?: number;
}

interface RecargaAdmin {
  id: number;
  estafeta_id: number;
  estafeta_nome: string;
  estafeta_email: string;
  estafeta_telefone: string | null;
  valor_aoa: number;
  metodo: string;
  referencia: string | null;
  status: 'pendente' | 'confirmada' | 'rejeitada';
  criado_em: string;
}

export default function EstafetasAdminPage() {
  const { token } = useAuth();
  const [aba, setAba] = useState<'estafetas' | 'recargas'>('estafetas');
  const [filtroCandidatura, setFiltroCandidatura] = useState<'todos' | 'pendente' | 'aprovada' | 'rejeitada'>('todos');
  const [estafetas, setEstafetas] = useState<Estafeta[]>([]);
  const [recargas, setRecargas] = useState<RecargaAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  // Modal de edição (telefone e veículo)
  const [editando, setEditando] = useState<Estafeta | null>(null);
  const [editTelefone, setEditTelefone] = useState('');
  const [editVeiculo, setEditVeiculo] = useState<'moto' | 'carro' | 'bicicleta' | 'outro'>('moto');
  const [editMatricula, setEditMatricula] = useState('');
  const [editMarcaModelo, setEditMarcaModelo] = useState('');

  useEffect(() => {
    loadData();
  }, [token]);

  const loadData = async () => {
    if (!token) return;
    try {
      setLoading(true);
      setError('');
      const [estData, recData] = await Promise.all([
        adminApi.getEstafetas(token),
        adminApi.getRecargasEstafetas(token),
      ]);
      setEstafetas(estData);
      setRecargas(recData);
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar estafetas');
    } finally {
      setLoading(false);
    }
  };

  const toggleAtivo = async (id: number, ativo: boolean) => {
    if (!token) return;
    try {
      await adminApi.updateEstafeta(token, id, { ativo: !ativo });
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Erro ao atualizar estafeta');
    }
  };

  const avaliarCandidatura = async (id: number, status: 'aprovada' | 'rejeitada') => {
    if (!token) return;
    let motivo: string | undefined;
    if (status === 'rejeitada') {
      const resp = window.prompt('Motivo da rejeição (opcional):');
      if (resp === null) return;
      motivo = resp.trim() || undefined;
    }
    try {
      await adminApi.avaliarCandidaturaEstafeta(token, id, status, motivo);
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Erro ao avaliar candidatura');
    }
  };

  const abrirEdicao = (e: Estafeta) => {
    setEditando(e);
    setEditTelefone(e.telefone || '');
    setEditVeiculo(e.tipo_veiculo || 'moto');
    setEditMatricula(e.matricula || '');
    setEditMarcaModelo(e.marca_modelo || '');
  };

  const salvarEdicao = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!token || !editando) return;
    try {
      await adminApi.updateEstafeta(token, editando.id, {
        telefone: editTelefone || null,
        tipo_veiculo: editVeiculo,
        matricula: editMatricula || null,
        marca_modelo: editMarcaModelo || null,
      });
      setEditando(null);
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Erro ao guardar alterações');
    }
  };

  const eliminarEstafeta = async (e: Estafeta) => {
    if (!token) return;
    if (!window.confirm(`Eliminar permanentemente a conta do estafeta "${e.nome}"?`)) return;
    try {
      await adminApi.deleteEstafeta(token, e.id);
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Erro ao eliminar estafeta');
    }
  };

  const processarRecarga = async (id: number, acao: 'confirmar' | 'rejeitar') => {
    if (!token) return;
    try {
      await adminApi.confirmarRecargaEstafeta(token, id, acao);
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Erro ao processar recarga');
    }
  };

  const filtered = estafetas.filter((e) => {
    const matchSearch =
      e.nome.toLowerCase().includes(search.toLowerCase()) ||
      e.email.toLowerCase().includes(search.toLowerCase()) ||
      (e.matricula || '').toLowerCase().includes(search.toLowerCase());
    const matchStatus =
      filtroCandidatura === 'todos' || (e.status_candidatura || 'aprovada') === filtroCandidatura;
    return matchSearch && matchStatus;
  });

  const pendentes = estafetas.filter((e) => e.status_candidatura === 'pendente').length;
  const ativos = estafetas.filter((e) => e.ativo && e.status_candidatura !== 'pendente').length;
  const recargasPendentes = recargas.filter((r) => r.status === 'pendente').length;

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Estafetas</h1>
          <p className="text-sm text-gray-500 mt-1">
            Candidaturas (BI/Passaporte e Livrete), veículos, contas e recargas (mín. 500 AOA)
          </p>
        </div>

        <div className="flex bg-gray-100 p-1 rounded-lg text-sm">
          <button
            type="button"
            onClick={() => setAba('estafetas')}
            className={`px-3.5 py-1.5 rounded-md font-medium transition-colors ${
              aba === 'estafetas' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
            }`}
          >
            Estafetas ({estafetas.length})
          </button>
          <button
            type="button"
            onClick={() => setAba('recargas')}
            className={`px-3.5 py-1.5 rounded-md font-medium transition-colors ${
              aba === 'recargas' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
            }`}
          >
            Recargas {recargasPendentes > 0 ? `(${recargasPendentes})` : ''}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded-lg">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-teal-100 rounded-lg">
              <Shield size={20} className="text-teal-700" />
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider">Ativos / Aprovados</p>
              <p className="text-2xl font-bold text-gray-900">{ativos}</p>
            </div>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-100 rounded-lg">
              <ShieldAlert size={20} className="text-amber-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider">Candidaturas pendentes</p>
              <p className="text-2xl font-bold text-gray-900">{pendentes}</p>
            </div>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-100 rounded-lg">
              <Wallet size={20} className="text-blue-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider">Recargas pendentes</p>
              <p className="text-2xl font-bold text-gray-900">{recargasPendentes}</p>
            </div>
          </div>
        </div>
      </div>

      {aba === 'estafetas' ? (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
          <div className="p-4 border-b border-gray-100 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar por nome, email ou matrícula..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="flex gap-1.5 text-xs">
              {(['todos', 'pendente', 'aprovada', 'rejeitada'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFiltroCandidatura(f)}
                  className={`px-3 py-1.5 rounded-lg font-medium capitalize ${
                    filtroCandidatura === f
                      ? 'bg-[#0B2D39] text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <EstafetasSkeleton />
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-gray-500 text-sm">Nenhum estafeta encontrado.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Estafeta</th>
                    <th className="px-4 py-3">Veículo & Docs</th>
                    <th className="px-4 py-3">Candidatura</th>
                    <th className="px-4 py-3">Saldo</th>
                    <th className="px-4 py-3">Conta</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtered.map((e) => (
                    <tr key={e.id} className="hover:bg-gray-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-900">{e.nome}</p>
                        <p className="text-xs text-gray-500 flex items-center gap-1">
                          <Mail size={12} /> {e.email}
                        </p>
                        <p className="text-xs text-gray-500 flex items-center gap-1">
                          <Phone size={12} /> {e.telefone || 'Sem número'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-medium text-gray-800 flex items-center gap-1">
                          <Bike size={13} className="text-teal-700" />
                          <span className="capitalize">{e.tipo_veiculo || 'moto'}</span>
                          {e.matricula ? ` · ${e.matricula}` : ''}
                        </p>
                        {e.marca_modelo && <p className="text-xs text-gray-500">{e.marca_modelo}</p>}
                        <div className="flex items-center gap-2 mt-1">
                          {e.bi_passaporte_url && (
                            <a
                              href={e.bi_passaporte_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:underline"
                            >
                              <FileText size={12} /> BI/Passaporte
                            </a>
                          )}
                          {e.livrete_url && (
                            <a
                              href={e.livrete_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:underline"
                            >
                              <FileText size={12} /> Livrete
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                            e.status_candidatura === 'aprovada'
                              ? 'bg-emerald-100 text-emerald-700'
                              : e.status_candidatura === 'rejeitada'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {e.status_candidatura || 'aprovada'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-gray-900">
                        {(e.saldo_aoa ?? 0).toLocaleString('pt-AO')} AOA
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleAtivo(e.id, e.ativo)}
                          className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full ${
                            e.ativo ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {e.ativo ? <CheckCircle size={13} /> : <XCircle size={13} />}
                          {e.ativo ? 'Ativo' : 'Suspenso'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {e.status_candidatura === 'pendente' && (
                            <>
                              <button
                                type="button"
                                onClick={() => avaliarCandidatura(e.id, 'aprovada')}
                                className="px-2.5 py-1 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-md"
                              >
                                Aprovar
                              </button>
                              <button
                                type="button"
                                onClick={() => avaliarCandidatura(e.id, 'rejeitada')}
                                className="px-2.5 py-1 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-md"
                              >
                                Rejeitar
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => abrirEdicao(e)}
                            title="Editar contacto/veículo"
                            className="p-1.5 text-gray-500 hover:text-teal-700 rounded-md hover:bg-gray-100"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => eliminarEstafeta(e)}
                            title="Eliminar conta"
                            className="p-1.5 text-gray-500 hover:text-red-600 rounded-md hover:bg-red-50"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-x-auto">
          {recargas.length === 0 ? (
            <div className="p-10 text-center text-gray-500 text-sm">Nenhuma recarga registada.</div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Estafeta</th>
                  <th className="px-4 py-3">Valor</th>
                  <th className="px-4 py-3">Método / Ref.</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recargas.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-gray-900">{r.estafeta_nome}</p>
                      <p className="text-xs text-gray-500">{r.estafeta_email}</p>
                    </td>
                    <td className="px-4 py-3 font-bold text-gray-900">
                      {r.valor_aoa.toLocaleString('pt-AO')} AOA
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600">
                      {r.metodo} · {r.referencia || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                          r.status === 'confirmada'
                            ? 'bg-emerald-100 text-emerald-700'
                            : r.status === 'rejeitada'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.status === 'pendente' && (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => processarRecarga(r.id, 'confirmar')}
                            className="px-2.5 py-1 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-md"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => processarRecarga(r.id, 'rejeitar')}
                            className="px-2.5 py-1 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-md"
                          >
                            Rejeitar
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Modal de edição de contacto e veículo */}
      {editando && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900">Atualizar estafeta: {editando.nome}</h2>
            <form onSubmit={salvarEdicao} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                  Telemóvel
                </label>
                <input
                  type="tel"
                  value={editTelefone}
                  onChange={(e) => setEditTelefone(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                    Veículo
                  </label>
                  <select
                    value={editVeiculo}
                    onChange={(e) => setEditVeiculo(e.target.value as any)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                  >
                    <option value="moto">Motorizada</option>
                    <option value="carro">Carro</option>
                    <option value="bicicleta">Bicicleta</option>
                    <option value="outro">Outro</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                    Matrícula
                  </label>
                  <input
                    type="text"
                    value={editMatricula}
                    onChange={(e) => setEditMatricula(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                  Marca / Modelo
                </label>
                <input
                  type="text"
                  value={editMarcaModelo}
                  onChange={(e) => setEditMarcaModelo(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditando(null)}
                  className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold bg-[#0B2D39] text-white rounded-lg hover:bg-[#154A5C]"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
