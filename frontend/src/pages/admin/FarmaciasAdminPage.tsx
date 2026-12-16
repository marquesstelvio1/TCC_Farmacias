import React, { useState, useEffect } from 'react';
import { LayoutDashboard, Building2, Trash2, Pencil } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { Pharmacy } from '../../services/adminApi';
import { adminApi } from '../../services/adminApi';

export default function FarmaciasAdminPage() {
  const { token } = useAuth();
  const [farmacias, setFarmacias] = useState<Pharmacy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editData, setEditData] = useState<Pharmacy | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const loadFarmacias = async () => {
      if (!token) return;

      setLoading(true);
      try {
        const data = await adminApi.getFarmacias(token);
        setFarmacias(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadFarmacias();
  }, [token]);

  const handleSave = async () => {
    if (!editData || !token) return;

    try {
      setLoading(true);
      const updatedPharmacy = await adminApi.atualizarFarmacia(token, editData.id, editData);
      setEditData(null);
      setIsEditing(false);
      setLoading(false);
      const index = farmacias.findIndex(f => f.id === updatedPharmacy.id);
      if (index !== -1) {
        const next = [...farmacias];
        next[index] = updatedPharmacy;
        setFarmacias(next);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!token) return;
    if (!confirm('Tem certeza que deseja excluir esta farmácia?')) return;

    try {
      setLoading(true);
      await adminApi.excluirFarmacia(token, id);
      setLoading(false);
      setFarmacias(farmacias.filter(f => f.id !== id));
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
    const cnpj = formData.get('cnpj') as string;
    const cidade = formData.get('cidade') as string;
    const bairro = formData.get('bairro') as string;
    const rua = formData.get('rua') as string;
    const numero = formData.get('numero') as string;
    const cep = formData.get('cep') as string;
    const telefone = formData.get('telefone') as string;
    const email = formData.get('email') as string;

    try {
      setLoading(true);
      await adminApi.criarFarmacia(token, {
        nome,
        cnpj,
        cidade,
        bairro,
        rua,
        numero,
        cep,
        telefone,
        email,
        ativa: true,
      });
      form.reset();
      setLoading(false);
      const data = await adminApi.getFarmacias(token);
      setFarmacias(data);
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
        <nav className="w-full md:w-1/4 bg-white border-r border-gray-200 p-6 overflow-y-auto">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-xl font-bold text-gray-900">cuida+ Admin</h1>
            <p className="text-sm text-gray-500">Administração de farmácias</p>
          </div>

          <div className="mb-4">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar farmácias..."
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <form onSubmit={handleCreate} className="space-y-3 mb-6">
            <input
              type="text"
              name="nome"
              placeholder="Nome da farmácia"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              name="cnpj"
              placeholder="CNPJ (14 dígitos)"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              name="cidade"
              placeholder="Cidade"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              name="bairro"
              placeholder="Bairro"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              name="rua"
              placeholder="Rua"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              name="numero"
              placeholder="Número"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              name="cep"
              placeholder="CEP"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              name="telefone"
              placeholder="Telefone"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              name="email"
              placeholder="Email"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 text-white py-2 px-4 rounded-md font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              {loading ? 'Salvando...' : 'Criar farmácia'}
            </button>
          </form>
        </nav>

        {/* Main Content */}
        <main className="w-full md:w-3/4 p-6 overflow-y-auto">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Farmácias</h2>
              <p className="text-gray-600">Gerencie as farmácias cadastradas no sistema.</p>
            </div>

            <div className="flex items-center gap-4">
              <button className="bg-white text-gray-700 py-2 px-4 rounded-md border border-gray-300 hover:bg-gray-50 flex items-center gap-2">
                <LayoutDashboard size={18} />
                Dashboard
              </button>
              <button className="bg-white text-gray-700 py-2 px-4 rounded-md border border-gray-300 hover:bg-gray-50 flex items-center gap-2">
                <Building2 size={18} />
                Farmácias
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
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-600">ID</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-600">Nome</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-600">CNPJ</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-600">Cidade</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-600">Bairro</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-600">Ativo</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 w-32">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {farmacias
                    .filter(f =>
                      !searchTerm ||
                      f.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      f.cnpj.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      f.cidade.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      f.bairro.toLowerCase().includes(searchTerm.toLowerCase())
                    )
                    .map((farmacia) => (
                      <tr key={farmacia.id} className="odd:bg-white even:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{farmacia.id}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{farmacia.nome}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{farmacia.cnpj}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{farmacia.cidade}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{farmacia.bairro}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {farmacia.ativa ? 'Sim' : 'Não'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex gap-2">
                            <button
                              onClick={() => {
                                setEditData(farmacia);
                                setIsEditing(true);
                              }}
                              className="px-3 py-1.5 text-xs font-medium text-blue-500 hover:text-blue-700"
                            >
                              <Pencil size={14} className="mr-1" /> Editar
                            </button>
                            <button
                              onClick={() => handleDelete(farmacia.id)}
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
              {farmacias.length === 0 && (
                <p className="text-center py-6 text-gray-500">Nenhuma farmácia cadastrada</p>
              )}
            </div>
          )}

          {/* Formulário de Edição */}
          {isEditing && editData && (
            <div className="bg-white p-6 rounded-lg shadow-md border border-gray-200 mt-6">
              <h3 className="text-xl font-bold text-gray-900 mb-4">
                Editar farmácia: {editData.nome}
              </h3>
              <form className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Nome</label>
                  <input
                    type="text"
                    value={editData.nome}
                    onChange={(e) => setEditData({ ...editData, nome: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">CNPJ</label>
                  <input
                    type="text"
                    value={editData.cnpj}
                    onChange={(e) => setEditData({ ...editData, cnpj: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Cidade</label>
                    <input
                      type="text"
                      value={editData.cidade}
                      onChange={(e) => setEditData({ ...editData, cidade: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Bairro</label>
                    <input
                      type="text"
                      value={editData.bairro}
                      onChange={(e) => setEditData({ ...editData, bairro: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Rua</label>
                    <input
                      type="text"
                      value={editData.rua}
                      onChange={(e) => setEditData({ ...editData, rua: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Número</label>
                    <input
                      type="text"
                      value={editData.numero}
                      onChange={(e) => setEditData({ ...editData, numero: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">CEP</label>
                    <input
                      type="text"
                      value={editData.cep}
                      onChange={(e) => setEditData({ ...editData, cep: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Telefone</label>
                    <input
                      type="text"
                      value={editData.telefone || ''}
                      onChange={(e) => setEditData({ ...editData, telefone: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Email</label>
                    <input
                      type="text"
                      value={editData.email || ''}
                      onChange={(e) => setEditData({ ...editData, email: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Ativa</label>
                  <select
                    value={editData.ativa ? 'true' : 'false'}
                    onChange={(e) =>
                      setEditData({ ...editData, ativa: e.target.value === 'true' })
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
