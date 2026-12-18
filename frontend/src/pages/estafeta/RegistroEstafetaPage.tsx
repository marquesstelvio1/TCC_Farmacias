import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Truck } from 'lucide-react';

export default function RegistroEstafetaPage() {
  const navigate = useNavigate();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (senha !== confirmarSenha) {
      setError('As palavras-passe não coincidem');
      return;
    }

    if (senha.length < 6) {
      setError('A palavra-passe deve ter pelo menos 6 caracteres');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, email, telefone, senha, tipo: 'estafeta' }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Erro ao registrar');
      }

      navigate('/estafeta/login?registrado=1', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Erro ao registrar');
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
              Junte-se à equipe de
              <br />
              entregas cuida+
            </h1>
            <p className="text-[#9DBFB2] mt-4 max-w-md">
              Receba encomendas, gerencie suas entregas e contribua para a saúde da comunidade.
            </p>

            <div className="mt-8 space-y-3">
              {['Aceite encomendas na sua área', 'Rastreie entregas em tempo real', 'Pagamentos por entrega realizada'].map(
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
          <h2 className="text-2xl font-bold text-gray-900">Criar conta de estafeta</h2>
          <p className="text-sm text-gray-500 mt-1 mb-6">
            Preencha os dados para se registrar como estafeta.
          </p>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm mb-4 p-3 rounded-lg">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="nome" className="block text-xs font-semibold text-gray-600 uppercase mb-1.5">
                Nome completo
              </label>
              <input
                id="nome"
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className={inputClass}
                placeholder="Seu nome"
                required
              />
            </div>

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
              <label htmlFor="telefone" className="block text-xs font-semibold text-gray-600 uppercase mb-1.5">
                Telemóvel (+244)
              </label>
              <input
                id="telefone"
                type="tel"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="9XX XXX XXX"
                className={inputClass}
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
                  placeholder="Mínimo 6 caracteres"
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

            <div>
              <label htmlFor="confirmarSenha" className="block text-xs font-semibold text-gray-600 uppercase mb-1.5">
                Confirmar palavra-passe
              </label>
              <input
                id="confirmarSenha"
                type="password"
                value={confirmarSenha}
                onChange={(e) => setConfirmarSenha(e.target.value)}
                className={inputClass}
                placeholder="Confirme a palavra-passe"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              {loading ? 'Registrando...' : 'Criar conta'}
            </button>
          </form>

          <p className="text-xs text-gray-500 text-center mt-6">
            Já tem conta?{' '}
            <Link to="/estafeta/login" className="text-emerald-600 hover:text-emerald-700 font-medium">
              Entrar
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
