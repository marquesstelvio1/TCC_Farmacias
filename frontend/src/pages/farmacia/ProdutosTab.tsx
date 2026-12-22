import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  LayoutGrid,
  List,
  Filter,
  Plus,
  Download,
  FileSpreadsheet,
  FileText,
  Box,
  Package,
  Pencil,
  Trash2,
  X,
  Search,
  Upload,
  Loader2,
  AlertCircle,
  Check,
  Minus,
  RefreshCw,
} from 'lucide-react';
import {
  createProdutoFarmacia,
  updateProdutoFarmacia,
  updateProdutoStock,
  deleteProdutoFarmacia,
  importarProdutosFarmacia,
  exportarCatalogoPdfAyla,
  uploadImagemProduto,
  getMarcasFarmacia,
  SessaoInvalidaError,
  type ProdutoFarmacia,
  type ProdutoPayload,
  type MarcaSugestao,
} from '../../services/farmaciaApi';
import { Skeleton } from '../../components/Skeleton';

interface ProdutosTabProps {
  produtos: ProdutoFarmacia[];
  loading: boolean;
  onReload: () => Promise<void>;
  onAuthError: () => void;
  formatKz: (valor: number) => string;
}

const CATEGORIAS = [
  'Medicamentos',
  'Beleza',
  'Higiene',
  'Suplementos',
  'Infantil',
  'Ortopedia',
] as const;

const UNIDADES = ['un', 'cx', 'fr', 'tb', 'ml', 'g'] as const;

const CATEGORY_BADGE_STYLES: Record<string, string> = {
  Medicamentos: 'bg-sky-50 text-sky-700 border-sky-200/60',
  Beleza: 'bg-rose-50 text-rose-700 border-rose-200/60',
  Higiene: 'bg-teal-50 text-teal-700 border-teal-200/60',
  Suplementos: 'bg-amber-50 text-amber-700 border-amber-200/60',
  Infantil: 'bg-purple-50 text-purple-700 border-purple-200/60',
  Ortopedia: 'bg-indigo-50 text-indigo-700 border-indigo-200/60',
};

const EMPTY_FORM: ProdutoPayload = {
  nome: '',
  descricao: '',
  preco: 0,
  quantidade: 0,
  sku: '',
  marca: '',
  categoria: 'Medicamentos',
  unidade: 'un',
  imagem_url: '',
};

