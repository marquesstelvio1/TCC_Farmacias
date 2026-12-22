import React, { useState, useEffect } from 'react';
import { Search, Shield, ShieldAlert, Mail, Phone, CheckCircle, XCircle } from 'lucide-react';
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
}

export default function EstafetasAdminPage() {
  const { token } = useAuth();
  const [estafetas, setEstafetas] = useState<Estafeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    loadEstafetas();
  }, [token]);

  const loadEstafetas = async () => {
    if (!token) return;
    try {
      setLoading(true);
      const data = await adminApi.getEstafetas(token);
      setEstafetas(data);
    } catch (err: any) {
      setError(err.error || 'Erro ao carregar estafetas');
    } finally {
      setLoading(false);
    }
  };

  const toggleAtivo = async (id: number, ativo: boolean) => {
    if (!token) return;
    try {
      await adminApi.updateEstafeta(token, id, { nome: '', email: '', ativo: !ativo });
      loadEstafetas();
    } catch (err: any) {
      setError(err.error || 'Erro ao atualizar estafeta');
    }
  };

  const filtered = estafetas.filter(
    (e) =>
      e.nome.toLowerCase().includes(search.toLowerCase()) ||
      e.email.toLowerCase().includes(search.toLowerCase())
  );

  const ativos = filtered.filter((e) => e.ativo).length;
  const inativos = filtered.length - ativos;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Estafetas</h1>
          <p className="text-sm text-gray-500 mt-1">Visualização da equipe de entregas (auto-registro)</p>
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
            <div className="p-2.5 bg-emerald-100 rounded-lg">
              <Shield size={20} className="text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider">Ativos</p>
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
              <p className="text-xs text-gray-500 uppercase tracking-wider">Inativos</p>
              <p className="text-2xl font-bold text-gray-900">{inativos}</p>
            </div>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-100 rounded-lg">
              <Phone size={20} className="text-blue-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider">Total</p>
              <p className="text-2xl font-bold text-gray-900">{filtered.length}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
        <div className="p-4 border-b border-gray-100 flex items-center gap-3">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por nome ou email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        {loading ? (
          <EstafetasSkeleton />
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">
            {search ? 'Nenhum estafeta encontrado' : 'Nenhum estafeta cadastrado'}
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {filtered.map((estafeta) => (
              <div key={estafeta.id} className="p-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium ${estafeta.ativo ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                    {estafeta.nome.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-gray-900">{estafeta.nome}</p>
                      {!estafeta.ativo && <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full">Inativo</span>}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-gray-500 mt-0.5">
                      <span className="flex items-center gap-1">
                        <Mail size={12} />
                        {estafeta.email}
                      </span>
                      {estafeta.telefone && (
                        <span className="flex items-center gap-1">
                          <Phone size={12} />
                          {estafeta.telefone}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => toggleAtivo(estafeta.id, estafeta.ativo)}
                  className={`p-2 rounded-lg transition-colors ${estafeta.ativo ? 'text-amber-600 hover:bg-amber-50' : 'text-emerald-600 hover:bg-emerald-50'}`}
                  title={estafeta.ativo ? 'Desativar' : 'Ativar'}
                >
                  {estafeta.ativo ? <XCircle size={18} /> : <CheckCircle size={18} />}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
