import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bike,
  CheckCircle2,
  Clock,
  CreditCard,
  Home,
  Loader2,
  LogOut,
  Package,
  Phone,
  ShieldCheck,
  Trash2,
  Truck,
  User,
  Wallet,
} from 'lucide-react';
import {
  estafetaApi,
  EstafetaPerfilCompleto,
  EstafetaRecarga,
  getEstafetaSessao,
} from '../../services/estafetaApi';
import { limparSessao } from '../../utils/session';

type Tab = 'inicio' | 'carteira' | 'conta';

export default function EstafetaPage() {
  const navigate = useNavigate();
  const sessao = getEstafetaSessao();
  const [tab, setTab] = useState<Tab>('inicio');
  const [perfil, setPerfil] = useState<EstafetaPerfilCompleto | null>(null);
  const [recargas, setRecargas] = useState<EstafetaRecarga[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  // Edição de contacto & veículo
  const [telefone, setTelefone] = useState('');
  const [tipoVeiculo, setTipoVeiculo] = useState<'moto' | 'carro' | 'bicicleta' | 'outro'>('moto');
  const [matricula, setMatricula] = useState('');
  const [marcaModelo, setMarcaModelo] = useState('');
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);

  // Recarga mínima 500 AOA
  const [valorRecarga, setValorRecarga] = useState('500');
  const [metodoRecarga, setMetodoRecarga] = useState<'transferencia' | 'multicaixa_express' | 'deposito'>('multicaixa_express');
  const [referenciaRecarga, setReferenciaRecarga] = useState('');
  const [enviandoRecarga, setEnviandoRecarga] = useState(false);

  // Deleção de conta
  const [deleteAberto, setDeleteAberto] = useState(false);
  const [senhaDelete, setSenhaDelete] = useState('');
  const [deletando, setDeletando] = useState(false);

  const carregarDados = useCallback(async () => {
    try {
      setLoading(true);
      setErro('');
      const [p, r] = await Promise.all([estafetaApi.getPerfil(), estafetaApi.getRecargas()]);
      setPerfil(p);
      setRecargas(r);
      setTelefone(p.telefone || '');
      setTipoVeiculo(p.tipo_veiculo || 'moto');
      setMatricula(p.matricula || '');
      setMarcaModelo(p.marca_modelo || '');
    } catch (err: any) {
      setErro(err.message || 'Erro ao carregar dados');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  const handleLogout = () => {
    limparSessao('estafeta');
    navigate('/estafeta/login', { replace: true });
  };

  const handleSalvarPerfil = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoPerfil(true);
    setErro('');
    setSucesso('');
    try {
      await estafetaApi.atualizarPerfil({
        telefone,
        tipo_veiculo: tipoVeiculo,
        matricula: matricula || null,
        marca_modelo: marcaModelo || null,
      });
      setSucesso('Contacto e veículo atualizados.');
      await carregarDados();
    } catch (err: any) {
      setErro(err.message || 'Erro ao atualizar dados');
    } finally {
      setSalvandoPerfil(false);
    }
  };

  const handleSolicitarRecarga = async (e: React.FormEvent) => {
    e.preventDefault();
    const valor = Number(valorRecarga);
    if (Number.isNaN(valor) || valor < 500) {
      setErro('O valor mínimo de recarga é 500 AOA.');
      return;
    }
    setEnviandoRecarga(true);
    setErro('');
    setSucesso('');
    try {
      await estafetaApi.solicitarRecarga({
        valor_aoa: valor,
        metodo: metodoRecarga,
        referencia: referenciaRecarga,
      });
      setSucesso('Pedido de recarga enviado. Aguarda confirmação do administrador.');
      setReferenciaRecarga('');
      await carregarDados();
    } catch (err: any) {
      setErro(err.message || 'Erro ao solicitar recarga');
    } finally {
      setEnviandoRecarga(false);
    }
  };

  const handleEliminarConta = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeletando(true);
    setErro('');
    try {
      await estafetaApi.eliminarConta(senhaDelete);
      limparSessao('estafeta');
      navigate('/estafeta/login', { replace: true });
    } catch (err: any) {
      setErro(err.message || 'Erro ao eliminar conta');
    } finally {
      setDeletando(false);
    }
  };

  const usuarioNome = perfil?.nome || sessao?.usuario.nome || 'Estafeta';

  return (
    <div className="min-h-screen bg-[#081C15] flex justify-center">
      <div className="w-full max-w-md min-h-screen bg-[#F4F6F5] flex flex-col relative pb-20">
        {/* App Header */}
        <header className="bg-[#0F2E23] text-white px-5 pt-5 pb-4 rounded-b-3xl shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                <Truck size={18} className="text-[#4ADE80]" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-[#9DBFB2] font-semibold uppercase tracking-wider">
                  cuida+ Estafetas
                </p>
                <h1 className="text-sm font-bold truncate">{usuarioNome}</h1>
              </div>
            </div>

            <span
              className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                perfil?.elegivel_chamadas
                  ? 'bg-emerald-500/20 text-[#4ADE80] border border-emerald-400/30'
                  : 'bg-white/10 text-[#C7DCD5]'
              }`}
            >
              {perfil?.elegivel_chamadas ? 'Apto' : 'Offline'}
            </span>
          </div>
        </header>

        {/* Conteúdo */}
        <main className="flex-1 px-4 py-4 space-y-3.5 overflow-y-auto">
          {erro && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl">
              {erro}
            </div>
          )}
          {sucesso && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs p-3 rounded-xl">
              {sucesso}
            </div>
          )}

          {loading ? (
            <div className="bg-white rounded-2xl p-8 flex items-center justify-center gap-2 text-sm text-gray-500 shadow-sm">
              <Loader2 size={18} className="animate-spin text-emerald-600" />
              A carregar...
            </div>
          ) : tab === 'inicio' ? (
            <>
              {perfil?.status_candidatura === 'pendente' && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-amber-800 font-bold text-sm">
                    <Clock size={16} />
                    Candidatura em revisão
                  </div>
                  <p className="text-xs text-amber-700 leading-relaxed">
                    Os documentos (BI/Passaporte e Livrete) estão em análise pelo administrador. Após aprovação poderá carregar saldo (mín. 500 AOA) para receber chamadas.
                  </p>
                </div>
              )}

              {perfil?.status_candidatura === 'rejeitada' && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-red-800 font-bold text-sm">
                    <AlertTriangle size={16} />
                    Candidatura rejeitada
                  </div>
                  <p className="text-xs text-red-700">
                    {perfil.motivo_rejeicao || 'Contacte o suporte para mais detalhes.'}
                  </p>
                </div>
              )}

              {perfil?.status_candidatura === 'aprovada' && (
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-emerald-700 font-bold text-sm">
                      <ShieldCheck size={17} />
                      Conta aprovada
                    </span>
                    <span className="text-xs font-bold text-gray-900">
                      {perfil.saldo_aoa.toLocaleString('pt-AO')} AOA
                    </span>
                  </div>
                  {!perfil.elegivel_chamadas && (
                    <button
                      type="button"
                      onClick={() => setTab('carteira')}
                      className="w-full text-left bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800"
                    >
                      Carregue no mínimo <strong>500 AOA</strong> na Carteira para começar a receber chamadas de clientes.
                    </button>
                  )}
                </div>
              )}

              <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  Entregas
                </p>
                <div className="flex items-center gap-3 text-sm text-gray-600 py-2">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                    <Package size={20} className="text-emerald-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">Sem entregas ativas</p>
                    <p className="text-xs text-gray-500">
                      Modo online e push de pedidos chegam na Fase 2.
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : tab === 'carteira' ? (
            <>
              <div className="bg-[#0F2E23] text-white rounded-2xl p-5 shadow-sm">
                <p className="text-xs text-[#9DBFB2] uppercase font-semibold">Saldo disponível</p>
                <p className="text-3xl font-extrabold mt-1">
                  {(perfil?.saldo_aoa ?? 0).toLocaleString('pt-AO')} AOA
                </p>
                <p className="text-xs text-[#C7DCD5] mt-2">
                  Mínimo obrigatório para chamadas de clientes: 500 AOA
                </p>
              </div>

              {perfil?.status_candidatura === 'aprovada' ? (
                <form
                  onSubmit={handleSolicitarRecarga}
                  className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-3"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Nova recarga (mín. 500 AOA)
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                        Valor (AOA)
                      </label>
                      <input
                        type="number"
                        min={500}
                        step={100}
                        value={valorRecarga}
                        onChange={(e) => setValorRecarga(e.target.value)}
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                        Método
                      </label>
                      <select
                        value={metodoRecarga}
                        onChange={(e) => setMetodoRecarga(e.target.value as any)}
                        className="w-full px-2.5 py-2.5 border border-gray-200 rounded-xl text-sm bg-white"
                      >
                        <option value="multicaixa_express">MCX Express</option>
                        <option value="transferencia">Transferência</option>
                        <option value="deposito">Depósito</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                      Referência / Comprovativo
                    </label>
                    <input
                      type="text"
                      value={referenciaRecarga}
                      onChange={(e) => setReferenciaRecarga(e.target.value)}
                      placeholder="Ex: MCX-849201"
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={enviandoRecarga}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {enviandoRecarga && <Loader2 size={14} className="animate-spin" />}
                    Enviar pedido de recarga
                  </button>
                </form>
              ) : (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-800">
                  As recargas ficam disponíveis assim que o administrador aprovar a sua candidatura.
                </div>
              )}

              {recargas.length > 0 && (
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                    <CreditCard size={13} /> Histórico de recargas
                  </p>
                  {recargas.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between text-xs py-2 border-b border-gray-50 last:border-0"
                    >
                      <div>
                        <p className="font-semibold text-gray-900">
                          {r.valor_aoa.toLocaleString('pt-AO')} AOA
                        </p>
                        <p className="text-[11px] text-gray-500">
                          {r.metodo} · {r.referencia || '—'}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                          r.status === 'confirmada'
                            ? 'bg-emerald-100 text-emerald-700'
                            : r.status === 'rejeitada'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <form
                onSubmit={handleSalvarPerfil}
                className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-3"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Contacto & Veículo
                </p>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                    Telemóvel (+244)
                  </label>
                  <div className="relative">
                    <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="tel"
                      value={telefone}
                      onChange={(e) => setTelefone(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                      Veículo
                    </label>
                    <select
                      value={tipoVeiculo}
                      onChange={(e) => setTipoVeiculo(e.target.value as any)}
                      className="w-full px-2.5 py-2.5 border border-gray-200 rounded-xl text-sm bg-white"
                    >
                      <option value="moto">Motorizada</option>
                      <option value="carro">Carro</option>
                      <option value="bicicleta">Bicicleta</option>
                      <option value="outro">Outro</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                      Matrícula
                    </label>
                    <input
                      type="text"
                      value={matricula}
                      onChange={(e) => setMatricula(e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                    Marca / Modelo
                  </label>
                  <div className="relative">
                    <Bike size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={marcaModelo}
                      onChange={(e) => setMarcaModelo(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                    />
                  </div>
                </div>
                <p className="flex items-center gap-1.5 text-xs text-emerald-700">
                  <CheckCircle2 size={14} /> BI/Passaporte e Livrete submetidos
                </p>
                <button
                  type="submit"
                  disabled={salvandoPerfil}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {salvandoPerfil && <Loader2 size={14} className="animate-spin" />}
                  Guardar alterações
                </button>
              </form>

              <button
                type="button"
                onClick={handleLogout}
                className="w-full bg-white border border-gray-200 text-gray-700 py-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm"
              >
                <LogOut size={15} />
                Terminar sessão
              </button>

              <div className="bg-white border border-red-100 rounded-2xl p-4 shadow-sm space-y-2.5">
                <button
                  type="button"
                  onClick={() => setDeleteAberto((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-bold text-red-600"
                >
                  <span className="flex items-center gap-2">
                    <Trash2 size={15} />
                    Eliminar minha conta
                  </span>
                  <span>{deleteAberto ? 'Fechar' : 'Abrir'}</span>
                </button>

                {deleteAberto && (
                  <form onSubmit={handleEliminarConta} className="pt-1 space-y-2.5">
                    <p className="text-xs text-gray-500">
                      Esta ação é permanente. Confirme a palavra-passe atual.
                    </p>
                    <input
                      type="password"
                      value={senhaDelete}
                      onChange={(e) => setSenhaDelete(e.target.value)}
                      placeholder="Palavra-passe atual"
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                      required
                    />
                    <button
                      type="submit"
                      disabled={deletando}
                      className="w-full bg-red-600 hover:bg-red-700 text-white py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {deletando && <Loader2 size={14} className="animate-spin" />}
                      Confirmar eliminação
                    </button>
                  </form>
                )}
              </div>
            </>
          )}
        </main>

        {/* Bottom Navigation Bar (Mobile App) */}
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-gray-200 px-6 py-2 flex items-center justify-around z-30">
          <button
            type="button"
            onClick={() => setTab('inicio')}
            className={`flex flex-col items-center gap-0.5 text-[11px] font-semibold py-1 px-3 rounded-xl transition-colors ${
              tab === 'inicio' ? 'text-emerald-700' : 'text-gray-400'
            }`}
          >
            <Home size={20} />
            Início
          </button>
          <button
            type="button"
            onClick={() => setTab('carteira')}
            className={`flex flex-col items-center gap-0.5 text-[11px] font-semibold py-1 px-3 rounded-xl transition-colors ${
              tab === 'carteira' ? 'text-emerald-700' : 'text-gray-400'
            }`}
          >
            <Wallet size={20} />
            Carteira
          </button>
          <button
            type="button"
            onClick={() => setTab('conta')}
            className={`flex flex-col items-center gap-0.5 text-[11px] font-semibold py-1 px-3 rounded-xl transition-colors ${
              tab === 'conta' ? 'text-emerald-700' : 'text-gray-400'
            }`}
          >
            <User size={20} />
            Conta
          </button>
        </nav>
      </div>
    </div>
  );
}
