import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Eye, EyeOff, Loader2, MapPin } from 'lucide-react';
import { API_BASE } from '../../services/estafetaApi';
import { salvarSessao } from '../../utils/session';

export default function LoginEstafetaPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const registrado = searchParams.get('registrado') === '1';
  const expirada = searchParams.get('expirada') === '1';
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
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, senha }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Credenciais inválidas');
      }

      const data = await response.json();
      if (data.usuario.tipo !== 'estafeta') {
        throw new Error('Esta conta não é de estafeta');
      }

      salvarSessao('estafeta', data.token, data.usuario);
      navigate('/estafeta/dashboard', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Erro no login');
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full px-4 py-3.5 rounded-xl text-sm bg-white/10 border border-white/15 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent transition-colors';

  return (
    <div className="min-h-screen bg-[#081C15] flex justify-center">
      <div className="w-full max-w-md min-h-screen bg-gradient-to-b from-[#0F2E23] via-[#0B241B] to-[#081C15] text-white flex flex-col justify-center px-6 py-10">
        {/* Marca */}
        <div className="flex flex-col items-center text-center mb-8">
          <img
            src="/cuida-logo-white.png?v=1"
            alt="cuida+"
            className="h-9 w-auto mb-4"
          />
          <h1 className="text-2xl font-extrabold tracking-tight">cuida+ Estafetas</h1>
          <p className="text-xs text-[#9DBFB2] mt-1">App do parceiro de entregas</p>
          <p className="text-lg font-bold text-white mt-5">Bem-vindo, Estafeta!</p>
        </div>

        {registrado && (
          <div className="bg-emerald-500/20 border border-emerald-400/30 text-emerald-100 text-xs mb-4 p-3 rounded-xl text-center">
            Candidatura enviada com sucesso! Faça login para acompanhar a aprovação.
          </div>
        )}

        {expirada && (
          <div className="bg-amber-500/20 border border-amber-400/30 text-amber-100 text-xs mb-4 p-3 rounded-xl text-center">
            Sessão expirada. Entre novamente.
          </div>
        )}

        {error && (
          <div className="bg-red-500/20 border border-red-400/30 text-red-100 text-xs mb-4 p-3 rounded-xl text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-semibold text-[#C7DCD5] mb-1.5">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
              placeholder="nome@exemplo.ao"
              required
            />
          </div>

          <div>
            <label htmlFor="senha" className="block text-xs font-semibold text-[#C7DCD5] mb-1.5">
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
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/50 hover:text-white"
              >
                {mostrarSenha ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] text-[#081C15] py-3.5 rounded-xl font-bold text-sm transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40 mt-2"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            {loading ? 'A entrar...' : 'Entrar'}
          </button>
        </form>

        <div className="mt-6 text-center space-y-3">
          <p className="text-xs text-[#9DBFB2]">
            Não tem conta?{' '}
            <Link to="/estafeta/registro" className="text-white font-bold hover:underline">
              Criar conta
            </Link>
          </p>
          <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#6F9187] pt-2">
            <MapPin size={12} />
            Qualquer veículo. Qualquer entrega.
          </p>
        </div>
      </div>
    </div>
  );
}
