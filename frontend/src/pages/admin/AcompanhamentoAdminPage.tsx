import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Plus,
  ArrowUp,
  ArrowRight,
  MessageSquare,
  ShieldCheck,
  Loader2,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { ChatMessage, DashboardStats } from '../../services/adminApi';
import { adminApi } from '../../services/adminApi';

/* ===== Modelo local de conversas (persistidas no navegador) ===== */
interface Mensagem {
  role: 'user' | 'assistant';
  content: string;
  hora: string;
}

interface Conversa {
  id: string;
  titulo: string;
  criadoEm: number;
  atualizadoEm: number;
  mensagens: Mensagem[];
}

const CHAVE_STORAGE_BASE = 'admin_conversas_ia';
const MAX_MENSAGEM_CHARS = 2000;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SUGESTOES_DEFAULT = ['Como estão as encomendas hoje?', 'Quais farmácias precisam de atenção?', 'Qual o status dos estafetas?'];
const FONTES = ['Encomendas', 'Farmácias', 'Estafetas'];

function obterChaveStorage(usuarioId?: string | number): string {
  return usuarioId ? `${CHAVE_STORAGE_BASE}_${usuarioId}` : CHAVE_STORAGE_BASE;
}

function criarConversa(): Conversa {
  const agora = Date.now();
  return {
    id: `conv-${agora}-${Math.random().toString(36).slice(2, 7)}`,
    titulo: 'Nova conversa',
    criadoEm: agora,
    atualizadoEm: agora,
    mensagens: [],
  };
}

function conversaValida(item: unknown): item is Conversa {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    c.id.length > 0 &&
    typeof c.titulo === 'string' &&
    typeof c.criadoEm === 'number' &&
    typeof c.atualizadoEm === 'number' &&
    Array.isArray(c.mensagens) &&
    c.mensagens.every(
      (m) =>
        m &&
        typeof m === 'object' &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        typeof m.hora === 'string'
    )
  );
}

function carregarConversas(chave: string): Conversa[] {
  try {
    const guardado = localStorage.getItem(chave);
    if (guardado) {
      const dados = JSON.parse(guardado);
      if (Array.isArray(dados)) {
        const validas = dados.filter(conversaValida).slice(0, 20);
        if (validas.length > 0) return validas;
      }
    }
  } catch {
    // storage corrompido — começa com uma conversa nova
  }
  return [criarConversa()];
}

function formatarHora(ts: number): string {
  return new Date(ts).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
}

function formatarQuando(ts: number): string {
  const d = new Date(ts);
  const hoje = new Date();
  const ontem = new Date(hoje);
  ontem.setDate(hoje.getDate() - 1);
  const hora = formatarHora(ts);
  if (d.toDateString() === hoje.toDateString()) return `Hoje, ${hora}`;
  if (d.toDateString() === ontem.toDateString()) return `Ontem, ${hora}`;
  return `${d.getDate()} ${MESES[d.getMonth()]}, ${hora}`;
}

function formatarData(ts: number): string {
  const d = new Date(ts);
  return `${d.getDate()} ${MESES[d.getMonth()]}. ${d.getFullYear()}`;
}

/* ===== Renderizador leve de markdown (sem innerHTML) ===== */
type Bloco =
  | { tipo: 'paragrafo'; texto: string }
  | { tipo: 'titulo'; texto: string }
  | { tipo: 'lista'; itens: string[] }
  | { tipo: 'caixa'; titulo: string; itens: string[] };

