import React, { useState, useEffect, useMemo } from 'react';
import { DollarSign, TrendingUp, Package, CheckCircle, AlertCircle, X, Search, Store } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  adminApi,
  MetricasFinanceiras,
  FaturamentoFarmaciasResponse,
} from '../../services/adminApi';
import { FinancasSkeleton, Skeleton } from '../../components/Skeleton';

type Tab = 'farmacias' | 'estafetas';

interface EstafetaFinanceiro {
  id: number;
  nome: string;
  ganhosLiquidos: number;
  pagos: number;
  pendentes: number;
  confirmados: number;
  b2cPendente: number;
  b2cConfirmado: number;
  entregas: number;
}

const num = (v: string | number | null | undefined) => Number(v ?? 0);

function gerarOpcoesMeses(qtd = 6): { valor: string; label: string; extenso: string }[] {
  const opcoes: { valor: string; label: string; extenso: string }[] = [];
  const hoje = new Date();
  for (let i = 0; i < qtd; i++) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    const valor = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const extenso = d.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' });
    opcoes.push({
      valor,
      label: i === 0 ? 'Mês atual' : extenso.charAt(0).toUpperCase() + extenso.slice(1),
      extenso,
    });
  }
  return opcoes;
}

export default function FinancasAdminPage() {
  const { token } = useAuth();
  const opcoesMeses = useMemo(() => gerarOpcoesMeses(6), []);
  const [mesSelecionado, setMesSelecionado] = useState(opcoesMeses[0].valor);
  const [buscaFarmacia, setBuscaFarmacia] = useState('');
  const [faturamento, setFaturamento] = useState<FaturamentoFarmaciasResponse | null>(null);
  const [loadingFaturamento, setLoadingFaturamento] = useState(false);
  const [metricas, setMetricas] = useState<MetricasFinanceiras | null>(null);
  const [estafetas, setEstafetas] = useState<EstafetaFinanceiro[]>([]);
  const [parceirosAtivos, setParceirosAtivos] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [tab, setTab] = useState<Tab>('farmacias');
  const [liquidarModal, setLiquidarModal] = useState<EstafetaFinanceiro | null>(null);
  const [valorLiquidacao, setValorLiquidacao] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const loadData = async () => {
    if (!token) return;
    try {
      setLoading(true);
      setError('');
      const [m, resumo, farmacias, fat] = await Promise.all([
        adminApi.getMetricasFinanceiras(token),
        adminApi.getResumoEstafetas(token),
        adminApi.getFarmacias(token),
        adminApi.getFaturamentoFarmacias(token, mesSelecionado),
      ]);
      setMetricas(m);
      setFaturamento(fat);
      setEstafetas(resumo.map((r) => ({
        id: r.id,
        nome: r.nome,
        ganhosLiquidos: num(r.ganhos_liquidos),
        pagos: num(r.pagos),
        pendentes: num(r.pendentes),
        confirmados: num(r.confirmados),
        b2cPendente: 0,
        b2cConfirmado: 0,
        entregas: num(r.entregas),
      })));
      setParceirosAtivos(farmacias.filter((f) => f.ativa).length);
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar dados financeiros');
    } finally {
      setLoading(false);
    }
  };

  const handleLiquidar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !liquidarModal) return;
    const valor = Number(valorLiquidacao.replace(/\./g, '').replace(',', '.'));
    if (!valor || valor <= 0) {
      setError('Informe um valor válido');
      return;
    }
    try {
      setSaving(true);
      setError('');
      await adminApi.liquidarEstafeta(token, liquidarModal.id, valor);
      setFeedback(`Ganhos de ${liquidarModal.nome} liquidados com sucesso.`);
      setLiquidarModal(null);
      setValorLiquidacao('');
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Erro ao liquidar ganhos');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmar = async (estafeta: EstafetaFinanceiro) => {
    if (!token) return;
    try {
      setError('');
      const { confirmadas } = await adminApi.confirmarEstafeta(token, estafeta.id);
      setFeedback(
        confirmadas > 0
          ? `${confirmadas} ganho(s) confirmado(s) para ${estafeta.nome}.`
          : `${estafeta.nome} não tem ganhos pendentes.`
      );
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Erro ao confirmar ganhos');
    }
  };

  const receitas = num(metricas?.receitas);
  const comissaoTotal = num(metricas?.comissao_total);
  const totalPedidos = num(metricas?.total_pedidos);
  const pedidosEntregues = num(metricas?.pedidos_entregues);
  const taxaEntrega = totalPedidos > 0 ? Math.round((pedidosEntregues / totalPedidos) * 100) : 0;

  // Métricas estafetas
  const ganhosPeriodo = estafetas.reduce((acc, e) => acc + e.ganhosLiquidos, 0);
  const ganhosPagos = estafetas.reduce((acc, e) => acc + e.pagos, 0);
  const ganhosPendentes = estafetas.reduce((acc, e) => acc + e.pendentes, 0);
  const ganhosConfirmados = estafetas.reduce((acc, e) => acc + e.confirmados, 0);
  const recargasConfirmadas = 0;
  const recargasPendentes = 0;
  const recargasRejeitadas = 0;
  const saldoAtual = ganhosPeriodo - ganhosPagos;

  const handleChangeMes = async (novoMes: string) => {
    setMesSelecionado(novoMes);
    if (!token) return;
    try {
      setLoadingFaturamento(true);
      const fat = await adminApi.getFaturamentoFarmacias(token, novoMes);
      setFaturamento(fat);
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar faturamento do mês');
    } finally {
      setLoadingFaturamento(false);
    }
  };

  const farmaciasFiltradas = useMemo(() => {
    const lista = faturamento?.farmacias ?? [];
    const termo = buscaFarmacia.trim().toLowerCase();
    if (!termo) return lista;
    return lista.filter((f) => f.nome.toLowerCase().includes(termo));
  }, [faturamento, buscaFarmacia]);

  const mesExtenso =
    opcoesMeses.find((o) => o.valor === mesSelecionado)?.extenso || mesSelecionado;

  const formatKz = (valor: number) => {
    return new Intl.NumberFormat('pt-AO', {
      style: 'currency',
      currency: 'AOA',
      minimumFractionDigits: 2,
    }).format(valor);
  };

  if (loading) {
    return <FinancasSkeleton />;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold tracking-widest text-teal-700 uppercase mb-1">
            GESTÃO FINANCEIRA
          </p>
          <h1 className="text-2xl font-bold text-gray-900">Finanças</h1>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded-lg">
          {error}
        </div>
      )}
      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm p-3 rounded-lg flex items-center justify-between gap-3">
          <span>{feedback}</span>
          <button onClick={() => setFeedback('')} className="text-emerald-500 hover:text-emerald-700">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="flex items-center gap-2 border-b border-gray-200">
        {(['farmacias', 'estafetas'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-3 text-sm font-medium transition-colors border-b-2 ${
              tab === t
                ? 'border-teal-600 text-teal-700'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t === 'farmacias' ? 'Farmácias' : 'Estafetas'}
          </button>
        ))}
      </div>

      {tab === 'farmacias' && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 bg-purple-100 rounded-lg">
                  <DollarSign size={20} className="text-purple-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Ganhos</p>
                  <p className="text-sm text-gray-400">Lucro da Plataforma (10%)</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-purple-600">{formatKz(comissaoTotal)}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 bg-blue-100 rounded-lg">
                  <Package size={20} className="text-blue-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Total de Pedidos</p>
                  <p className="text-sm text-gray-400">Últimos 30 dias</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{totalPedidos}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 bg-emerald-100 rounded-lg">
                  <CheckCircle size={20} className="text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Pedidos Entregues</p>
                  <p className="text-sm text-gray-400">Taxa: {taxaEntrega}%</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{pedidosEntregues}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 bg-gray-100 rounded-lg">
                  <TrendingUp size={20} className="text-gray-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Bruto</p>
                  <p className="text-sm text-gray-400">Receita Total Bruta</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{formatKz(receitas)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 bg-red-100 rounded-lg">
                  <AlertCircle size={20} className="text-red-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Inadimplência</p>
                  <p className="text-sm text-gray-400">Receita Perdida Total</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-red-600">{formatKz(num(metricas?.receita_perdida))}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 bg-amber-100 rounded-lg">
                  <AlertCircle size={20} className="text-amber-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Pedidos Não Pagos</p>
                  <p className="text-sm text-gray-400">Receita pendente</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-amber-600">{num(metricas?.pedidos_nao_pagos)}</p>
              <p className="text-sm text-gray-500">{formatKz(num(metricas?.receita_pendente))}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 bg-emerald-100 rounded-lg">
                  <Package size={20} className="text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Parceiros Ativos</p>
                  <p className="text-sm text-gray-400">Farmácias ativas</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{parceirosAtivos}</p>
            </div>
          </div>

          {/* Faturamento Mensal por Farmácia */}
          <div className="bg-gray-50/60 border border-gray-200/80 rounded-2xl p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Faturamento Mensal por Farmácia</h2>
                <p className="text-sm text-gray-500 mt-0.5">
                  Consulte os valores do período antes de preparar a liquidação. Não efetue pagamentos nesta tela.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={mesSelecionado}
                  onChange={(e) => handleChangeMes(e.target.value)}
                  aria-label="Selecionar mês"
                  className="bg-white border border-gray-200 rounded-xl px-4 py-2 text-sm font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {opcoesMeses.map((o) => (
                    <option key={o.valor} value={o.valor}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <div className="relative">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Buscar farmácia..."
                    value={buscaFarmacia}
                    onChange={(e) => setBuscaFarmacia(e.target.value)}
                    className="bg-white border border-gray-200 rounded-xl pl-10 pr-4 py-2 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-teal-600 w-56"
                  />
                </div>
              </div>
            </div>

            {loadingFaturamento ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="bg-white p-5 rounded-2xl border border-gray-200 space-y-2">
                      <Skeleton className="h-3 w-36" />
                      <Skeleton className="h-8 w-40" />
                      <Skeleton className="h-3 w-32" />
                    </div>
                  ))}
                </div>
                <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="flex items-center justify-between py-2">
                      <Skeleton className="h-5 w-48" />
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-4 w-12" />
                      <Skeleton className="h-4 w-20" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {/* 3 Cartões de resumo do período */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white p-5 rounded-2xl border border-gray-200/90 shadow-sm">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      Faturamento do período
                    </p>
                    <p className="text-2xl font-bold text-indigo-700 mt-1.5">
                      {formatKz(faturamento?.faturamento_periodo ?? 0)}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">{mesExtenso}</p>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-gray-200/90 shadow-sm">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      Lucro da plataforma
                    </p>
                    <p className="text-2xl font-bold text-blue-600 mt-1.5">
                      {formatKz(faturamento?.lucro_plataforma ?? 0)}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      Taxa configurada: {faturamento?.taxa_comissao ?? 10}%
                    </p>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-emerald-200 shadow-sm">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      Total a liquidar
                    </p>
                    <p className="text-2xl font-bold text-emerald-700 mt-1.5">
                      {formatKz(faturamento?.total_a_liquidar ?? 0)}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      Pedidos entregues e ainda não liquidados
                    </p>
                  </div>
                </div>

                {/* Tabela de faturamento por farmácia */}
                <div className="bg-white rounded-2xl border border-gray-200/90 overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50/80 border-b border-gray-100">
                        <tr>
                          <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                            Farmácia
                          </th>
                          <th className="px-4 py-3.5 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">
                            Faturamento
                          </th>
                          <th className="px-4 py-3.5 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">
                            Concluído
                          </th>
                          <th className="px-4 py-3.5 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">
                            Pedidos
                          </th>
                          <th className="px-4 py-3.5 text-right text-xs font-semibold text-blue-600 uppercase tracking-wider">
                            Lucro
                          </th>
                          <th className="px-6 py-3.5 text-right text-xs font-semibold text-emerald-700 uppercase tracking-wider">
                            Valor a liquidar
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {farmaciasFiltradas.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-6 py-10 text-center text-gray-500">
                              Nenhuma farmácia encontrada para este filtro.
                            </td>
                          </tr>
                        ) : (
                          farmaciasFiltradas.map((f) => {
                            const ativa = f.estado === 'ativa' || (f.estado !== 'inativa' && f.ativa);
                            return (
                              <tr key={f.id} className="hover:bg-gray-50/60 transition-colors">
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                                      <Store size={17} />
                                    </div>
                                    <div>
                                      <p className="font-semibold text-gray-900">{f.nome}</p>
                                      <p className={`text-xs ${ativa ? 'text-gray-500' : 'text-red-600'}`}>
                                        {ativa ? 'Ativa' : 'Suspensa'}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-4 text-right font-semibold text-gray-900 whitespace-nowrap">
                                  {formatKz(f.faturamento)}
                                </td>
                                <td className="px-4 py-4 text-right text-gray-600 whitespace-nowrap">
                                  {formatKz(f.concluido)}
                                </td>
                                <td className="px-4 py-4 text-center text-gray-600 whitespace-nowrap">
                                  {f.pedidos_entregues}/{f.pedidos_total}
                                </td>
                                <td className="px-4 py-4 text-right font-semibold text-blue-600 whitespace-nowrap">
                                  {formatKz(f.lucro)}
                                </td>
                                <td className="px-6 py-4 text-right font-bold text-emerald-700 whitespace-nowrap">
                                  {formatKz(f.valor_a_liquidar)}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {tab === 'estafetas' && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 bg-emerald-100 rounded-lg">
                  <DollarSign size={20} className="text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Ganhos no período</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{formatKz(ganhosPeriodo)}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 bg-blue-100 rounded-lg">
                  <CheckCircle size={20} className="text-blue-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Ganhos pagos</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{formatKz(ganhosPagos)}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 bg-amber-100 rounded-lg">
                  <AlertCircle size={20} className="text-amber-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Ganhos pendentes</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{formatKz(ganhosPendentes)}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 bg-purple-100 rounded-lg">
                  <CheckCircle size={20} className="text-purple-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Ganhos confirmados</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{formatKz(ganhosConfirmados)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 bg-emerald-100 rounded-lg">
                  <CheckCircle size={20} className="text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Recargas confirmadas</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{formatKz(recargasConfirmadas)}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 bg-amber-100 rounded-lg">
                  <AlertCircle size={20} className="text-amber-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Recargas pendentes</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{formatKz(recargasPendentes)}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 bg-red-100 rounded-lg">
                  <AlertCircle size={20} className="text-red-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Recargas rejeitadas</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{formatKz(recargasRejeitadas)}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 bg-blue-100 rounded-lg">
                  <DollarSign size={20} className="text-blue-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Saldo atual</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{formatKz(saldoAtual)}</p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-4">
              <h3 className="font-semibold text-gray-900">Resumo por estafeta</h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Estafeta
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Ganhos líquidos
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Pagos
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Pendentes
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Confirmados
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      B2C Pendente
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      B2C Confirmado
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Entregas
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {estafetas.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-sm text-gray-500">
                        Nenhum estafeta registado
                      </td>
                    </tr>
                  ) : (
                    estafetas.map((e) => (
                      <tr key={e.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-4 font-medium text-gray-900">{e.nome}</td>
                        <td className="px-4 py-4 text-right text-sm text-gray-600">{formatKz(e.ganhosLiquidos)}</td>
                        <td className="px-4 py-4 text-right text-sm text-blue-600">{formatKz(e.pagos)}</td>
                        <td className="px-4 py-4 text-right text-sm text-amber-600">{formatKz(e.pendentes)}</td>
                        <td className="px-4 py-4 text-right text-sm text-emerald-600">{formatKz(e.confirmados)}</td>
                        <td className="px-4 py-4 text-right text-sm text-gray-600">{formatKz(e.b2cPendente)}</td>
                        <td className="px-4 py-4 text-right text-sm text-gray-600">{formatKz(e.b2cConfirmado)}</td>
                        <td className="px-4 py-4 text-right text-sm text-gray-600">{e.entregas}</td>
                        <td className="px-4 py-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => setLiquidarModal(e)}
                              disabled={e.pendentes <= 0}
                              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              Liquidar
                            </button>
                            <button
                              onClick={() => handleConfirmar(e)}
                              disabled={e.pendentes <= 0}
                              className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              Confirmar
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {liquidarModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900">Liquidar ganhos — {liquidarModal.nome}</h3>
              <button
                onClick={() => setLiquidarModal(null)}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleLiquidar} className="space-y-4">
              <div>
                <label htmlFor="valor-liquidacao" className="block text-sm font-medium text-gray-700 mb-1">
                  Valor a liquidar (Kz)
                </label>
                <input
                  id="valor-liquidacao"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  autoFocus
                  value={valorLiquidacao}
                  onChange={(e) => setValorLiquidacao(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="Ex.: 15000"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Pendente: {formatKz(liquidarModal.pendentes)}
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setLiquidarModal(null)}
                  className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-60"
                >
                  {saving ? 'Liquidando...' : 'Liquidar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
