import React, { useState, useEffect } from 'react';
import { Package, Clock, CheckCircle, AlertCircle, Search, Filter } from 'lucide-react';

interface Encomenda {
  id: number;
  cliente: string;
  total: number;
  status: 'pendente' | 'confirmada' | 'em_preparacao' | 'pronta' | 'em_entrega' | 'entregue' | 'cancelada';
  data: string;
}

export default function FarmaciaPage() {
  const [encomendas, setEncomendas] = useState<Encomenda[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState<'todas' | 'pendentes' | 'preparacao' | 'prontas'>('todas');

  useEffect(() => {
    setLoading(false);
    // Mock data
    setEncomendas([
      { id: 1234, cliente: 'João Silva', total: 45000, status: 'pendente', data: '2026-12-18' },
      { id: 1235, cliente: 'Maria Santos', total: 32000, status: 'confirmada', data: '2026-12-18' },
      { id: 1236, cliente: 'Pedro Costa', total: 28000, status: 'em_preparacao', data: '2026-12-17' },
      { id: 1237, cliente: 'Ana Ferreira', total: 15000, status: 'pronta', data: '2026-12-17' },
    ]);
  }, []);

  const filtered = encomendas.filter((e) => {
    if (filtro === 'pendentes') return e.status === 'pendente';
    if (filtro === 'preparacao') return e.status === 'em_preparacao';
    if (filtro === 'prontas') return e.status === 'pronta';
    return true;
  });

  const pendentes = encomendas.filter((e) => e.status === 'pendente').length;
  const emPreparacao = encomendas.filter((e) => e.status === 'em_preparacao').length;
  const prontas = encomendas.filter((e) => e.status === 'pronta').length;

  const formatKz = (valor: number) => {
    return new Intl.NumberFormat('pt-AO', {
      style: 'currency',
      currency: 'AOA',
      minimumFractionDigits: 0,
    }).format(valor);
  };

  const getStatusColor = (status: string) => {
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
        return 'bg-indigo-100 text-indigo-700';
      case 'entregue':
        return 'bg-green-100 text-green-700';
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

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-4 py-4 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-900">Farmácia</h1>
          <div className="flex items-center gap-2">
            <button className="p-2 rounded-lg hover:bg-gray-100 text-gray-600">
              <Search size={20} />
            </button>
            <button className="p-2 rounded-lg hover:bg-gray-100 text-gray-600">
              <Filter size={20} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white p-4 rounded-xl border border-gray-200">
            <div className="flex items-center gap-2 mb-2">
              <Clock size={18} className="text-amber-600" />
              <p className="text-xs text-gray-500">Pendentes</p>
            </div>
            <p className="text-2xl font-bold text-gray-900">{pendentes}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-gray-200">
            <div className="flex items-center gap-2 mb-2">
              <Package size={18} className="text-purple-600" />
              <p className="text-xs text-gray-500">Em preparação</p>
            </div>
            <p className="text-2xl font-bold text-gray-900">{emPreparacao}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-gray-200">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle size={18} className="text-emerald-600" />
              <p className="text-xs text-gray-500">Prontas</p>
            </div>
            <p className="text-2xl font-bold text-gray-900">{prontas}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(['todas', 'pendentes', 'preparacao', 'prontas'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFiltro(f)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                filtro === f
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white border border-gray-200 text-gray-600'
              }`}
            >
              {f === 'todas' ? 'Todas' : f === 'pendentes' ? 'Pendentes' : f === 'preparacao' ? 'Em preparação' : 'Prontas'}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {filtered.map((e) => (
            <div key={e.id} className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-500">#{e.id}</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(e.status)}`}>
                    {getStatusLabel(e.status)}
                  </span>
                </div>
                <span className="text-sm text-gray-500">{new Date(e.data).toLocaleDateString('pt-PT')}</span>
              </div>
              <div className="flex items-center justify-between">
                <p className="font-medium text-gray-900">{e.cliente}</p>
                <p className="font-bold text-gray-900">{formatKz(e.total)}</p>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