function parseBlocos(texto: string): Bloco[] {
  const blocos: Bloco[] = [];
  let paragrafo: string[] = [];
  let lista: string[] = [];
  let tituloPendente: string | null = null;
  let caixa: { titulo: string; itens: string[] } | null = null;

  const fecharParagrafo = () => {
    if (paragrafo.length) {
      blocos.push({ tipo: 'paragrafo', texto: paragrafo.join(' ') });
      paragrafo = [];
    }
  };
  const fecharLista = () => {
    if (lista.length) {
      blocos.push({ tipo: 'lista', itens: lista });
      lista = [];
    }
  };
  const fecharCaixa = () => {
    if (caixa) {
      blocos.push({ tipo: 'caixa', ...caixa });
      caixa = null;
    }
  };
  const fecharTitulo = () => {
    if (tituloPendente) {
      blocos.push({ tipo: 'titulo', texto: tituloPendente });
      tituloPendente = null;
    }
  };

  for (const linhaBruta of texto.split('\n')) {
    const linha = linhaBruta.trim();
    if (!linha) {
      fecharParagrafo();
      fecharLista();
      fecharCaixa();
      fecharTitulo();
      continue;
    }

    const item = linha.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (item) {
      fecharParagrafo();
      if (tituloPendente) {
        caixa = { titulo: tituloPendente, itens: [] };
        tituloPendente = null;
      }
      if (caixa) caixa.itens.push(item[1]);
      else lista.push(item[1]);
      continue;
    }

    const cabecalho = linha.match(/^#{1,6}\s*(.+)$/) || linha.match(/^\*\*(.+?)\*\*$/);
    if (cabecalho) {
      fecharParagrafo();
      fecharLista();
      fecharCaixa();
      tituloPendente = cabecalho[1].trim();
      continue;
    }

    fecharLista();
    fecharCaixa();
    fecharTitulo();
    paragrafo.push(linha);
  }

  fecharParagrafo();
  fecharLista();
  fecharCaixa();
  fecharTitulo();
  return blocos;
}

function comNegrito(texto: string): React.ReactNode {
  const partes = texto.split(/(\*\*[^*]+\*\*)/g);
  return partes.map((parte, i) =>
    parte.startsWith('**') && parte.endsWith('**') && parte.length > 4 ? (
      <strong key={i} className="font-semibold text-gray-900">
        {parte.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={i}>{parte}</React.Fragment>
    )
  );
}

function ConteudoMarkdown({ texto }: { texto: string }) {
  return (
    <>
      {parseBlocos(texto).map((bloco, i) => {
        if (bloco.tipo === 'paragrafo') {
          return (
            <p key={i} className="whitespace-pre-wrap">
              {comNegrito(bloco.texto)}
            </p>
          );
        }
        if (bloco.tipo === 'titulo') {
          return (
            <p key={i} className="font-semibold text-gray-900">
              {comNegrito(bloco.texto)}
            </p>
          );
        }
        if (bloco.tipo === 'lista') {
          return (
            <ul key={i} className="list-disc pl-5 space-y-1">
              {bloco.itens.map((item, j) => (
                <li key={j}>{comNegrito(item)}</li>
              ))}
            </ul>
          );
        }
        return (
          <div key={i} className="rounded-lg border border-teal-100 bg-[#F1F6F8] p-3.5">
            <p className="text-sm font-semibold text-gray-900 mb-1.5">{comNegrito(bloco.titulo)}</p>
            <ul className="list-disc pl-4 space-y-1 text-[13px] text-gray-700">
              {bloco.itens.map((item, j) => (
                <li key={j}>{comNegrito(item)}</li>
              ))}
            </ul>
          </div>
        );
      })}
    </>
  );
}

function AvatarAyla({ tamanho = 'sm' }: { tamanho?: 'sm' | 'md' | 'lg' }) {
  const dimensao =
    tamanho === 'lg' ? 'w-12 h-12 text-base' : tamanho === 'md' ? 'w-9 h-9 text-sm' : 'w-8 h-8 text-xs';
  return (
    <div
      className={`${dimensao} rounded-full bg-[#0B2D39] text-teal-300 border border-[#154A5C] font-bold flex items-center justify-center shrink-0 select-none relative`}
      aria-hidden="true"
    >
      A
      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-teal-500 ring-2 ring-white" />
    </div>
  );
}

/* ===== Página ===== */
export default function AcompanhamentoAdminPage() {
  const { token, usuario } = useAuth();
  const chaveStorage = obterChaveStorage(usuario?.id);
  const [conversas, setConversas] = useState<Conversa[]>(() => carregarConversas(chaveStorage));
  const [ativaId, setAtivaId] = useState<string>(() => conversas[0].id);
  const [input, setInput] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erroChat, setErroChat] = useState('');
  const [sinais, setSinais] = useState<DashboardStats['requerAtencao'] | null>(null);
  const [analiseEm, setAnaliseEm] = useState<number | null>(null);
  const [sugestoes, setSugestoes] = useState<string[]>(SUGESTOES_DEFAULT);
  const scrollRef = useRef<HTMLDivElement>(null);

  const ativa = conversas.find((c) => c.id === ativaId) || conversas[0];
  const nomeEquipa = usuario?.nome ? `Equipa ${usuario.nome}` : 'Equipa Cuida+';

  // Recarregar conversas se o utilizador autenticado mudar
  useEffect(() => {
    const carregadas = carregarConversas(chaveStorage);
    setConversas(carregadas);
    setAtivaId(carregadas[0].id);
  }, [chaveStorage]);

  // Persistir conversas
  useEffect(() => {
    try {
      localStorage.setItem(chaveStorage, JSON.stringify(conversas.slice(0, 20)));
    } catch {
      // sem storage — segue sem persistir
    }
  }, [conversas, chaveStorage]);

  // Sinais para rever (pendências do dashboard)
  useEffect(() => {
    if (!token) return;
    let ativo = true;
    adminApi
      .getDashboard(token)
      .then((stats) => {
        if (!ativo) return;
        setSinais(stats.requerAtencao);
        setAnaliseEm(Date.now());
      })
      .catch(() => {
        if (ativo) setSinais(null);
      });
    return () => {
      ativo = false;
    };
  }, [token]);

  // Carregar sugestões dinâmicas com IA
  useEffect(() => {
    if (!token) return;
    let ativo = true;
    adminApi
      .getSugestoesPerguntas(token)
      .then((sugestoes) => {
        if (!ativo) return;
        if (Array.isArray(sugestoes) && sugestoes.length > 0) {
          setSugestoes(sugestoes);
        }
      })
      .catch(() => {
        if (ativo) setSugestoes(SUGESTOES_DEFAULT);
      });
    return () => {
      ativo = false;
    };
  }, [token, ativaId]);

  // Rolar para o fim quando chegam mensagens
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [ativa?.mensagens, enviando]);

  const criarNovaConversa = () => {
    const conv = criarConversa();
    setConversas((prev) => [conv, ...prev].slice(0, 20));
    setAtivaId(conv.id);
    setInput('');
    setErroChat('');
  };

  const removerConversa = (id: string) => {
    setConversas((prev) => {
      const restantes = prev.filter((c) => c.id !== id);
      const lista = restantes.length > 0 ? restantes : [criarConversa()];
      if (id === ativa.id) {
        setAtivaId(lista[0].id);
      }
      return lista;
    });
  };

  const enviar = async (textoBruto?: string) => {
    const texto = (textoBruto ?? input).trim();
    if (!token || !texto || enviando) return;
    if (texto.length > MAX_MENSAGEM_CHARS) {
      setErroChat(`A mensagem não pode exceder ${MAX_MENSAGEM_CHARS} caracteres.`);
      return;
    }

    const convId = ativa.id;
    const agora = Date.now();
    const msgUtilizador: Mensagem = { role: 'user', content: texto, hora: formatarHora(agora) };
    const historico: ChatMessage[] = ativa.mensagens
      .slice(-20)
      .map((m) => ({ role: m.role, content: m.content }));

    setErroChat('');
    setInput('');
    setConversas((prev) =>
      prev.map((c) =>
        c.id === convId
          ? {
              ...c,
              titulo:
                c.titulo === 'Nova conversa'
                  ? texto.length > 40
                    ? `${texto.slice(0, 40)}…`
                    : texto
                  : c.titulo,
              atualizadoEm: agora,
              mensagens: [...c.mensagens, msgUtilizador],
            }
          : c
      )
    );

    try {
      setEnviando(true);
      const resposta = await adminApi.chatAcompanhamento(token, texto, historico);
      setConversas((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                atualizadoEm: Date.now(),
                mensagens: [
                  ...c.mensagens,
                  { role: 'assistant', content: resposta, hora: formatarHora(Date.now()) },
                ],
              }
            : c
        )
      );
    } catch (err: any) {
      setErroChat(err.message || 'Erro ao enviar mensagem');
      // desfazer a mensagem otimista e restaurar apenas se o campo estiver vazio
      setConversas((prev) =>
        prev.map((c) =>
          c.id === convId && c.mensagens[c.mensagens.length - 1]?.role === 'user'
            ? { ...c, mensagens: c.mensagens.slice(0, -1) }
            : c
        )
      );
      setInput((atual) => (atual.trim() ? atual : texto));
    } finally {
      setEnviando(false);
    }
  };

  const recentes = [...conversas].sort((a, b) => b.atualizadoEm - a.atualizadoEm).slice(0, 6);
  const valorSinal = (n: number | null | undefined) =>
    n === null || n === undefined ? '—' : String(n).padStart(2, '0');

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 md:py-8">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold tracking-widest text-teal-700 uppercase mb-1">
            Acompanhamento operacional
          </p>
          <h2 className="text-2xl md:text-3xl font-bold text-gray-900">Ayla · Operações Cuida+</h2>
          <p className="text-sm md:text-base text-gray-600 mt-1">
            Faz perguntas sobre a operação e revê os sinais identificados pela Ayla.
          </p>
        </div>
        <button
          type="button"
          onClick={criarNovaConversa}
          className="flex items-center justify-center gap-2 bg-[#0B2D39] hover:bg-[#154A5C] text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors shrink-0 self-start"
        >
          <Plus size={16} />
          Nova conversa
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* ===== Coluna do chat ===== */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 flex flex-col h-[70vh] min-h-[440px] lg:h-[calc(100vh-14rem)] lg:min-h-[460px] overflow-hidden">
          {/* Cabeçalho da conversa */}
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-100 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <AvatarAyla tamanho="md" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate">{ativa.titulo}</p>
                <p className="text-xs text-gray-500">Ayla · {formatarData(ativa.criadoEm)}</p>
              </div>
            </div>
            <span className="text-[11px] font-medium text-teal-700 bg-teal-50 border border-teal-100 rounded-full px-2.5 py-1 shrink-0">
              Só leitura
            </span>
          </div>

          {/* Mensagens */}
          <div ref={scrollRef} aria-live="polite" className="flex-1 overflow-y-auto px-5 py-5">
            {ativa.mensagens.length === 0 && !enviando && (
              <div className="h-full flex flex-col items-center justify-center text-center px-6">
                <div className="mb-3">
                  <AvatarAyla tamanho="lg" />
                </div>
                <p className="text-base font-semibold text-gray-900">Olá, sou a Ayla</p>
                <p className="text-sm text-gray-500 mt-1 max-w-sm">
                  Acompanha encomendas, farmácias e estafetas com consultas rápidas às operações.
                </p>
              </div>
            )}

            <div className="space-y-5">
              {ativa.mensagens.map((msg, i) =>
                msg.role === 'user' ? (
                  <div key={i} className="flex flex-col items-end">
                    <span className="text-[11px] text-gray-500 mb-1">
                      {nomeEquipa} · {msg.hora}
                    </span>
                    <div className="max-w-[85%] bg-[#0F4C5C] text-white text-sm rounded-2xl rounded-tr-sm px-4 py-3 whitespace-pre-wrap break-words">
                      {msg.content}
                    </div>
                  </div>
                ) : (
                  <div key={i} className="flex gap-3">
                    <div className="mt-5">
                      <AvatarAyla tamanho="sm" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-[11px] text-gray-500">Ayla · Operações Cuida+ · {msg.hora}</span>
                      <div className="mt-1.5 text-sm text-gray-700 leading-relaxed space-y-2.5">
                        <ConteudoMarkdown texto={msg.content} />
                      </div>
                      <div className="flex items-center flex-wrap gap-1.5 mt-3 text-[11px] text-gray-500">
                        <span>Fontes:</span>
                        {FONTES.map((f) => (
                          <span
                            key={f}
                            className="px-2 py-0.5 rounded-full bg-gray-50 border border-gray-200 text-gray-600"
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )
              )}

              {enviando && (
                <div className="flex gap-3">
                  <div className="mt-5">
                    <AvatarAyla tamanho="sm" />
                  </div>
                  <div className="mt-5">
                    <span className="block text-[11px] text-gray-500 mb-1">Ayla está a analisar…</span>
                    <div className="inline-flex bg-gray-100 rounded-2xl px-4 py-3.5 items-center gap-1.5">
                      {[0, 1, 2].map((i) => (
                        <span
                          key={i}
                          className="w-1.5 h-1.5 rounded-full bg-gray-500 animate-bounce"
                          style={{ animationDelay: `${i * 150}ms` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Continua a conversa */}
          <div className="px-5 pt-3 pb-1 border-t border-gray-100 shrink-0">
            <p className="text-[10px] font-semibold tracking-widest text-gray-500 uppercase mb-2">
              Sugestões para a Ayla
            </p>
            <div className="flex flex-wrap gap-2">
              {sugestoes.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => enviar(s)}
                  disabled={enviando}
                  className="flex items-center gap-1.5 text-xs border border-gray-200 rounded-lg px-3 py-2 text-gray-700 hover:border-emerald-400 hover:text-emerald-700 hover:bg-emerald-50/50 disabled:opacity-50 transition-colors"
                >
                  {s}
                  <ArrowRight size={13} />
                </button>
              ))}
            </div>
          </div>

          {/* Input */}
          <div className="px-5 pt-2 pb-4 shrink-0">
            {erroChat && (
              <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2 rounded-lg mb-2">
                {erroChat}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                enviar();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={input}
                maxLength={MAX_MENSAGEM_CHARS}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (erroChat) setErroChat('');
                }}
                placeholder="Escreve uma pergunta para a Ayla sobre as operações..."
                aria-label="Mensagem para a Ayla"
                className="flex-1 min-w-0 border border-gray-200 rounded-lg px-4 py-3 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 placeholder:text-gray-400"
              />
              <button
                type="submit"
                disabled={enviando || !input.trim()}
                className="flex items-center gap-2 bg-[#0B2D39] hover:bg-[#154A5C] text-white px-5 py-3 rounded-lg text-sm font-medium disabled:opacity-50 transition-colors shrink-0"
              >
                {enviando ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <ArrowUp size={16} />
                )}
                Enviar
              </button>
            </form>
            <p className="flex items-start gap-1.5 text-[11px] text-gray-500 mt-2">
              <ShieldCheck size={13} className="mt-px shrink-0" />
              Não partilhes dados pessoais ou de saúde. Confirma as respostas da Ayla antes de agir.
            </p>
          </div>
        </div>

        {/* ===== Sidebar ===== */}
        <div className="space-y-5">
          {/* Acompanhamento pela Ayla (card escuro) */}
          <div className="bg-[#0B2D39] rounded-xl p-5 text-white">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="w-8 h-8 rounded-lg bg-[#154A5C] flex items-center justify-center shrink-0">
                <Activity size={16} className="text-teal-300" />
              </div>
              <h3 className="text-sm font-semibold">Acompanhamento pela Ayla</h3>
            </div>
            <p className="text-xs text-cyan-100/75 leading-relaxed">
              Destaca pendências para a equipa rever. Não altera registos nem toma decisões.
            </p>

            <p className="text-[10px] font-semibold tracking-widest text-cyan-200/60 uppercase mt-5 mb-1">
              Sinais para rever
            </p>
            <Link
              to="/admin/farmacias"
              className="flex items-center justify-between py-2.5 border-t border-[#144354] group"
            >
              <span className="text-sm text-cyan-100/80 group-hover:text-white transition-colors">
                Adesões de farmácias
              </span>
              <span className="text-sm font-bold text-white tabular-nums">
                {valorSinal(sinais?.adesoesFarmacias)}
              </span>
            </Link>
            <Link
              to="/admin/usuarios"
              className="flex items-center justify-between py-2.5 border-t border-[#144354] group"
            >
              <span className="text-sm text-cyan-100/80 group-hover:text-white transition-colors">
                Inscrições de estafetas
              </span>
              <span className="text-sm font-bold text-white tabular-nums">
                {valorSinal(sinais?.estafetasAnalise)}
              </span>
            </Link>
            <p className="text-xs text-cyan-200/60 mt-3">
              {analiseEm
                ? `Última análise: hoje, ${formatarHora(analiseEm)}`
                : 'Última análise: —'}
            </p>
          </div>

          {/* Conversas recentes */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-2 mb-3">
              <MessageSquare size={15} className="text-gray-500" />
              <h3 className="text-sm font-semibold text-gray-900">Conversas recentes</h3>
            </div>
            <div className="space-y-1.5">
              {recentes.map((c) => {
                const ativaAgora = c.id === ativa.id;
                return (
                  <div
                    key={c.id}
                    className={`flex items-center gap-1 rounded-lg border transition-colors ${
                      ativaAgora
                        ? 'bg-emerald-50 border-emerald-100'
                        : 'bg-white border-transparent hover:bg-gray-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setAtivaId(c.id)}
                      className="flex-1 min-w-0 flex items-center gap-2 px-3 py-2.5 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm truncate ${
                            ativaAgora ? 'text-emerald-800 font-medium' : 'text-gray-700'
                          }`}
                        >
                          {c.titulo}
                        </p>
                        <p className="text-xs text-gray-500">{formatarQuando(c.atualizadoEm)}</p>
                      </div>
                      {ativaAgora && <ArrowRight size={15} className="text-emerald-600 shrink-0" />}
                    </button>
                    {conversas.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removerConversa(c.id)}
                        aria-label={`Apagar conversa ${c.titulo}`}
                        className="p-2 mr-1 text-gray-400 hover:text-red-600 rounded transition-colors shrink-0"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Acesso aos dados */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-2 mb-1.5">
              <ShieldCheck size={15} className="text-emerald-600" />
              <h3 className="text-sm font-semibold text-gray-900">Acesso aos dados</h3>
            </div>
            <p className="text-xs text-gray-500 leading-relaxed">
              A Ayla consulta apenas as áreas a que já tens acesso no painel.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
