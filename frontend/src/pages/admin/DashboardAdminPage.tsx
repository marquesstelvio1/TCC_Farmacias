import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingCart,
  Building2,
  Bike,
  Clock,
  ChevronRight,
  Bell,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { DashboardStats } from '../../services/adminApi';
import { adminApi } from '../../services/adminApi';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const STATUS_STYLES: Record<string, string> = {
  pendente: 'bg-amber-100 text-amber-700',
  em_transito: 'bg-blue-100 text-blue-700',
  concluida: 'bg-emerald-100 text-emerald-700',
  cancelada: 'bg-red-100 text-red-700',
};

function formatarDia(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return `${d.getDate()} ${MESES[d.getMonth()]}`;
}

function rotuloStatus(status: string): string {
  const t = status.replace('_', ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Kwanza angolano (AOA): 1.234,56 Kz */
function formatarKz(valor: number): string {
  return `${valor.toLocaleString('pt-PT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} Kz`;
}

function faixaSemana(): string {
  const hoje = new Date();
  const inicio = new Date(hoje);
  inicio.setDate(hoje.getDate() - 6);
  const mesmoAno = inicio.getFullYear() === hoje.getFullYear();
  return `${inicio.getDate()}–${hoje.getDate()} ${MESES[hoje.getMonth()]}${mesmoAno ? '' : ` ${inicio.getFullYear()}`} ${hoje.getFullYear()}`;
}

/* ===== Gráfico de linha (SVG puro, sem dependências) ===== */
function VolumeChart({ dados }: { dados: { dia: string; qtd: number }[] }) {
  const W = 640;
  const H = 230;
  const pad = { top: 16, right: 16, bottom: 32, left: 40 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;

  const max = Math.max(...dados.map((d) => d.qtd), 1);
  const niceMax = Math.ceil(max / 5) * 5 || 5;

  const x = (i: number) => pad.left + (innerW * i) / Math.max(dados.length - 1, 1);
  const y = (v: number) => pad.top + innerH * (1 - v / niceMax);

  const pontos = dados.map((d, i) => `${x(i)},${y(d.qtd)}`).join(' ');
  const area = `M ${x(0)},${pad.top + innerH} ` +
    dados.map((d, i) => `L ${x(i)},${y(d.qtd)}`).join(' ') +
    ` L ${x(dados.length - 1)},${pad.top + innerH} Z`;
  const grades = [0, 0.25, 0.5, 0.75, 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Volume de encomendas nos últimos 7 dias">
      <defs>
        <linearGradient id="gradEncomendas" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#16A34A" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#16A34A" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* grade + eixo Y */}
      {grades.map((g) => {
        const yy = pad.top + innerH * g;
        const valor = Math.round(niceMax * (1 - g));
        return (
          <g key={g}>
            <line x1={pad.left} y1={yy} x2={W - pad.right} y2={yy} stroke="#E5E7EB" strokeWidth="1" />
            <text x={pad.left - 8} y={yy + 4} textAnchor="end" fontSize="11" fill="#9CA3AF">
              {valor}
            </text>
          </g>
        );
      })}

      {/* área + linha */}
      <path d={area} fill="url(#gradEncomendas)" />
      <polyline points={pontos} fill="none" stroke="#16A34A" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />

      {/* pontos + rótulos X */}
      {dados.map((d, i) => (
        <g key={d.dia}>
          <circle cx={x(i)} cy={y(d.qtd)} r={i === dados.length - 1 ? 5 : 3.5} fill="#fff" stroke="#16A34A" strokeWidth="2.5" />
          <text x={x(i)} y={H - 10} textAnchor="middle" fontSize="11" fill="#6B7280">
            {formatarDia(d.dia)}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default function DashboardAdminPage() {
  const { token } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      setError('');
      setStats(await adminApi.getDashboard(token));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const cards = stats
    ? [
        {
          label: 'Encomendas hoje',
          value: stats.encomendasHoje.toString(),
          detail:
            stats.variacaoEncomendas === null
              ? 'sem comparação com ontem'
              : `${stats.variacaoEncomendas >= 0 ? '+' : ''}${stats.variacaoEncomendas}% vs. ontem`,
          detailClass: (stats.variacaoEncomendas ?? 0) >= 0 ? 'text-emerald-600' : 'text-red-600',
          icon: ShoppingCart,
          iconClass: 'bg-emerald-50 text-emerald-600',
        },
        {
          label: 'Farmácias ativas',
          value: stats.farmaciasAtivas.toString(),
          detail: `+${stats.farmaciasNovaSemana} esta semana`,
          detailClass: 'text-emerald-600',
          icon: Building2,
          iconClass: 'bg-emerald-50 text-emerald-600',
        },
        {
          label: 'Estafetas disponíveis',
          value: stats.estafetasDisponiveis.toString(),
          detail: `${stats.estafetasEmEntrega} em entrega`,
          detailClass: 'text-gray-500',
          icon: Bike,
          iconClass: 'bg-gray-100 text-gray-600',
        },
        {
          label: 'Tempo médio de entrega',
          value: stats.tempoMedioEntregaMin === null ? '—' : `${stats.tempoMedioEntregaMin} min`,
          detail: stats.tempoMedioEntregaMin === null ? 'sem entregas registadas' : 'média das entregas',
          detailClass: 'text-gray-500',
          icon: Clock,
          iconClass: 'bg-gray-100 text-gray-600',
        },
      ]
    : [];

  const pendencias = stats
    ? [
        {
          label: 'Adesões de farmácias',
          detail: 'Inativas a aguardar ativação',
          count: stats.requerAtencao.adesoesFarmacias,
          to: '/admin/farmacias',
        },
        {
          label: 'Estafetas em análise',
          detail: 'Inscrições por rever',
          count: stats.requerAtencao.estafetasAnalise,
          to: '/admin/usuarios',
        },
        {
          label: 'Resumo do Assistente IA',
          detail: 'Consulta e análise das operações',
          count: null,
          to: '/admin/acompanhamento',
        },
      ]
    : [];
  const totalPendencias =
    (stats?.requerAtencao.adesoesFarmacias || 0) + (stats?.requerAtencao.estafetasAnalise || 0);

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-8">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold tracking-widest text-emerald-600 uppercase mb-1">
            Centro de operações
          </p>
          <h2 className="text-2xl md:text-3xl font-bold text-gray-900">Visão geral</h2>
          <p className="text-sm md:text-base text-gray-600 mt-1">
            Acompanha a atividade da rede e o estado das operações da cuida+.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-600">
            <Bell size={15} className="text-gray-400" />
            {faixaSemana()}
          </span>
          <button
            onClick={loadStats}
            disabled={loading}
            className="bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-50"
          >
            {loading ? 'Atualizando...' : 'Atualizar'}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-md mb-6">{error}</div>
      )}

      {loading && !stats && (
        <div className="text-center py-12">
          <svg className="w-8 h-8 text-emerald-500 animate-spin mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M6 6m0 0a4 4 0 0112 0 4 4 0 01-12 0z"></path>
          </svg>
          <p className="mt-2 text-gray-600">Carregando...</p>
        </div>
      )}

      {!loading && stats && (
        <>
          {/* Cartões */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
            {cards.map((card) => (
              <div key={card.label} className="bg-white p-5 rounded-xl border border-gray-200">
                <div className="flex items-start justify-between mb-3">
                  <p className="text-sm font-medium text-gray-500">{card.label}</p>
                  <div className={`p-2 rounded-lg ${card.iconClass}`}>
                    <card.icon size={17} />
                  </div>
                </div>
                <p className="text-3xl font-bold text-gray-900">{card.value}</p>
                <p className={`text-xs mt-1 ${card.detailClass}`}>{card.detail}</p>
              </div>
            ))}
          </div>

          {/* Gráfico + Requer atenção */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
            {/* Volume de encomendas */}
            <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-gray-200">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-gray-900">Volume de encomendas</h3>
                  <p className="text-sm text-gray-500">Pedidos recebidos por dia nos últimos 7 dias</p>
                </div>
                <span className="text-xs bg-gray-100 text-gray-600 rounded-full px-3 py-1.5 whitespace-nowrap">
                  Últimos 7 dias
                </span>
              </div>
              <VolumeChart dados={stats.volume7dias} />
              <div className="flex items-center gap-2 text-xs text-gray-500 mt-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                Encomendas recebidas
              </div>
            </div>

            {/* Requer atenção (card escuro) */}
            <div className="bg-[#0F2E23] p-5 rounded-xl text-white">
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-semibold flex items-center gap-2">
                  <AlertTriangle size={16} className="text-amber-400" />
                  Requer atenção
                </h3>
                <span className="text-xs bg-[#1E4D3B] text-[#4ADE80] rounded-full px-2.5 py-1">
                  {totalPendencias} prioritári{totalPendencias === 1 ? 'a' : 'as'}
                </span>
              </div>
              <p className="text-xs text-[#9DBFB2] mb-4">Pendências a rever pela equipa de operações.</p>

              <div className="space-y-2">
                {pendencias.map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    className="flex items-center gap-3 bg-[#163A2D] hover:bg-[#1E4D3B] rounded-lg p-3 transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.label}</p>
                      <p className="text-xs text-[#9DBFB2] truncate">{item.detail}</p>
                    </div>
                    {item.count !== null && (
                      <span className="text-lg font-bold text-white">{item.count}</span>
                    )}
                    <ChevronRight size={16} className="text-[#9DBFB2] shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Encomendas recentes */}
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="font-semibold text-gray-900">Encomendas recentes</h3>
              <span className="text-xs text-gray-400">últimos registos</span>
            </div>

            {stats.encomendasRecentes.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-8">
                Sem encomendas registadas ainda.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-gray-500 border-b border-gray-100">
                      <th className="px-5 py-3 font-medium">Encomenda</th>
                      <th className="px-5 py-3 font-medium">Farmácia</th>
                      <th className="px-5 py-3 font-medium">Localidade</th>
                      <th className="px-5 py-3 font-medium">Estado</th>
                      <th className="px-5 py-3 font-medium">Hora</th>
                      <th className="px-5 py-3 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {stats.encomendasRecentes.map((enc) => (
                      <tr key={enc.id} className="hover:bg-gray-50">
                        <td className="px-5 py-3 font-medium text-gray-900">#CD-{10000 + enc.id}</td>
                        <td className="px-5 py-3 text-gray-700">{enc.farmacia}</td>
                        <td className="px-5 py-3 text-gray-700">{enc.localidade}</td>
                        <td className="px-5 py-3">
                          <span
                            className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                              STATUS_STYLES[enc.status] || 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            {rotuloStatus(enc.status)}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-gray-500">{enc.hora}</td>
                        <td className="px-5 py-3 text-right font-medium text-gray-900">
                          {formatarKz(enc.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="text-xs text-gray-400 px-5 py-3 border-t border-gray-100">
              Dados da rede cuida+ · hora local
            </p>
          </div>
        </>
      )}
    </div>
  );
}
