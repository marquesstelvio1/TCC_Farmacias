import React, { useState, useEffect } from 'react';
import { Search, Filter, Mail, Plus, MoreVertical, CheckCircle, Clock, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { AdminUser } from '../../services/adminApi';
import { adminApi } from '../../services/adminApi';
import { UsuariosSkeleton } from '../../components/Skeleton';

type Filtro = 'todos' | 'ativos' | 'inativos';

export default function UsuariosAdminPage() {
  const { token } = useAuth();
  const [usuarios, setUsuarios] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [error, setError] = useState('');

  useEffect(() => {
    loadUsuarios();
  }, [token]);

  const loadUsuarios = async () => {
    if (!token) return;
    try {
      setLoading(true);
      const data = await adminApi.getUsuarios(token);
      setUsuarios(data.filter((u) => u.tipo === 'cliente'));
    } catch (err: any) {
      setError(err.error || 'Erro ao carregar utilizadores');
    } finally {
      setLoading(false);
    }
  };

  const filtered = usuarios.filter((u) => {
    const matchSearch =
      u.nome.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase());

    if (!matchSearch) return false;

    if (filtro === 'ativos') return u.ativo;
    if (filtro === 'inativos') return !u.ativo;
    return true;
  });

  const total = usuarios.length;
  const ativos = usuarios.filter((u) => u.ativo).length;
  const inativos = total - ativos;

  const getTipoLabel = (tipo: string) => {
    switch (tipo) {
      case 'admin':
        return 'Administrador';
      case 'superadmin':
        return 'Super Admin';
      case 'cliente':
        return 'Cliente';
      case 'estafeta':
        return 'Estafeta';
      default:
        return tipo;
    }
  };

  const getTipoColor = (tipo: string) => {
    switch (tipo) {
      case 'admin':
      case 'superadmin':
        return 'bg-purple-100 text-purple-700';
      case 'cliente':
        return 'bg-blue-100 text-blue-700';
      case 'estafeta':
        return 'bg-emerald-100 text-emerald-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold tracking-widest text-teal-700 uppercase mb-1">
            GESTÃO DA PLATAFORMA
          </p>
          <h1 className="text-2xl font-bold text-gray-900">Utilizadores</h1>
        </div>
        <button className="flex items-center gap-2 bg-[#0B2D39] hover:bg-[#154A5C] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
          <Plus size={18} />
          Convidar utilizador
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded-lg">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-100 rounded-lg">
              <Mail size={20} className="text-blue-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider">Utilizadores</p>
              <p className="text-2xl font-bold text-gray-900">{total}</p>
            </div>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-100 rounded-lg">
              <CheckCircle size={20} className="text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider">Contas ativas</p>
              <p className="text-2xl font-bold text-gray-900">{ativos}</p>
            </div>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-100 rounded-lg">
              <Clock size={20} className="text-amber-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider">Inativos</p>
              <p className="text-2xl font-bold text-gray-900">{inativos}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
        <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {(['todos', 'ativos', 'inativos'] as Filtro[]).map((f) => (
              <button
                key={f}
                onClick={() => setFiltro(f)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  filtro === f
                    ? 'bg-teal-50 text-teal-700'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {f === 'todos' ? 'Todos' : f === 'ativos' ? 'Ativos' : 'Inativos'}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 w-64"
              />
            </div>
            <button className="flex items-center gap-2 px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50">
              <Filter size={16} />
              Filtros
            </button>
          </div>
        </div>

        {loading ? (
          <UsuariosSkeleton />
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">
            {search ? 'Nenhum utilizador encontrado' : 'Nenhum utilizador cadastrado'}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Utilizador
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Função
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Estado
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Criado em
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtered.map((usuario) => (
                    <tr key={usuario.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-sm font-medium text-emerald-700">
                            {usuario.nome.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{usuario.nome}</p>
                            <p className="text-sm text-gray-500">{usuario.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${getTipoColor(usuario.tipo)}`}>
                          {getTipoLabel(usuario.tipo)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {usuario.ativo ? (
                          <span className="flex items-center gap-1.5 text-sm text-emerald-600">
                            <CheckCircle size={14} />
                            Ativo
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5 text-sm text-red-600">
                            <XCircle size={14} />
                            Inativo
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {new Date(usuario.criado_em).toLocaleDateString('pt-PT')}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
                          <MoreVertical size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between text-sm text-gray-500">
              <p>Mostrando {filtered.length} de {total} utilizadores</p>
              <div className="flex items-center gap-2">
                <button className="px-3 py-1 border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-50" disabled>
                  Anterior
                </button>
                <button className="px-3 py-1 border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-50" disabled>
                  Próximo
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
