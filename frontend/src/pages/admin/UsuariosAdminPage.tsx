import React, { useState, useEffect } from 'react';
import { LayoutDashboard, Users, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { AdminUser } from '../../services/adminApi';
import { adminApi } from '../../services/adminApi';

export default function UsuariosAdminPage() {
  const { token } = useAuth();
  const [usuarios, setUsuarios] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editData, setEditData] = useState<AdminUser | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const loadUsuarios = async () => {
      if (!token) return;

      setLoading(true);
      try {
        const data = await adminApi.getUsuarios(token);
        setUsuarios(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadUsuarios();
  }, [token]);

  const handleSave = async () => {
    if (!editData || !token) return;

    try {
      setLoading(true);
      const updatedUser = await adminApi.atualizarUsuario(token, editData.id, {
        nome: editData.nome,
        email: editData.email,
        tipo: editData.tipo,
        telefone: editData.telefone,
        ativo: editData.ativo,
      });
      setEditData(null);
      setIsEditing(false);
      setLoading(false);
      const index = usuarios.findIndex(u => u.id === updatedUser.id);
      if (index !== -1) {
        const next = [...usuarios];
        next[index] = updatedUser;
        setUsuarios(next);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!token) return;
    if (!confirm('Tem certeza que deseja excluir este usuário?')) return;

    try {
      setLoading(true);
      await adminApi.excluirUsuario(token, id);
      setLoading(false);
      setUsuarios(usuarios.filter(u => u.id !== id));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    const form = e.currentTarget as HTMLFormElement;
    const formData = new FormData(form);
    const nome = formData.get('nome') as string;
    const email = formData.get('email') as string;
    const senha = formData.get('senha') as string;
    const tipo = formData.get('tipo') as string;
    const telefone = formData.get('telefone') as string;

    try {
      setLoading(true);
      await adminApi.criarUsuario(token, { nome, email, senha, tipo, telefone });
      form.reset();
      setLoading(false);
      const data = await adminApi.getUsuarios(token);
      setUsuarios(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      <div className="flex flex-col md:flex-row h-screen">
        {/* Left Sidebar */}
        <nav className="w-full md:w-1/4 bg-white border-r border-gray-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-xl font-bold text-gray-900">cuida+ Admin</h1>
            <p className="text-sm text-gray-500">Gestão de usuários</p>
          </div>

          <div className="mb-4">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar usuários..."
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <form onSubmit={handleCreate} className="space-y-3 mb-6">
            <input
              type="text"
              name="nome"
              placeholder="Nome"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="email"
              name="email"
              placeholder="Email"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              name="senha"
              placeholder="Senha"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <select
              name="tipo"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="admin">admin</option>
              <option value="cliente">cliente</option>
              <option value="estafeta">estafeta</option>
            </select>
            <input
              type="text"
              name="telefone"
              placeholder="Telefone"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 text-white py-2 px-4 rounded-md font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              {loading ? 'Criando...' : 'Criar usuário'}
            </button>
          </form>
        </nav>

        {/* Main Content */}
        <main className="w-full md:w-3/4 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Usuários</h2>
              <p className="text-gray-600">Gerencie os usuários cadastrados no sistema.</p>
            </div>

            <div className="flex items-center gap-4 mb-4">
              <button
                className="bg-white text-gray-700 py-2 px-4 rounded-md border border-gray-300 hover:bg-gray-50 flex items-center gap-2"
              >
                <LayoutDashboard size={18} />
                Dashboard
              </button>
              <button
                className="bg-white text-gray-700 py-2 px-4 rounded-md border border-gray-300 hover:bg-gray-50 flex items-center gap-2"
              >
                <Users size={18} />
                Usuários
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-md mb-4 flex items-center gap-2">
              <svg className="w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2L2 7l10 10L12 17l10-10L12 7z" />
              </svg>
              {error}
            </div>
          )}

          {loading && (
            <div className="text-center py-8">
              <svg className="w-8 h-8 text-blue-500 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M6 6m0 0a4 4 0 0112 0 4 4 0 01-12 0z"></path>
              </svg>
              <p className="mt-2 text-gray-600">Carregando...</p>
            </div>
          )}

          {!loading && (
            <div className="overflow-x-auto">
              <table className="min-w-full bg-white border border-gray-200 rounded-lg shadow-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 w-16">ID</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-600">Nome</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-600">Email</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 w-24">Tipo</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 w-32">Telefone</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 w-24">Ativo</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 w-32">Criado em</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 w-32">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {usuarios
                    .filter(u =>
                      !searchTerm ||
                      u.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      u.tipo.toLowerCase().includes(searchTerm.toLowerCase())
                    )
                    .map((usuario) => (
                      <tr
                        key={usuario.id}
                        className="odd:bg-white even:bg-gray-50 transition-colors"
                      >
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {usuario.id}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {usuario.nome}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {usuario.email}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {usuario.tipo}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {usuario.telefone || '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {usuario.ativo ? 'Sim' : 'Não'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {new Date(usuario.criado_em).toLocaleDateString('pt-BR')}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex gap-2">
                            <button
                              onClick={() => {
                                setEditData(usuario);
                                setIsEditing(true);
                              }}
                              className="px-3 py-1.5 text-xs font-medium text-blue-500 hover:text-blue-700"
                            >
                              <Pencil size={14} className="mr-1" /> Editar
                            </button>
                            <button
                              onClick={() => handleDelete(usuario.id)}
                              className="px-3 py-1.5 text-xs font-medium text-red-500 hover:text-red-700"
                            >
                              <Trash2 size={14} className="mr-1" /> Excluir
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && usuarios.length > 0 && (
            <div className="mt-8 text-sm text-gray-600">
              Mostrando {usuarios.length} de {usuarios.length} usuários
            </div>
          )}

          {/* Formulário de Edição */}
          {isEditing && editData && (
            <div className="bg-white p-6 rounded-lg shadow-md border border-gray-200 mb-6">
              <h3 className="text-xl font-bold text-gray-900 mb-4">
                Editar usuário: {editData.nome}
              </h3>
              <form className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Nome</label>
                  <input
                    type="text"
                    value={editData.nome}
                    onChange={(e) =>
                      setEditData({ ...editData, nome: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Email</label>
                  <input
                    type="email"
                    value={editData.email}
                    onChange={(e) =>
                      setEditData({ ...editData, email: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Tipo</label>
                  <select
                    value={editData.tipo}
                    onChange={(e) =>
                      setEditData({ ...editData, tipo: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="admin">admin</option>
                    <option value="cliente">cliente</option>
                    <option value="estafeta">estafeta</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Telefone
                  </label>
                  <input
                    type="text"
                    value={editData.telefone}
                    onChange={(e) =>
                      setEditData({ ...editData, telefone: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Ativo
                  </label>
                  <select
                    value={editData.ativo ? 'true' : 'false'}
                    onChange={(e) =>
                      setEditData({ ...editData, ativo: e.target.value === 'true' })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="true">Sim</option>
                    <option value="false">Não</option>
                  </select>
                </div>
                <div className="flex justify-between">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="bg-white text-gray-700 py-2 px-4 rounded-md border border-gray-300 hover:bg-gray-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={loading}
                    className="bg-blue-600 text-white py-2 px-4 rounded-md font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
                  >
                    {loading ? 'Salvando...' : 'Salvar'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
