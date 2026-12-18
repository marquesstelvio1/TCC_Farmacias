import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';

export default function LoginAdminPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessaoExpirada = searchParams.get('expirada') === '1';
  const [email, setEmail] = useState('admin@cuida.app');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login, isAdmin } = useAuth();

  useEffect(() => {
    if (isAdmin) navigate('/admin/dashboard', { replace: true });
  }, [isAdmin, navigate]);

  const handleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    setError('');

    try {
      // fetch puro (sem tratamento de 401): 401 aqui é senha errada, não sessão expirada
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
      login(data.token, data.usuario);
      navigate('/admin/dashboard', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Erro no login');
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full px-4 py-3 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors';

  return (
    <div className="min-h-screen bg-[#F4F6F5] flex flex-col lg:flex-row">
      {/* ===== Painel lateral (marca) ===== */}
      <div className="hidden lg:flex lg:w-[45%] bg-[#0F2E23] relative flex-col p-12 overflow-hidden">
        {/* decoração */}
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-[#16A34A] opacity-10 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-40 -left-24 w-96 h-96 rounded-full bg-[#4ADE80] opacity-10 blur-2xl pointer-events-none" />

        <div className="relative flex flex-col h-full">
          <img src="/cuida-logo-white.png?v=1" alt="cuida+" className="h-8 w-auto self-start mb-12" />

          <div className="flex-1">
            <h1 className="text-3xl xl:text-4xl font-bold text-white leading-tight">
              A gestão da rede cuida+
              <br />
              num só painel.
            </h1>
            <p className="text-[#9DBFB2] mt-4 max-w-md">
              Encomendas, farmácias, utilizadores e análise de operações com apoio de
              inteligência artificial.
            </p>

            <div className="mt-8 space-y-3">
              {['Visão geral da rede em tempo real', 'Relatórios e chat com IA', 'Gestão de farmácias e utilizadores'].map(
                (item) => (
                  <p key={item} className="flex items-center gap-2.5 text-sm text-[#C7DCD5]">
                    <ShieldCheck size={16} className="text-[#4ADE80] shrink-0" />
                    {item}
                  </p>
                )
              )}
            </div>
          </div>

          <p className="text-xs text-[#8FB3A8] mt-12">© 2026 cuida+ · acesso restrito a administradores</p>
        </div>
      </div>

      {/* ===== Formulário ===== */}
      <div className="flex-1 min-w-0 flex items-center justify-center px-5 py-8 lg:py-12">
        <div className="w-full max-w-md">
          <img src="/cuida-logo.png?v=1" alt="cuida+" className="h-9 w-auto lg:hidden mb-6" />

          <p className="text-xs font-semibold tracking-widest text-emerald-600 uppercase mb-1">
            Área administrativa
          </p>
          <h2 className="text-2xl font-bold text-gray-900">Entrar no painel</h2>
          <p className="text-sm text-gray-500 mt-1 mb-6">
            Insira as suas credenciais para aceder ao painel central.
          </p>

          {sessaoExpirada && (
            <div role="status" className="bg-amber-50 border border-amber-200 text-amber-800 text-sm mb-4 p-3 rounded-lg">
              Sessão expirada. Faça login novamente para continuar.
            </div>
          )}

          {error && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-sm mb-4 p-3 rounded-lg">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-gray-600 uppercase mb-1.5">
                E-mail
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
                placeholder="admin@cuida.app"
                autoComplete="email"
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
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha((v) => !v)}
                  aria-label={mostrarSenha ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-500 hover:text-gray-700 rounded"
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
              {loading ? 'A entrar...' : 'Entrar'}
            </button>
          </form>

          <p className="text-xs text-gray-500 text-center mt-6">
            Protegido por autenticação · equipa cuida+
          </p>
        </div>
      </div>
    </div>
  );
}
