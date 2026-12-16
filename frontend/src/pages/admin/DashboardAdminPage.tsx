import React, { useState, useEffect } from 'react';
import { LayoutDashboard, Users, Building2, ShoppingCart, ChevronRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { DashboardStats } from '../../services/adminApi';
import { adminApi } from '../../services/adminApi';

export default function DashboardAdminPage() {
  const { token } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadStats = async () => {
      if (!token) return;

      try {
        setLoading(true);
        const data = await adminApi.getDashboard(token);
        setStats(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadStats();
  }, [token]);

  const cards = [
    {
      title: 'Clientes',
      value: stats?.totalUsuarios?.toString() || '—',
      icon: Users,
      color: 'bg-blue-100 text-blue-600',
      description: 'Total de clientes cadastrados',
    },
    {
      title: 'Farmacias',
      value: stats?.totalFarmacias?.toString() || '—',
      icon: Building2,
      color: 'bg-green-100 text-green-600',
      description: 'Total de farmácias na rede',
    },
    {
      title: 'Pedidos',
      value: stats?.totalEncomendas?.toString() || '—',
      icon: ShoppingCart,
      color: 'bg-purple-100 text-purple-600',
      description: 'Pedidos registrados no sistema',
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">cuida+ Admin</h1>
            <p className="text-sm text-gray-500">Painel de administração mestre</p>
          </div>
          <div className="flex items-center gap-4">
            <button className="text-gray-600 hover:text-gray-900">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V9a2 2 0 00-2-2h-2M8 7a2 2 0 012-2h2.586a1 1 0 00.707-.293l.414-.414A2 2 0 009.172 5H9a2 2 0 00-2 2v2z" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Visão Geral</h2>
            <p className="text-gray-600">Acompanhe as métricas principais do sistema.</p>
          </div>
          <button className="flex items-center gap-2 bg-white border border-gray-300 px-4 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">
            <LayoutDashboard size={18} />
            Atualizar
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {cards.map((card) => (
            <div key={card.title} className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <div className={`flex items-center justify-between mb-4`}>
                <div className={`p-3 rounded-lg ${card.color}`}>
                  <card.icon size={24} />
                </div>
                <div>
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{card.title}</p>
                  <p className="text-3xl font-bold text-gray-900">{card.value}</p>
                </div>
              </div>
              <p className="text-sm text-gray-500">{card.description}</p>
            </div>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...cards].map((card) => (
            <a key={card.title} href="#" className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 hover:border-gray-200 hover:shadow-md transition-all flex items-center gap-4">
              <div className={`p-3 rounded-lg ${card.color}`}>
                <card.icon size={20} />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">{card.title}</h3>
                <p className="text-xs text-gray-500">{card.description}</p>
              </div>
              <ChevronRight size={16} className="text-gray-400" />
            </a>
          ))}
        </div>
      </main>
    </div>
  );
}
