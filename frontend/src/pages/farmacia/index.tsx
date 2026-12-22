import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  ShoppingBag,
  FileText,
  Box,
  Tag,
  LogOut,
  Bell,
  Globe,
  DollarSign,
  Clock,
  Package,
  Search,
  Menu,
  X,
  TrendingUp,
  Store,
  type LucideIcon,
} from 'lucide-react';
import {
  getEncomendas,
  updateEncomendaStatus,
  getProdutosFarmacia,
  SessaoInvalidaError,
  type Encomenda,
  type ProdutoFarmacia,
} from '../../services/farmaciaApi';
import { Skeleton } from '../../components/Skeleton';
import { limparSessao, obterSessaoValida } from '../../utils/session';
import { disconnectSocket } from '../../services/socket';
import { useSocketMonitor } from '../../hooks/useSocketMonitor';
import { SocketStatusBadge, SocketToast } from '../../components/SocketStatusToast';
import FaturamentoTab from './FaturamentoTab';
import PerfilTab from './PerfilTab';
import ProdutosTab from './ProdutosTab';

type TabKey = 'dashboard' | 'pedidos' | 'receitas' | 'produtos' | 'descontos' | 'faturamento' | 'perfil';

interface FarmaciaUsuario {
  id?: number;
  nome?: string;
  email?: string;
  tipo?: string;
}

const NAV_ITEMS: { key: TabKey; label: string; icon: LucideIcon }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { key: 'pedidos', label: 'Pedidos', icon: ShoppingBag },
  { key: 'receitas', label: 'Receitas', icon: FileText },
  { key: 'produtos', label: 'Produtos', icon: Box },
  { key: 'descontos', label: 'Descontos', icon: Tag },
  { key: 'faturamento', label: 'Faturamento', icon: TrendingUp },
  { key: 'perfil', label: 'Perfil', icon: Store },
];

