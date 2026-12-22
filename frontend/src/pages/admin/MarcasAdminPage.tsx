import React, { useState, useEffect } from 'react';
import { Upload, X, Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminApi, Marca } from '../../services/adminApi';
import { MarcasSkeleton } from '../../components/Skeleton';

export default function MarcasAdminPage() {
  const { token } = useAuth();
  const [marcas, setMarcas] = useState<Marca[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [uploadModal, setUploadModal] = useState<Marca | null>(null);
  const [createModal, setCreateModal] = useState(false);
  const [novaNome, setNovaNome] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadMarcas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const loadMarcas = async () => {
    if (!token) return;
    try {
      setLoading(true);
      setError('');
      setMarcas(await adminApi.getMarcas(token));
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar marcas');
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (marca: Marca, file: File) => {
    if (!token) return;
    try {
      setSaving(true);
      setError('');
      const atualizada = await adminApi.uploadLogo(token, marca.id, file, marca.nome, marca.ativo);
      setMarcas(
        marcas.map((m) =>
          m.id === marca.id
            ? {
                ...atualizada,
                produtos_count: atualizada.produtos_count ?? m.produtos_count,
                farmacias_count: atualizada.farmacias_count ?? m.farmacias_count,
              }
            : m
        )
      );
      setUploadModal(null);
    } catch (err: any) {
      setError(err.message || 'Erro ao enviar logo');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveLogo = async (marca: Marca) => {
    if (!token) return;
    try {
      setError('');
      const atualizada = await adminApi.atualizarMarca(token, marca.id, {
        nome: marca.nome,
        ativo: marca.ativo,
        logo_url: null,
      });
      setMarcas(
        marcas.map((m) =>
          m.id === marca.id
            ? {
                ...atualizada,
                produtos_count: atualizada.produtos_count ?? m.produtos_count,
                farmacias_count: atualizada.farmacias_count ?? m.farmacias_count,
              }
            : m
        )
      );
    } catch (err: any) {
      setError(err.message || 'Erro ao remover logo');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !novaNome.trim()) return;
    try {
      setSaving(true);
      setError('');
      const criada = await adminApi.criarMarca(token, { nome: novaNome.trim() });
      setMarcas([...marcas, criada].sort((a, b) => a.nome.localeCompare(b.nome)));
      setCreateModal(false);
      setNovaNome('');
    } catch (err: any) {
      setError(err.message || 'Erro ao criar marca');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (marca: Marca) => {
    if (!token) return;
    if (!window.confirm(`Excluir a marca "${marca.nome}"?`)) return;
    try {
      setError('');
      await adminApi.excluirMarca(token, marca.id);
      setMarcas(marcas.filter((m) => m.id !== marca.id));
    } catch (err: any) {
      setError(err.message || 'Erro ao excluir marca');
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold tracking-widest text-teal-700 uppercase mb-1">
            GESTÃO DE MARCAS
          </p>
          <h1 className="text-2xl font-bold text-gray-900">Gerenciamento de Logos</h1>
        </div>
        <button
          onClick={() => setCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-[#0B2D39] hover:bg-[#154A5C] text-white rounded-lg text-sm font-medium transition-colors"
        >
          <Plus size={16} />
          Nova marca
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded-lg">
          {error}
        </div>
      )}

      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
        <ImageIcon size={20} className="text-amber-600 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-amber-800">Formatos aceitos</p>
          <p className="text-sm text-amber-700">PNG, JPG, WebP ou GIF. Tamanho máximo: 5 MB.</p>
        </div>
      </div>

      {loading ? (
        <MarcasSkeleton />
      ) : marcas.length === 0 ? (
        <div className="p-8 text-center text-gray-500 text-sm">
          Nenhuma marca cadastrada. Clique em "Nova marca" para começar.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {marcas.map((marca) => (
            <div key={marca.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900">{marca.nome}</h3>
                <div className="flex items-center gap-1">
                  {marca.logo_url && (
                    <button
                      onClick={() => handleRemoveLogo(marca)}
                      className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Remover logo"
                    >
                      <X size={16} />
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(marca)}
                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Excluir marca"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              {marca.logo_url ? (
                <div className="aspect-square bg-gray-50 rounded-lg flex items-center justify-center overflow-hidden border border-gray-200">
                  <img src={marca.logo_url} alt={marca.nome} className="max-w-full max-h-full object-contain" />
                </div>
              ) : (
                <div className="aspect-square bg-gray-50 rounded-lg flex flex-col items-center justify-center border-2 border-dashed border-gray-300">
                  <ImageIcon size={32} className="text-gray-400 mb-2" />
                  <p className="text-sm text-gray-500">Sem logo</p>
                </div>
              )}

              <p className="mt-3 text-xs text-gray-500 text-center">
                {marca.farmacias_count ?? 0} farmácia(s) · {marca.produtos_count ?? 0} produto(s)
              </p>

              <button
                onClick={() => setUploadModal(marca)}
                className="w-full mt-3 flex items-center justify-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-medium transition-colors"
              >
                <Upload size={16} />
                {marca.logo_url ? 'Alterar logo' : 'Adicionar logo'}
              </button>
            </div>
          ))}
        </div>
      )}

      {uploadModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900">Upload de Logo — {uploadModal.nome}</h3>
              <button
                onClick={() => setUploadModal(null)}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
              <Upload size={40} className="text-gray-400 mx-auto mb-3" />
              <p className="text-sm text-gray-600 mb-1">Arraste o arquivo ou clique para selecionar</p>
              <p className="text-xs text-gray-400">PNG, JPG, WebP ou GIF (máx. 5 MB)</p>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file && uploadModal) handleUpload(uploadModal, file);
                }}
                className="hidden"
                id={`upload-${uploadModal.id}`}
              />
              <label
                htmlFor={`upload-${uploadModal.id}`}
                className={`inline-block mt-4 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-medium cursor-pointer transition-colors ${saving ? 'opacity-60 pointer-events-none' : ''}`}
              >
                {saving ? 'Enviando...' : 'Selecionar arquivo'}
              </label>
            </div>
          </div>
        </div>
      )}

      {createModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900">Nova marca</h3>
              <button
                onClick={() => setCreateModal(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label htmlFor="nova-marca" className="block text-sm font-medium text-gray-700 mb-1">
                  Nome da marca
                </label>
                <input
                  id="nova-marca"
                  type="text"
                  value={novaNome}
                  onChange={(e) => setNovaNome(e.target.value)}
                  required
                  maxLength={255}
                  autoFocus
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  placeholder="Ex.: Pfizer"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateModal(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving || !novaNome.trim()}
                  className="px-4 py-2 bg-[#0B2D39] hover:bg-[#154A5C] text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-60"
                >
                  {saving ? 'Criando...' : 'Criar marca'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
