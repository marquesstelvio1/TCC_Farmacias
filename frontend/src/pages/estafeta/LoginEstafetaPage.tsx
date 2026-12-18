import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Truck } from 'lucide-react';

export default function LoginEstafetaPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const registrado = searchParams.get('registrado') === '1';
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
      if (data.usuario.tipo !== 'estafeta') {
        throw new Error('Esta conta não é de estafeta');
      }

      localStorage.setItem('estafeta_token', data.token);
      localStorage.setItem('estafeta_usuario', JSON.stringify(data.usuario));
      navigate('/estafeta/dashboard', { replace: true });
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
      {/* ===== Painel lateral (marca) ===== */}
      <div className="hidden lg:flex lg:w-[45%] bg-[#0F2E23] relative flex-col p-12">
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-[#16A34A] opacity-10 blur-2xl" />
        <div className="absolute -bottom-40 -left-24 w-96 h-96 rounded-full bg-[#4ADE80] opacity-10 blur-2xl" />

        <div className="relative flex flex-col h-full">
          <img src="/cuida-logo-white.png?v=1" alt="cuida+" className="h-8 w-auto mb-12" />

          <div className="flex-1">
            <h1 className="text-3xl xl:text-4xl font-bold text-white leading-tight">
              Painel de estafetas
              <br />
              cuida+
            </h1>
            <p className="text-[#9DBFB2] mt-4 max-w-md">
              Acesse sua conta para ver suas entregas pendentes e atualizar o status.
            </p>

            <div className="mt-8 space-y-3">
              {['Entregas em tempo real', 'Rastreamento de encomendas', 'Histórico de entregas'].map(
                (item) => (
                  <p key={item} className="flex items-center gap-2.5 text-sm text-[#C7DCD5]">
                    <Truck size={16} className="text-[#4ADE80] shrink-0" />
                    {item}
                  </p>
                )
              )}
            </div>
          </div>

          <p className="text-xs text-[#6F9187] mt-12">© 2026 cuida+ · plataforma de entregas</p>
        </div>
      </div>

      {/* ===== Formulário ===== */}
      <div className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">
          <img src="/cuida-logo.png?v=1" alt="cuida+" className="h-9 w-auto lg:hidden mb-8" />

          <p className="text-xs font-semibold tracking-widest text-emerald-600 uppercase mb-1">
            Área de estafetas
          </p>
          <h2 className="text-2xl font-bold text-gray-900">Entrar</h2>
          <p className="text-sm text-gray-500 mt-1 mb-6">
            Insira suas credenciais para acessar o painel.
          </p>

          {registrado && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm mb-4 p-3 rounded-lg">
              Conta criada com sucesso! Faça login para continuar.
            </div>
          )}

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
            Não tem conta?{' '}
            <Link to="/estafeta/registro" className="text-emerald-600 hover:text-emerald-700 font-medium">
              Criar conta
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