function getStockBadge(quantidade: number, unidade: string) {
  if (quantidade <= 0) {
    return {
      label: 'Sem stock',
      classes: 'bg-red-50 text-red-700 border-red-200/60',
      dot: 'bg-red-500',
    };
  }
  if (quantidade <= 10) {
    return {
      label: `Stock baixo ${quantidade} ${unidade}`,
      classes: 'bg-amber-50 text-amber-700 border-amber-200/60',
      dot: 'bg-amber-500',
    };
  }
  return {
    label: `Em stock ${quantidade} ${unidade}`,
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200/60',
    dot: 'bg-emerald-500',
  };
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export default function ProdutosTab({
  produtos,
  loading,
  onReload,
  onAuthError,
  formatKz,
}: ProdutosTabProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showFilters, setShowFilters] = useState(false);
  const [busca, setBusca] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState<string>('todas');
  const [stockFiltro, setStockFiltro] = useState<'todos' | 'em_stock' | 'baixo' | 'sem_stock'>('todos');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<ProdutoPayload>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  const [stockModalProduto, setStockModalProduto] = useState<ProdutoFarmacia | null>(null);
  const [stockValor, setStockValor] = useState<number>(0);
  const [savingStock, setSavingStock] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ProdutoFarmacia | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [importing, setImporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [feedback, setFeedback] = useState<{ tipo: 'ok' | 'erro'; msg: string } | null>(null);
  const [marcas, setMarcas] = useState<MarcaSugestao[]>([]);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  const loadMarcas = useCallback(async () => {
    try {
      const lista = await getMarcasFarmacia();
      setMarcas(lista);
    } catch (error) {
      if (error instanceof SessaoInvalidaError) {
        onAuthError();
      }
    }
  }, [onAuthError]);

  useEffect(() => {
    loadMarcas();
  }, [loadMarcas]);

  const marcaCorrespondente = useMemo(() => {
    const limpa = (form.marca || '').trim().toLowerCase();
    if (!limpa) return null;
    return marcas.find((m) => m.nome.trim().toLowerCase() === limpa) || null;
  }, [form.marca, marcas]);

  const gerarSkuPreview = () => {
    const hex = Math.random().toString(16).slice(2, 8).toUpperCase();
    setForm((prev) => ({ ...prev, sku: `CM-${hex}` }));
  };

  const notify = (tipo: 'ok' | 'erro', msg: string) => {
    setFeedback({ tipo, msg });
    setTimeout(() => setFeedback(null), 4500);
  };

  const filtered = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return produtos.filter((p) => {
      if (q) {
        const match =
          p.nome.toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q) ||
          (p.marca || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      if (categoriaFiltro !== 'todas' && (p.categoria || '') !== categoriaFiltro) {
        return false;
      }
      if (stockFiltro === 'em_stock' && p.quantidade <= 10) return false;
      if (stockFiltro === 'baixo' && (p.quantidade <= 0 || p.quantidade > 10)) return false;
      if (stockFiltro === 'sem_stock' && p.quantidade > 0) return false;
      return true;
    });
  }, [produtos, busca, categoriaFiltro, stockFiltro]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setModalOpen(true);
  };

  const openEditModal = (p: ProdutoFarmacia) => {
    setEditingId(p.id);
    setForm({
      nome: p.nome,
      descricao: p.descricao ?? '',
      preco: p.preco,
      quantidade: p.quantidade,
      sku: p.sku ?? '',
      marca: p.marca ?? '',
      categoria: p.categoria || 'Medicamentos',
      unidade: p.unidade || 'un',
      imagem_url: p.imagem_url ?? '',
    });
    setModalOpen(true);
  };

  const handleSaveProduto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nome.trim()) {
      notify('erro', 'Informe o nome do produto.');
      return;
    }

    const payload: ProdutoPayload = {
      nome: form.nome.trim(),
      descricao: form.descricao?.trim() || null,
      preco: Number(form.preco) || 0,
      quantidade: Math.max(0, Math.floor(Number(form.quantidade) || 0)),
      sku: form.sku?.trim() || null,
      marca: form.marca?.trim() || null,
      categoria: form.categoria?.trim() || null,
      unidade: form.unidade?.trim() || 'un',
      imagem_url: form.imagem_url?.trim() || null,
    };

    try {
      setSaving(true);
      if (editingId) {
        await updateProdutoFarmacia(editingId, payload);
        notify('ok', 'Produto atualizado com sucesso.');
      } else {
        await createProdutoFarmacia(payload);
        notify('ok', 'Produto adicionado ao catálogo.');
      }
      setModalOpen(false);
      await Promise.all([onReload(), loadMarcas()]);
    } catch (error: any) {
      if (error instanceof SessaoInvalidaError) {
        onAuthError();
        return;
      }
      notify('erro', error?.message || 'Erro ao guardar produto.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadImagem = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingImg(true);
      const url = await uploadImagemProduto(file);
      setForm((prev) => ({ ...prev, imagem_url: url }));
    } catch (error: any) {
      if (error instanceof SessaoInvalidaError) {
        onAuthError();
        return;
      }
      notify('erro', error?.message || 'Erro ao enviar imagem.');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleSaveStock = async () => {
    if (!stockModalProduto) return;
    try {
      setSavingStock(true);
      await updateProdutoStock(stockModalProduto.id, Math.max(0, Math.floor(stockValor)));
      setStockModalProduto(null);
      notify('ok', 'Stock atualizado.');
      await onReload();
    } catch (error: any) {
      if (error instanceof SessaoInvalidaError) {
        onAuthError();
        return;
      }
      notify('erro', error?.message || 'Erro ao atualizar stock.');
    } finally {
      setSavingStock(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await deleteProdutoFarmacia(deleteTarget.id);
      setDeleteTarget(null);
      notify('ok', 'Produto removido do catálogo.');
      await onReload();
    } catch (error: any) {
      if (error instanceof SessaoInvalidaError) {
        onAuthError();
        return;
      }
      notify('erro', error?.message || 'Erro ao excluir produto.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadTemplate = () => {
    const header = 'nome;sku;marca;categoria;unidade;preco;quantidade;descricao;imagem';
    const exemplo =
      'Shampoo Mustela;11;Mustela;Beleza;un;23900;92;Shampoo suave para bebé;https://exemplo.com/shampoo.jpg';
    const categoriasInfo = `# Categorias válidas: ${CATEGORIAS.join(', ')}`;
    const instrucoes =
      '# Instruções: Preencha uma linha por produto. Unidades: un, cx, fr, tb, ml, g. Guarde em CSV (UTF-8) antes de importar.';
    const csv = ['\uFEFF' + instrucoes, categoriasInfo, header, exemplo].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template-produtos-cuidamais.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      setImporting(true);
      const text = await file.text();
      const lines = text
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && !l.startsWith('#'));

      if (lines.length < 2) {
        notify('erro', 'O ficheiro não contém linhas de produtos para importar.');
        return;
      }

      const delimiter = lines[0].includes(';') ? ';' : ',';
      const headers = parseCsvLine(lines[0], delimiter).map((h) => h.toLowerCase());
      const idx = (name: string, alt?: string) => {
        const i = headers.indexOf(name);
        return i >= 0 ? i : alt ? headers.indexOf(alt) : -1;
      };

      const iNome = idx('nome');
      if (iNome < 0) {
        notify('erro', 'Coluna obrigatória "nome" não encontrada no cabeçalho.');
        return;
      }

      const iSku = idx('sku');
      const iMarca = idx('marca');
      const iCategoria = idx('categoria');
      const iUnidade = idx('unidade');
      const iPreco = idx('preco', 'preço');
      const iQtd = idx('quantidade', 'stock');
      const iDesc = idx('descricao', 'descrição');
      const iImg = idx('imagem', 'imagem_url');

      const lote: ProdutoPayload[] = [];
      for (let r = 1; r < lines.length; r++) {
        const cols = parseCsvLine(lines[r], delimiter);
        const nome = (cols[iNome] || '').trim();
        if (!nome) continue;

        const precoRaw = iPreco >= 0 ? cols[iPreco].replace(/\s/g, '').replace(',', '.') : '0';
        const qtdRaw = iQtd >= 0 ? cols[iQtd].replace(/\s/g, '') : '0';

        lote.push({
          nome,
          sku: iSku >= 0 && cols[iSku] ? cols[iSku] : null,
          marca: iMarca >= 0 && cols[iMarca] ? cols[iMarca] : null,
          categoria: iCategoria >= 0 && cols[iCategoria] ? cols[iCategoria] : null,
          unidade: iUnidade >= 0 && cols[iUnidade] ? cols[iUnidade] : 'un',
          preco: Math.max(0, Number.parseFloat(precoRaw) || 0),
          quantidade: Math.max(0, Number.parseInt(qtdRaw, 10) || 0),
          descricao: iDesc >= 0 && cols[iDesc] ? cols[iDesc] : null,
          imagem_url: iImg >= 0 && cols[iImg] ? cols[iImg] : null,
        });
      }

      if (lote.length === 0) {
        notify('erro', 'Nenhum produto válido encontrado no ficheiro.');
        return;
      }

      const res = await importarProdutosFarmacia(lote);
      notify('ok', `${res.inseridos} produto(s) importado(s) com sucesso.`);
      await Promise.all([onReload(), loadMarcas()]);
    } catch (error: any) {
      if (error instanceof SessaoInvalidaError) {
        onAuthError();
        return;
      }
      notify('erro', error?.message || 'Erro ao importar ficheiro.');
    } finally {
      setImporting(false);
    }
  };

  const handleExportPdf = async () => {
    try {
      setExportingPdf(true);
      await exportarCatalogoPdfAyla();
      notify('ok', 'PDF do catálogo (Ayla) exportado.');
    } catch (error: any) {
      if (error instanceof SessaoInvalidaError) {
        onAuthError();
        return;
      }
      notify('erro', error?.message || 'Erro ao exportar PDF.');
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Cabeçalho e barra de ações */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Produtos</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Gerencie os produtos da sua farmácia
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Alternar vista Grelha / Lista */}
          <div className="inline-flex items-center bg-white border border-gray-200 rounded-xl p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title="Vista em grelha"
              className={`p-2 rounded-lg transition-colors ${
                viewMode === 'grid'
                  ? 'bg-emerald-600 text-white'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title="Vista em lista"
              className={`p-2 rounded-lg transition-colors ${
                viewMode === 'list'
                  ? 'bg-emerald-600 text-white'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              <List size={16} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors ${
              showFilters
                ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Filter size={16} />
            Filtros
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-xs transition-colors"
          >
            <Plus size={16} />
            Adicionar Produto
          </button>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-emerald-600/40 text-emerald-700 hover:bg-emerald-50 text-sm font-medium transition-colors"
          >
            <Download size={16} />
            Template
          </button>

          <button
            type="button"
            disabled={importing}
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-emerald-600/40 text-emerald-700 hover:bg-emerald-50 text-sm font-medium transition-colors disabled:opacity-60"
          >
            {importing ? <Loader2 size={16} className="animate-spin" /> : <FileSpreadsheet size={16} />}
            Importar Excel
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            disabled={exportingPdf}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-medium transition-colors disabled:opacity-60"
          >
            {exportingPdf ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
            Exportar PDF (Ayla)
          </button>
        </div>
      </div>

      {/* Feedback toast inline */}
      {feedback && (
        <div
          className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-medium ${
            feedback.tipo === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.tipo === 'ok' ? <Check size={16} /> : <AlertCircle size={16} />}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Barra de filtros expansível */}
      {showFilters && (
        <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-2xs grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Pesquisar por nome, SKU ou marca..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            />
          </div>

          <select
            value={categoriaFiltro}
            onChange={(e) => setCategoriaFiltro(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          >
            <option value="todas">Todas as categorias</option>
            {CATEGORIAS.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={stockFiltro}
            onChange={(e) => setStockFiltro(e.target.value as any)}
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          >
            <option value="todos">Todos os estados de stock</option>
            <option value="em_stock">Em stock (&gt; 10)</option>
            <option value="baixo">Stock baixo (1 - 10)</option>
            <option value="sem_stock">Sem stock (0)</option>
          </select>
        </div>
      )}

      {/* Contagem */}
      <p className="text-sm text-gray-500">
        <span className="font-semibold text-gray-900">{filtered.length}</span> de{' '}
        <span className="font-semibold text-gray-900">{produtos.length}</span> produtos
      </p>

      {/* Banner informativo de importação */}
      <div className="bg-emerald-50/70 border border-emerald-200/70 rounded-xl px-4 py-3 text-xs sm:text-sm text-emerald-900/80">
        Na coluna <span className="font-semibold">imagem</span> do template pode usar um link{' '}
        <span className="font-semibold">https://</span> ou enviar a foto ao editar o produto. O template
        inclui as <span className="font-semibold">6 categorias</span> válidas e instruções de preenchimento.
      </div>

      {/* Conteúdo */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3">
              <Skeleton className="h-40 w-full rounded-xl" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-8 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
            <Box size={22} />
          </div>
          <h2 className="text-lg font-bold text-gray-900">Catálogo de Produtos</h2>
          <p className="text-sm text-gray-500 max-w-md mx-auto">
            {produtos.length === 0
              ? 'Nenhum produto cadastrado nesta farmácia ainda. Clique em "Adicionar Produto" para começar.'
              : 'Nenhum produto corresponde aos filtros selecionados.'}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((p) => {
            const stock = getStockBadge(p.quantidade, p.unidade || 'un');
            const catClass =
              (p.categoria && CATEGORY_BADGE_STYLES[p.categoria]) ||
              'bg-gray-100 text-gray-700 border-gray-200';

            return (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-gray-100 shadow-xs hover:shadow-md transition-shadow overflow-hidden flex flex-col"
              >
                <div className="h-44 bg-gray-50/80 flex items-center justify-center p-4 border-b border-gray-100">
                  {p.imagem_url ? (
                    <img
                      src={p.imagem_url}
                      alt={p.nome}
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <Package size={44} className="text-gray-300" />
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <h3 className="font-bold text-gray-900 text-base leading-snug line-clamp-2">
                      {p.nome}
                    </h3>
                    <p className="text-xs text-gray-400">SKU: {p.sku || '—'}</p>
                    <p className="text-xs text-gray-600 flex items-center gap-1.5">
                      <Box size={13} className="text-gray-400 shrink-0" />
                      <span>{p.marca || 'Sem marca'}</span>
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {p.categoria && (
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${catClass}`}
                        >
                          {p.categoria}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${stock.classes}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${stock.dot}`} />
                        {stock.label}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-gray-100 space-y-3">
                    <div>
                      <p className="text-[10px] font-semibold tracking-wider text-gray-400 uppercase">
                        Preço Unitário
                      </p>
                      <p className="text-base font-bold text-gray-900">
                        {formatKz(Number(p.preco || 0))}{' '}
                        <span className="text-xs font-normal text-gray-400">/ {p.unidade || 'un'}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setStockModalProduto(p);
                          setStockValor(p.quantidade);
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors"
                      >
                        <Box size={13} />
                        Stock
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors"
                      >
                        <Pencil size={13} />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(p)}
                        title="Excluir produto"
                        className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-100 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                <th className="py-3.5 px-4">Produto</th>
                <th className="py-3.5 px-4">SKU</th>
                <th className="py-3.5 px-4">Categoria</th>
                <th className="py-3.5 px-4">Stock</th>
                <th className="py-3.5 px-4">Preço</th>
                <th className="py-3.5 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {filtered.map((p) => {
                const stock = getStockBadge(p.quantidade, p.unidade || 'un');
                const catClass =
                  (p.categoria && CATEGORY_BADGE_STYLES[p.categoria]) ||
                  'bg-gray-100 text-gray-700 border-gray-200';
                return (
                  <tr key={p.id} className="hover:bg-gray-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center shrink-0 overflow-hidden">
                          {p.imagem_url ? (
                            <img src={p.imagem_url} alt={p.nome} className="w-full h-full object-contain" />
                          ) : (
                            <Package size={18} className="text-gray-300" />
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900">{p.nome}</p>
                          <p className="text-xs text-gray-400">{p.marca || 'Sem marca'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-500">{p.sku || '—'}</td>
                    <td className="py-3 px-4">
                      {p.categoria ? (
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${catClass}`}
                        >
                          {p.categoria}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${stock.classes}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${stock.dot}`} />
                        {stock.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-gray-900 whitespace-nowrap">
                      {formatKz(Number(p.preco || 0))}{' '}
                      <span className="text-xs font-normal text-gray-400">/ {p.unidade || 'un'}</span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setStockModalProduto(p);
                            setStockValor(p.quantidade);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold"
                        >
                          Stock
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Adicionar / Editar Produto */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">
                {editingId ? 'Editar Produto' : 'Adicionar Produto'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveProduto} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Nome do produto *
                </label>
                <input
                  type="text"
                  required
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                  placeholder="Ex: Shampoo Mustela"
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    SKU <span className="font-normal text-gray-400">(opcional)</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={form.sku || ''}
                      onChange={(e) => setForm({ ...form, sku: e.target.value })}
                      placeholder="Automático se vazio"
                      className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={gerarSkuPreview}
                      title="Gerar SKU automático"
                      className="p-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-600 shrink-0"
                    >
                      <RefreshCw size={15} />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Marca</label>
                  <input
                    type="text"
                    list="marcas-cadastradas"
                    value={form.marca || ''}
                    onChange={(e) => setForm({ ...form, marca: e.target.value })}
                    onBlur={() => {
                      if (marcaCorrespondente && form.marca !== marcaCorrespondente.nome) {
                        setForm((prev) => ({ ...prev, marca: marcaCorrespondente.nome }));
                      }
                    }}
                    placeholder="Selecionar ou digitar marca"
                    className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                  <datalist id="marcas-cadastradas">
                    {marcas.map((m) => (
                      <option key={m.id} value={m.nome} />
                    ))}
                  </datalist>
                  {(form.marca || '').trim() && (
                    <p
                      className={`text-[11px] mt-1 ${
                        marcaCorrespondente ? 'text-emerald-600' : 'text-gray-400'
                      }`}
                    >
                      {marcaCorrespondente
                        ? `Reutiliza marca cadastrada: "${marcaCorrespondente.nome}"`
                        : 'Nova marca — será registada e reutilizável'}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Categoria</label>
                  <select
                    value={form.categoria || 'Medicamentos'}
                    onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  >
                    {CATEGORIAS.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Unidade</label>
                  <select
                    value={form.unidade || 'un'}
                    onChange={(e) => setForm({ ...form, unidade: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  >
                    {UNIDADES.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Preço unitário (Kz) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.preco}
                    onChange={(e) => setForm({ ...form, preco: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Quantidade em stock *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.quantidade}
                    onChange={(e) => setForm({ ...form, quantidade: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Imagem (URL ou upload)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={form.imagem_url || ''}
                    onChange={(e) => setForm({ ...form, imagem_url: e.target.value })}
                    placeholder="https://... ou envie uma imagem"
                    className="flex-1 px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer shrink-0">
                    {uploadingImg ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Upload size={14} />
                    )}
                    Enviar
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadImagem}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Descrição</label>
                <textarea
                  rows={2}
                  value={form.descricao || ''}
                  onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                  placeholder="Detalhes ou posologia resumida..."
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {saving && <Loader2 size={15} className="animate-spin" />}
                  {editingId ? 'Guardar Alterações' : 'Criar Produto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ajuste Rápido de Stock */}
      {stockModalProduto && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">Ajustar Stock</h3>
              <button
                type="button"
                onClick={() => setStockModalProduto(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-sm text-gray-600">{stockModalProduto.nome}</p>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setStockValor((v) => Math.max(0, v - 1))}
                className="p-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700"
              >
                <Minus size={16} />
              </button>
              <input
                type="number"
                min="0"
                value={stockValor}
                onChange={(e) => setStockValor(Math.max(0, Number(e.target.value) || 0))}
                className="w-24 text-center py-2 text-lg font-bold border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => setStockValor((v) => v + 1)}
                className="p-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700"
              >
                <Plus size={16} />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStockModalProduto(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={savingStock}
                onClick={handleSaveStock}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {savingStock && <Loader2 size={14} className="animate-spin" />}
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Confirmar Exclusão */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xl w-full max-w-sm p-6 space-y-4">
            <h3 className="text-base font-bold text-gray-900">Excluir Produto</h3>
            <p className="text-sm text-gray-600">
              Tem certeza que deseja remover <span className="font-semibold">{deleteTarget.nome}</span>{' '}
              do catálogo?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteConfirm}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {deleting && <Loader2 size={14} className="animate-spin" />}
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
