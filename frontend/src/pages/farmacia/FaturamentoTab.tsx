import React, { useMemo, useState } from 'react';
import { DollarSign, ShoppingCart, CheckCircle, TrendingUp } from 'lucide-react';
import type { Encomenda } from '../../services/farmaciaApi';

type PeriodoKey = '7' | '30' | '90' | 'all';

interface FaturamentoTabProps {
  encomendas: Encomenda[];
  formatKz: (valor: number) => string;
  getStatusBadgeClass: (status: string) => string;
  getStatusLabel: (status: string) => string;
}

export default function FaturamentoTab({
  encomendas,
  formatKz,
  getStatusBadgeClass,
  getStatusLabel,
}: FaturamentoTabProps) {
  const [periodo, setPeriodo] = useState<PeriodoKey>('30');

  const encomendasPeriodo = useMemo(() => {
    if (periodo === 'all') return encomendas;
    const dias = Number(periodo);
    const limite = Date.now() - dias * 24 * 60 * 60 * 1000;
    return encomendas.filter((e) => {
      const t = new Date(e.criado_em).getTime();
      return !Number.isNaN(t) && t >= limite;
    });
  }, [encomendas, periodo]);

  const receitaProdutos = useMemo(
    () =>
      encomendasPeriodo
        .filter((e) => e.status !== 'cancelada')
        .reduce((acc, e) => acc + Number(e.total || 0), 0),
    [encomendasPeriodo]
  );

  const totalPedidos = encomendasPeriodo.length;
  const pedidosEntregues = useMemo(
    () => encomendasPeriodo.filter((e) => e.status === 'entregue').length,
    [encomendasPeriodo]
  );

  const receitaPendente = useMemo(
    () =>
      encomendasPeriodo
        .filter((e) => e.status !== 'entregue' && e.status !== 'cancelada')
        .reduce((acc, e) => acc + Number(e.total || 0), 0),
    [encomendasPeriodo]
  );

  const periodoBadge = periodo === 'all' ? 'Total' : `${periodo} dias`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Faturamento</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Receita dos produtos, sem a taxa de entrega repassada aos estafetas.
          </p>
        </div>
        <select
          value={periodo}
          onChange={(e) => setPeriodo(e.target.value as PeriodoKey)}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <option value="7">Últimos 7 dias</option>
          <option value="30">Últimos 30 dias</option>
          <option value="90">Últimos 90 dias</option>
          <option value="all">Todo o período</option>
        </select>
      </div>

      {/* 4 KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <DollarSign size={19} />
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
              {periodoBadge}
            </span>
          </div>
          <div>
            <p className="text-xs text-gray-500">Receita dos Produtos</p>
            <p className="text-2xl font-bold text-gray-900 mt-0.5 truncate">
              {formatKz(receitaProdutos)}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <ShoppingCart size={19} />
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-semibold">
              No período
            </span>
          </div>
          <div>
            <p className="text-xs text-gray-500">Total de Pedidos</p>
            <p className="text-2xl font-bold text-gray-900 mt-0.5">{totalPedidos}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle size={19} />
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
              Finalizados
            </span>
          </div>
          <div>
            <p className="text-xs text-gray-500">Pedidos Entregues</p>
            <p className="text-2xl font-bold text-gray-900 mt-0.5">{pedidosEntregues}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <TrendingUp size={19} />
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold">
              Pendente
            </span>
          </div>
          <div>
            <p className="text-xs text-gray-500">Receita Pendente (produtos)</p>
            <p className="text-2xl font-bold text-gray-900 mt-0.5 truncate">
              {formatKz(receitaPendente)}
            </p>
          </div>
        </div>
      </div>

      {/* Tabela Pedidos Recentes */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-base font-bold text-gray-900">Pedidos Recentes</h2>
        </div>

        {encomendasPeriodo.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-500">
            Nenhum pedido registado neste período.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 text-[10px] font-bold tracking-wider text-gray-400 uppercase">
                  <th className="py-3.5 px-6">ID</th>
                  <th className="py-3.5 px-6">Cliente</th>
                  <th className="py-3.5 px-6">Produtos</th>
                  <th className="py-3.5 px-6">Status</th>
                  <th className="py-3.5 px-6">Pagamento</th>
                  <th className="py-3.5 px-6 text-right">Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 text-sm">
                {encomendasPeriodo.map((e) => (
                  <tr key={e.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="py-3.5 px-6 font-bold text-gray-900">#{e.id}</td>
                    <td className="py-3.5 px-6 text-gray-700">{e.cliente || 'Cliente'}</td>
                    <td className="py-3.5 px-6 font-semibold text-emerald-600">
                      {formatKz(e.total)}
                    </td>
                    <td className="py-3.5 px-6">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(
                          e.status
                        )}`}
                      >
                        {getStatusLabel(e.status)}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-gray-600">Multicaixa Express</td>
                    <td className="py-3.5 px-6 text-right text-gray-500">
                      {new Date(e.criado_em).toLocaleDateString('pt-PT')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
