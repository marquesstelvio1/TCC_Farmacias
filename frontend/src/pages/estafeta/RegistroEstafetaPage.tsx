import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  FileUp,
  Loader2,
} from 'lucide-react';
import { API_BASE } from '../../services/estafetaApi';

const ETAPAS = [
  { num: 1, titulo: 'Dados pessoais', subtitulo: 'Identificação e contacto' },
  { num: 2, titulo: 'Veículo', subtitulo: 'Dados da sua viatura' },
  { num: 3, titulo: 'Verificação', subtitulo: 'BI/Passaporte e Livrete' },
  { num: 4, titulo: 'Segurança', subtitulo: 'Palavra-passe e revisão' },
] as const;

export default function RegistroEstafetaPage() {
  const navigate = useNavigate();
  const [etapa, setEtapa] = useState<1 | 2 | 3 | 4>(1);

  // Etapa 1: Dados pessoais
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');

  // Etapa 2: Veículo
  const [tipoVeiculo, setTipoVeiculo] = useState<'moto' | 'carro' | 'bicicleta' | 'outro'>('moto');
  const [matricula, setMatricula] = useState('');
  const [marcaModelo, setMarcaModelo] = useState('');

  // Etapa 3: Documentos de verificação
  const [biPassaporteNumero, setBiPassaporteNumero] = useState('');
  const [biFile, setBiFile] = useState<File | null>(null);
  const [livreteFile, setLivreteFile] = useState<File | null>(null);

  // Etapa 4: Segurança
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const avancarEtapa = () => {
    setError('');
    if (etapa === 1) {
      if (!nome.trim() || !email.trim() || !telefone.trim()) {
        setError('Preencha nome, email e telemóvel para continuar.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError('Insira um endereço de email válido.');
        return;
      }
      if (telefone.trim().length < 6) {
        setError('Insira um número de telemóvel válido.');
        return;
      }
      setEtapa(2);
      return;
    }

    if (etapa === 2) {
      if (tipoVeiculo !== 'bicicleta' && !matricula.trim()) {
        setError('Informe a matrícula do veículo.');
        return;
      }
      setEtapa(3);
      return;
    }

    if (etapa === 3) {
      if (!biPassaporteNumero.trim()) {
        setError('Informe o número do BI ou Passaporte.');
        return;
      }
      if (!biFile || !livreteFile) {
        setError('Anexe o BI/Passaporte e o Livrete do veículo para verificação.');
        return;
      }
      const maxBytes = 5 * 1024 * 1024;
      if (biFile.size > maxBytes || livreteFile.size > maxBytes) {
        setError('Cada ficheiro deve ter no máximo 5 MB.');
        return;
      }
      setEtapa(4);
    }
  };

  const voltarEtapa = () => {
    setError('');
    if (etapa > 1) {
      setEtapa((e) => (e - 1) as 1 | 2 | 3 | 4);
    } else {
      navigate('/estafeta/login');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (senha.length < 6) {
      setError('A palavra-passe deve ter pelo menos 6 caracteres.');
      return;
    }
    if (senha !== confirmarSenha) {
      setError('As palavras-passe não coincidem.');
      return;
    }
    if (!biFile || !livreteFile) {
      setError('Os documentos obrigatórios estão em falta.');
      setEtapa(3);
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('nome', nome.trim());
      formData.append('email', email.trim());
      formData.append('telefone', telefone.trim());
      formData.append('senha', senha);
      formData.append('tipo', 'estafeta');
      formData.append('tipo_veiculo', tipoVeiculo);
      formData.append('bi_passaporte_numero', biPassaporteNumero.trim());
      if (matricula.trim()) formData.append('matricula', matricula.trim());
      if (marcaModelo.trim()) formData.append('marca_modelo', marcaModelo.trim());
      formData.append('bi_passaporte', biFile);
      formData.append('livrete', livreteFile);

      const response = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Erro ao enviar candidatura');
      }

      navigate('/estafeta/login?registrado=1', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Erro ao criar conta');
    } finally {
      setLoading(false);
    }
  };

  const etapaAtual = ETAPAS[etapa - 1];
  const inputClass =
    'w-full px-3.5 py-3.5 rounded-xl text-sm bg-white/10 border border-white/15 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent transition-colors';

  return (
    <div className="min-h-screen bg-[#081C15] flex justify-center">
      <div className="w-full max-w-md min-h-screen bg-gradient-to-b from-[#0F2E23] via-[#0B241B] to-[#081C15] text-white flex flex-col px-5 py-6">
        {/* Topbar */}
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={voltarEtapa}
            className="p-2 -ml-2 rounded-xl text-[#C7DCD5] hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Voltar"
          >
            <ArrowLeft size={20} />
          </button>
          <img src="/cuida-logo-white.png?v=1" alt="cuida+" className="h-6 w-auto" />
          <span className="text-xs font-semibold text-[#9DBFB2]">{etapa}/4</span>
        </div>

        {/* Barra de progresso */}
        <div className="grid grid-cols-4 gap-1.5 mb-5">
          {ETAPAS.map((item) => (
            <div
              key={item.num}
              className={`h-1.5 rounded-full transition-colors ${
                item.num <= etapa ? 'bg-emerald-400' : 'bg-white/15'
              }`}
            />
          ))}
        </div>

        <div className="mb-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
            Etapa {etapa} de 4
          </p>
          <h1 className="text-xl font-bold mt-0.5">{etapaAtual.titulo}</h1>
          <p className="text-xs text-[#9DBFB2] mt-0.5">{etapaAtual.subtitulo}</p>
        </div>

        {error && (
          <div className="bg-red-500/20 border border-red-400/30 text-red-100 text-xs mb-4 p-3 rounded-xl">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col justify-between pb-4">
          <div className="space-y-4">
            {etapa === 1 && (
              <>
                <div>
                  <label htmlFor="nome" className="block text-xs font-semibold text-[#C7DCD5] mb-1.5">
                    Nome completo
                  </label>
                  <input
                    id="nome"
                    type="text"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    className={inputClass}
                    placeholder="Seu nome completo"
                    required
                  />
                </div>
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
                  <label htmlFor="telefone" className="block text-xs font-semibold text-[#C7DCD5] mb-1.5">
                    Telemóvel (+244)
                  </label>
                  <input
                    id="telefone"
                    type="tel"
                    value={telefone}
                    onChange={(e) => setTelefone(e.target.value)}
                    placeholder="9XX XXX XXX"
                    className={inputClass}
                    required
                  />
                </div>
              </>
            )}

            {etapa === 2 && (
              <>
                <div>
                  <label htmlFor="tipoVeiculo" className="block text-xs font-semibold text-[#C7DCD5] mb-1.5">
                    Tipo de veículo
                  </label>
                  <select
                    id="tipoVeiculo"
                    value={tipoVeiculo}
                    onChange={(e) => setTipoVeiculo(e.target.value as any)}
                    className={`${inputClass} bg-[#0F2E23]`}
                  >
                    <option value="moto">Motorizada</option>
                    <option value="carro">Carro</option>
                    <option value="bicicleta">Bicicleta</option>
                    <option value="outro">Outro</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="matricula" className="block text-xs font-semibold text-[#C7DCD5] mb-1.5">
                    Matrícula {tipoVeiculo === 'bicicleta' ? '(opcional)' : '*'}
                  </label>
                  <input
                    id="matricula"
                    type="text"
                    value={matricula}
                    onChange={(e) => setMatricula(e.target.value)}
                    placeholder="LD-00-00-AA"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="marcaModelo" className="block text-xs font-semibold text-[#C7DCD5] mb-1.5">
                    Marca / Modelo
                  </label>
                  <input
                    id="marcaModelo"
                    type="text"
                    value={marcaModelo}
                    onChange={(e) => setMarcaModelo(e.target.value)}
                    placeholder="Ex: Honda Ace 125"
                    className={inputClass}
                  />
                </div>
              </>
            )}

            {etapa === 3 && (
              <>
                <div>
                  <label htmlFor="biNumero" className="block text-xs font-semibold text-[#C7DCD5] mb-1.5">
                    N.º BI ou Passaporte *
                  </label>
                  <input
                    id="biNumero"
                    type="text"
                    value={biPassaporteNumero}
                    onChange={(e) => setBiPassaporteNumero(e.target.value)}
                    placeholder="000000000LA000"
                    className={inputClass}
                  />
                </div>

                <label className="flex items-center justify-between gap-3 p-4 rounded-xl bg-white/10 border border-dashed border-white/25 cursor-pointer hover:bg-white/15 transition-colors">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white">BI ou Passaporte (frente/verso) *</p>
                    <p className="text-[11px] text-[#9DBFB2] truncate mt-0.5">
                      {biFile ? biFile.name : 'Toque para anexar foto ou PDF (máx. 5 MB)'}
                    </p>
                  </div>
                  {biFile ? (
                    <CheckCircle2 size={20} className="text-emerald-400 shrink-0" />
                  ) : (
                    <FileUp size={20} className="text-emerald-400 shrink-0" />
                  )}
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.pdf"
                    onChange={(e) => setBiFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 p-4 rounded-xl bg-white/10 border border-dashed border-white/25 cursor-pointer hover:bg-white/15 transition-colors">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white">Livrete do veículo *</p>
                    <p className="text-[11px] text-[#9DBFB2] truncate mt-0.5">
                      {livreteFile ? livreteFile.name : 'Toque para anexar foto ou PDF (máx. 5 MB)'}
                    </p>
                  </div>
                  {livreteFile ? (
                    <CheckCircle2 size={20} className="text-emerald-400 shrink-0" />
                  ) : (
                    <FileUp size={20} className="text-emerald-400 shrink-0" />
                  )}
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.pdf"
                    onChange={(e) => setLivreteFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </>
            )}

            {etapa === 4 && (
              <>
                <div className="bg-white/10 border border-white/15 rounded-xl p-3.5 text-xs space-y-1 text-[#C7DCD5]">
                  <p className="font-semibold text-white">Resumo da candidatura</p>
                  <p>{nome} · {telefone}</p>
                  <p className="capitalize">
                    {tipoVeiculo}{matricula ? ` · ${matricula.toUpperCase()}` : ''}
                  </p>
                  <p className="text-emerald-300">
                    Documentos: BI/Passaporte e Livrete anexados
                  </p>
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
                      placeholder="Mínimo 6 caracteres"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSenha((v) => !v)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/50 hover:text-white"
                    >
                      {mostrarSenha ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="confirmarSenha" className="block text-xs font-semibold text-[#C7DCD5] mb-1.5">
                    Confirmar palavra-passe
                  </label>
                  <input
                    id="confirmarSenha"
                    type="password"
                    value={confirmarSenha}
                    onChange={(e) => setConfirmarSenha(e.target.value)}
                    className={inputClass}
                    placeholder="Repita a palavra-passe"
                    required
                  />
                </div>
              </>
            )}
          </div>

          <div className="pt-6 space-y-3">
            {etapa < 4 ? (
              <button
                type="button"
                onClick={avancarEtapa}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-[#081C15] py-3.5 rounded-xl font-bold text-sm transition-all"
              >
                Continuar
              </button>
            ) : (
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-[#081C15] py-3.5 rounded-xl font-bold text-sm transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading && <Loader2 size={16} className="animate-spin" />}
                {loading ? 'A enviar candidatura...' : 'Enviar candidatura'}
              </button>
            )}

            <p className="text-xs text-[#9DBFB2] text-center">
              Já tem conta?{' '}
              <Link to="/estafeta/login" className="text-white font-bold hover:underline">
                Entrar
              </Link>
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