export default function FarmaciaPage() {
  const navigate = useNavigate();
  const [encomendas, setEncomendas] = useState<Encomenda[]>([]);
  const [produtos, setProdutos] = useState<ProdutoFarmacia[]>([]);
  const [produtosLoading, setProdutosLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [filtro, setFiltro] = useState<'todas' | 'pendentes' | 'preparacao' | 'prontas'>('todas');
  const [busca, setBusca] = useState('');
  const [atualizando, setAtualizando] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sessaoInicial = useMemo(
    () => obterSessaoValida<FarmaciaUsuario>('farmacia', ['farmacia']),
    []
  );
  const [token] = useState<string | null>(() => sessaoInicial?.token ?? null);
  const usuario = sessaoInicial?.usuario ?? {};

  const nomeFarmacia = usuario?.nome || 'Farmácia Cuida+';
  const inicialFarmacia = nomeFarmacia.trim().charAt(0).toUpperCase() || 'F';

  const handleLogout = useCallback(() => {
    limparSessao('farmacia');
    disconnectSocket();
    navigate('/farmacia/login', { replace: true });
  }, [navigate]);

  const loadEncomendas = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getEncomendas();
      setEncomendas(data);
    } catch (error) {
      if (error instanceof SessaoInvalidaError) {
        handleLogout();
        return;
      }
      console.error('Erro ao carregar encomendas:', error);
    } finally {
      setLoading(false);
    }
  }, [handleLogout]);

  const loadProdutos = useCallback(async () => {
    try {
      setProdutosLoading(true);
      const data = await getProdutosFarmacia();
      setProdutos(data);
    } catch (error) {
      if (error instanceof SessaoInvalidaError) {
        handleLogout();
        return;
      }
      console.error('Erro ao carregar produtos:', error);
    } finally {
      setProdutosLoading(false);
    }
  }, [handleLogout]);

  // Validador contínuo de sessão (sessionStorage + expiração JWT)
  useEffect(() => {
    const verificarSessao = () => {
      const sessao = obterSessaoValida<FarmaciaUsuario>('farmacia', ['farmacia']);
      if (!sessao || sessao.token !== token) {
        handleLogout();
        return false;
      }
      return true;
    };

    if (!verificarSessao()) return;

    loadEncomendas();
    loadProdutos();

    const intervalId = setInterval(verificarSessao, 15000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') verificarSessao();
    };

    window.addEventListener('focus', verificarSessao);
    window.addEventListener('storage', verificarSessao);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', verificarSessao);
      window.removeEventListener('storage', verificarSessao);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [token, handleLogout, loadEncomendas, loadProdutos]);

  const {
    status: socketStatus,
    mensagem: socketMensagem,
    toastVisivel,
    fecharToast,
  } = useSocketMonitor(token, {
    onAuthError: handleLogout,
    onOrderEvent: loadEncomendas,
  });

  const handleStatusChange = async (id: number, novoStatus: Encomenda['status']) => {
    try {
      setAtualizando(id);
      await updateEncomendaStatus(id, novoStatus);
      await loadEncomendas();
    } catch (error) {
      if (error instanceof SessaoInvalidaError) {
        handleLogout();
        return;
      }
      console.error('Erro ao atualizar status:', error);
    } finally {
      setAtualizando(null);
    }
  };

  const hojeKey = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const encomendasHoje = useMemo(
    () => encomendas.filter((e) => e.criado_em?.slice(0, 10) === hojeKey),
    [encomendas, hojeKey]
  );

  const pedidosHoje = encomendasHoje.length;
  const receitaHoje = useMemo(
    () =>
      encomendasHoje
        .filter((e) => e.status !== 'cancelada')
        .reduce((acc, e) => acc + Number(e.total || 0), 0),
    [encomendasHoje]
  );
  const pendentes = useMemo(
    () => encomendas.filter((e) => e.status === 'pendente').length,
    [encomendas]
  );

  const filtered = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return encomendas.filter((e) => {
      const matchFiltro =
        filtro === 'pendentes'
          ? e.status === 'pendente'
          : filtro === 'preparacao'
          ? e.status === 'em_preparacao'
          : filtro === 'prontas'
          ? e.status === 'pronta'
          : true;

      if (!matchFiltro) return false;
      if (!q) return true;
      return (
        String(e.id).includes(q) ||
        (e.cliente || '').toLowerCase().includes(q)
      );
    });
  }, [encomendas, filtro, busca]);

  const recentes = useMemo(() => encomendas.slice(0, 5), [encomendas]);

  const formatKz = (valor: number) => {
    const num = Number(valor || 0);
    return `${num.toLocaleString('pt-PT', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} Kz`;
  };

  const formatHora = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '--:--';
    return d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
  };

  const dataAtualFormatada = useMemo(() => {
    const formatted = new Date().toLocaleDateString('pt-PT', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  }, []);

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'pendente':
        return 'bg-amber-100 text-amber-700';
      case 'confirmada':
        return 'bg-blue-100 text-blue-700';
      case 'em_preparacao':
        return 'bg-purple-100 text-purple-700';
      case 'pronta':
        return 'bg-emerald-100 text-emerald-700';
      case 'em_entrega':
        return 'bg-cyan-100 text-cyan-700';
      case 'entregue':
        return 'bg-lime-100 text-lime-700';
      case 'cancelada':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'pendente':
        return 'Pendente';
      case 'confirmada':
        return 'Confirmada';
      case 'em_preparacao':
        return 'Em preparação';
      case 'pronta':
        return 'Pronta';
      case 'em_entrega':
        return 'Em entrega';
      case 'entregue':
        return 'Entregue';
      case 'cancelada':
        return 'Cancelada';
      default:
        return status;
    }
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white">
      <div className="px-5 py-5 flex items-center gap-3 border-b border-gray-100">
        <img
          src="/cuida-simbolo.jpg?v=1"
          alt="cuida+"
          className="h-10 w-10 rounded-xl object-cover shrink-0 shadow-sm"
        />
        <div className="min-w-0">
          <p className="text-base font-bold text-gray-900 leading-tight truncate">cuida+</p>
          <p className="text-[10px] font-bold tracking-widest text-emerald-600 uppercase">
            Portal Farmácia
          </p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              onClick={() => {
                setActiveTab(key);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              <Icon size={18} className="shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-gray-100 mt-auto space-y-3">
        <div className="flex items-center gap-3 px-1">
          <div className="w-9 h-9 rounded-full bg-emerald-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
            {inicialFarmacia}
          </div>
          <p className="text-sm font-medium text-gray-800 truncate">{nomeFarmacia}</p>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 text-sm font-medium transition-colors"
        >
          <LogOut size={16} className="shrink-0" />
          <span>Sair do Portal</span>
        </button>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F9FA] flex">
        <aside className="hidden md:flex fixed inset-y-0 left-0 w-64 bg-white border-r border-gray-100 flex-col z-20">
          {SidebarContent}
        </aside>
        <div className="flex-1 md:ml-64 flex flex-col min-h-screen">
          <header className="bg-white border-b border-gray-100 px-4 md:px-8 py-3.5 flex items-center justify-end gap-4">
            <Skeleton className="h-5 w-48" />
          </header>
          <main className="p-4 md:p-8 max-w-6xl w-full mx-auto space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <Skeleton className="h-8 w-40" />
                <Skeleton className="h-4 w-56" />
              </div>
              <Skeleton className="h-8 w-44 rounded-full" />
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-white p-5 rounded-2xl border border-gray-100 space-y-4">
                  <Skeleton className="h-10 w-10 rounded-xl" />
                  <Skeleton className="h-7 w-20" />
                  <Skeleton className="h-3 w-24" />
                </div>
              ))}
            </div>
            <div className="bg-white p-6 rounded-2xl border border-gray-100 space-y-4">
              <Skeleton className="h-6 w-48" />
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-xl" />
              ))}
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F9FA] flex">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-64 bg-white border-r border-gray-100 flex-col z-20">
        {SidebarContent}
      </aside>

      {/* Drawer Mobile */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] h-full bg-white shadow-xl z-50">
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-3 p-1.5 rounded-lg text-gray-500 hover:bg-gray-100"
              aria-label="Fechar menu"
            >
              <X size={18} />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Conteúdo Principal */}
      <div className="flex-1 md:ml-64 flex flex-col min-h-screen">
        {/* Topbar */}
        <header className="bg-white border-b border-gray-100 sticky top-0 z-10 px-4 md:px-8 py-3.5">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 md:hidden">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="p-2 rounded-lg text-gray-600 hover:bg-gray-100"
                aria-label="Abrir menu"
              >
                <Menu size={20} />
              </button>
              <img src="/cuida-logo.png?v=1" alt="cuida+" className="h-6 w-auto object-contain" />
            </div>

            <div className="hidden md:block" />

            <div className="flex items-center gap-3 text-xs text-gray-600">
              <div className="hidden sm:block">
                <SocketStatusBadge status={socketStatus} mensagem={socketMensagem} />
              </div>
              <button
                onClick={() => setActiveTab('pedidos')}
                className="relative p-2 rounded-full hover:bg-gray-100 text-gray-500 transition-colors"
                title="Pedidos pendentes"
              >
                <Bell size={17} />
                {pendentes > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500" />
                )}
              </button>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 font-semibold">
                <Globe size={13} />
                PT
              </span>
              <span className="hidden sm:inline text-gray-500">{dataAtualFormatada}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8 max-w-6xl w-full mx-auto space-y-6">
          {activeTab === 'dashboard' && (
            <>
              {/* Cabeçalho Dashboard */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
                  <p className="text-sm text-gray-500 italic mt-0.5">
                    Bem-vindo à gestão da sua farmácia.
                  </p>
                </div>
                <span className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-[11px] font-bold uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Sistema Operacional
                </span>
              </div>

              {/* 4 KPIs Principais (sem cards de retalho) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                    <ShoppingBag size={19} />
                  </div>
                  <p className="text-2xl font-bold text-gray-900">{pedidosHoje}</p>
                  <p className="text-[11px] font-semibold tracking-wider text-gray-400 uppercase mt-1">
                    Pedidos Hoje
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                    <DollarSign size={19} />
                  </div>
                  <p className="text-2xl font-bold text-gray-900 truncate">{formatKz(receitaHoje)}</p>
                  <p className="text-[11px] font-semibold tracking-wider text-gray-400 uppercase mt-1">
                    Receita Hoje
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                    <Clock size={19} />
                  </div>
                  <p className="text-2xl font-bold text-gray-900">{pendentes}</p>
                  <p className="text-[11px] font-semibold tracking-wider text-gray-400 uppercase mt-1">
                    Pendentes
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                    <Package size={19} />
                  </div>
                  <p className="text-2xl font-bold text-gray-900">{produtos.length}</p>
                  <p className="text-[11px] font-semibold tracking-wider text-gray-400 uppercase mt-1">
                    Produtos
                  </p>
                </div>
              </div>

              {/* Pedidos Recentes */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
                <div className="px-6 py-5 flex items-center justify-between border-b border-gray-100">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-gray-900 text-white flex items-center justify-center">
                      <ShoppingBag size={17} />
                    </div>
                    <h2 className="text-base font-bold text-gray-900">Pedidos Recentes</h2>
                  </div>
                  <button
                    onClick={() => setActiveTab('pedidos')}
                    className="px-3.5 py-2 rounded-xl border border-gray-200 hover:border-emerald-300 hover:text-emerald-700 text-[11px] font-bold uppercase tracking-wider text-gray-700 transition-colors"
                  >
                    Ver Fluxo Completo
                  </button>
                </div>

                {recentes.length === 0 ? (
                  <div className="p-10 text-center text-sm text-gray-500">
                    Nenhum pedido registado até o momento.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-gray-100 text-[10px] font-bold tracking-wider text-gray-400 uppercase">
                          <th className="py-3.5 px-6">Identificador</th>
                          <th className="py-3.5 px-6">Cliente</th>
                          <th className="py-3.5 px-6">Valor Total</th>
                          <th className="py-3.5 px-6">Estado</th>
                          <th className="py-3.5 px-6 text-right">Horário</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50 text-sm">
                        {recentes.map((e) => (
                          <tr key={e.id} className="hover:bg-gray-50/70 transition-colors">
                            <td className="py-4 px-6 font-bold text-emerald-600">#{e.id}</td>
                            <td className="py-4 px-6 font-medium text-gray-800">
                              {e.cliente || 'Cliente'}
                            </td>
                            <td className="py-4 px-6 font-bold text-gray-900">
                              {formatKz(e.total)}
                            </td>
                            <td className="py-4 px-6">
                              <span
                                className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${getStatusBadgeClass(
                                  e.status
                                )}`}
                              >
                                {getStatusLabel(e.status)}
                              </span>
                            </td>
                            <td className="py-4 px-6 text-right text-gray-500">
                              {formatHora(e.criado_em)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'pedidos' && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-2xl font-bold text-gray-900">Pedidos</h1>
                    <SocketStatusBadge status={socketStatus} mensagem={socketMensagem} />
                  </div>
                  <p className="text-sm text-gray-500 mt-0.5">
                    Acompanhe e atualize o estado das encomendas da farmácia.
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    type="text"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar por #id ou cliente..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['todas', 'pendentes', 'preparacao', 'prontas'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFiltro(f)}
                    className={`px-3.5 py-1.5 rounded-xl text-sm font-medium transition-colors ${
                      filtro === f
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white border border-gray-200 text-gray-600 hover:border-emerald-200'
                    }`}
                  >
                    {f === 'todas'
                      ? 'Todas'
                      : f === 'pendentes'
                      ? 'Pendentes'
                      : f === 'preparacao'
                      ? 'Em preparação'
                      : 'Prontas'}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {filtered.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center text-sm text-gray-500">
                    Nenhuma encomenda encontrada.
                  </div>
                ) : (
                  filtered.map((e) => (
                    <div
                      key={e.id}
                      className="bg-white rounded-2xl border border-gray-100 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5">
                          <span className="text-sm font-bold text-emerald-600">#{e.id}</span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${getStatusBadgeClass(
                              e.status
                            )}`}
                          >
                            {getStatusLabel(e.status)}
                          </span>
                          <span className="text-xs text-gray-400">
                            {new Date(e.criado_em).toLocaleDateString('pt-PT')} · {formatHora(e.criado_em)}
                          </span>
                        </div>
                        <p className="font-semibold text-gray-900">{e.cliente || 'Cliente'}</p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4">
                        <p className="font-bold text-gray-900 text-base">{formatKz(e.total)}</p>
                        <div className="flex items-center gap-2">
                          {e.status === 'pendente' && (
                            <button
                              onClick={() => handleStatusChange(e.id, 'em_preparacao')}
                              disabled={atualizando === e.id}
                              className="px-3.5 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded-xl disabled:opacity-50 transition-colors"
                            >
                              {atualizando === e.id ? '...' : 'Iniciar preparação'}
                            </button>
                          )}
                          {e.status === 'em_preparacao' && (
                            <button
                              onClick={() => handleStatusChange(e.id, 'pronta')}
                              disabled={atualizando === e.id}
                              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl disabled:opacity-50 transition-colors"
                            >
                              {atualizando === e.id ? '...' : 'Marcar como pronta'}
                            </button>
                          )}
                          {e.status === 'pronta' && (
                            <button
                              onClick={() => handleStatusChange(e.id, 'em_entrega')}
                              disabled={atualizando === e.id}
                              className="px-3.5 py-2 bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold rounded-xl disabled:opacity-50 transition-colors"
                            >
                              {atualizando === e.id ? '...' : 'Enviar para entrega'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {activeTab === 'receitas' && (
            <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                <FileText size={22} />
              </div>
              <h2 className="text-lg font-bold text-gray-900">Receitas Médicas</h2>
              <p className="text-sm text-gray-500 max-w-md mx-auto">
                As receitas enviadas pelos clientes aparecerão aqui para validação da farmácia.
              </p>
            </div>
          )}

          {activeTab === 'produtos' && (
            <ProdutosTab
              produtos={produtos}
              loading={produtosLoading}
              onReload={loadProdutos}
              onAuthError={handleLogout}
              formatKz={formatKz}
            />
          )}

          {activeTab === 'descontos' && (
            <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                <Tag size={22} />
              </div>
              <h2 className="text-lg font-bold text-gray-900">Descontos e Campanhas</h2>
              <p className="text-sm text-gray-500 max-w-md mx-auto">
                Nenhuma campanha de desconto ativa no momento.
              </p>
            </div>
          )}

          {activeTab === 'faturamento' && (
            <FaturamentoTab
              encomendas={encomendas}
              formatKz={formatKz}
              getStatusBadgeClass={getStatusBadgeClass}
              getStatusLabel={getStatusLabel}
            />
          )}

          {activeTab === 'perfil' && (
            <PerfilTab nomeFarmacia={nomeFarmacia} emailFarmacia={usuario?.email} />
          )}
        </main>
      </div>

      <SocketToast
        status={socketStatus}
        mensagem={socketMensagem}
        visivel={toastVisivel}
        onClose={fecharToast}
      />
    </div>
  );
}
