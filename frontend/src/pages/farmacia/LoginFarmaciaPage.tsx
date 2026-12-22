import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Building2 } from 'lucide-react';
import { salvarSessao } from '../../utils/session';

export default function LoginFarmaciaPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, senha }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Credenciais inválidas');
      }

      const data = await response.json();
      if (data.usuario.tipo !== 'farmacia') {
        throw new Error('Esta conta não é de farmácia');
      }

      salvarSessao('farmacia', data.token, data.usuario);
      navigate('/farmacia', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Erro no login');
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full px-4 py-3 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors';

  return (
    <div className="min-h-screen bg-[#F4F6F5] flex">
      <div className="hidden lg:flex lg:w-[45%] bg-[#0F2E23] relative flex-col p-12 overflow-hidden">
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-[#16A34A] opacity-10 blur-2xl" />
        <div className="absolute -bottom-40 -left-24 w-96 h-96 rounded-full bg-[#4ADE80] opacity-10 blur-2xl" />

        <div className="relative flex flex-col h-full">
          <img
            src="/cuida-logo-white.png?v=1"
            alt="cuida+"
            className="h-8 w-auto self-start object-contain mb-12"
          />

          <div className="flex-1">
            <h1 className="text-3xl xl:text-4xl font-bold text-white leading-tight">
              Painel de farmácias
              <br />
              cuida+
            </h1>
            <p className="text-[#9DBFB2] mt-4 max-w-md">
              Acesse sua conta para gerenciar encomendas e atualizar status.
            </p>

            <div className="mt-8 space-y-3">
              {['Gerenciar encomendas', 'Atualizar status em tempo real', 'Histórico de pedidos'].map(
                (item) => (
                  <p key={item} className="flex items-center gap-2.5 text-sm text-[#C7DCD5]">
                    <Building2 size={16} className="text-[#4ADE80] shrink-0" />
                    {item}
                  </p>
                )
              )}
            </div>
          </div>

          <p className="text-xs text-[#6F9187] mt-12">© 2026 cuida+ · plataforma de farmácias</p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">
          <img
            src="/cuida-logo.png?v=1"
            alt="cuida+"
            className="h-9 w-auto object-contain lg:hidden mb-8"
          />

          <p className="text-xs font-semibold tracking-widest text-emerald-600 uppercase mb-1">
            Área de farmácias
          </p>
          <h2 className="text-2xl font-bold text-gray-900">Entrar</h2>
          <p className="text-sm text-gray-500 mt-1 mb-6">
            Insira suas credenciais para acessar o painel.
          </p>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm mb-4 p-3 rounded-lg">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-gray-600 uppercase mb-1.5">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
                placeholder="seu@email.com"
                required
              />
            </div>

            <div>
              <label htmlFor="senha" className="block text-xs font-semibold text-gray-600 uppercase mb-1.5">
                Palavra-passe
              </label>
              <div className="relative">
                <input
                  id="senha"
                  type={mostrarSenha ? 'text' : 'password'}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  className={`${inputClass} pr-11`}
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha((v) => !v)}
                  aria-label={mostrarSenha ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {mostrarSenha ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              {loading ? 'Entrando...' : 'Entrar'}
            </button>
          </form>

          <p className="text-xs text-gray-500 text-center mt-6">
            Sua credencial foi criada pelo administrador.
          </p>
        </div>
      </div>
    </div>
  );
}
