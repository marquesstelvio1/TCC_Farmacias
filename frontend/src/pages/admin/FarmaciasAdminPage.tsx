import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Search,
  SlidersHorizontal,
  MoreHorizontal,
  Pencil,
  Trash2,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Loader2,
  MapPin,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { Pharmacy } from '../../services/adminApi';
import { adminApi } from '../../services/adminApi';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';

const POR_PAGINA = 7;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const LOCALIDADES = [
  'Luanda', 'Benguela', 'Lobito', 'Huambo', 'Lubango', 'Cabinda', 'Kuito',
  'Namibe', 'Uíge', 'Malanje', 'Saurimo', 'Dundo', 'Menongue', 'Sumbe', 'Ondjiva',
];

type Estado = 'ativa' | 'em_analise' | 'inativa';

const ESTADOS: Record<Estado, { label: string; dot: string; badge: string }> = {
  ativa: { label: 'Ativa', dot: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700' },
  em_analise: { label: 'Em análise', dot: 'bg-amber-500', badge: 'bg-amber-50 text-amber-700' },
  inativa: { label: 'Inativa', dot: 'bg-gray-400', badge: 'bg-gray-100 text-gray-600' },
};

const ABAS = [
  { id: 'todas', label: 'Todas' },
  { id: 'ativas', label: 'Ativas' },
  { id: 'em_analise', label: 'Em análise' },
  { id: 'inativas', label: 'Inativas' },
] as const;

type AbaId = (typeof ABAS)[number]['id'];

function estadoDe(f: Pharmacy): Estado {
  return (f.estado || (f.ativa ? 'ativa' : 'inativa')) as Estado;
}

function codigoFar(id: number): string {
  return `FAR-${String(id).padStart(4, '0')}`;
}

function formatarData(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.getDate()} ${MESES[d.getMonth()]}. ${d.getFullYear()}`;
}

/* ===== Formulário ===== */
interface FormState {
  nome: string;
  email: string;
  telefone: string;
  endereco: string;
  latitude?: number;
  longitude?: number;
}

const FORM_VAZIO: FormState = {
  nome: '',
  email: '',
  telefone: '',
  endereco: '',
};

function validarForm(f: FormState): string | null {
  if (!f.nome.trim()) return 'Nome é obrigatório';
  if (!f.email.trim()) return 'Email é obrigatório';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return 'Email inválido';
  if (!f.telefone.trim()) return 'Telefone é obrigatório';
  const tel = f.telefone.replace(/[\s()-]/g, '');
  if (!/^(\+?244)?9\d{8}$/.test(tel)) {
    return 'Telemóvel inválido (ex.: +244 923 000 000)';
  }
  if (!f.endereco.trim()) return 'Endereço é obrigatório';
  return null;
}

function deFarmacia(f: Pharmacy): FormState {
  return {
    nome: f.nome,
    email: f.email || '',
    telefone: f.telefone || '',
    endereco: `${f.rua}, ${f.numero} - ${f.bairro}, ${f.cidade}`,
  };
}

// Icone customizado para o marcador
const marcadorIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

function MapaSelecao({ onSelecionar }: { onSelecionar: (lat: number, lng: number) => void }) {
  const [posicao, setPosicao] = useState<[number, number] | null>(null);

  useMapEvents({
    click(e) {
      const { lat, lng } = e.latlng;
      setPosicao([lat, lng]);
      onSelecionar(lat, lng);
    },
  });

  return posicao ? <Marker position={posicao} icon={marcadorIcon} /> : null;
}

function Campo({
  label,
  value,
  onChange,
  placeholder,
  span2,
  list,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  span2?: boolean;
  list?: string;
  type?: string;
}) {
  return (
    <div className={span2 ? 'col-span-2' : ''}>
      <label className="block text-xs font-medium text-gray-500 mb-1">{label}</label>
      <input
        type={type}
        value={value}
        list={list}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
      />
    </div>
  );
}

/* ===== Página ===== */
export default function FarmaciasAdminPage() {
  const { token } = useAuth();
  const [farmacias, setFarmacias] = useState<Pharmacy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [aba, setAba] = useState<AbaId>('todas');
  const [busca, setBusca] = useState('');
  const [filtroLocalidade, setFiltroLocalidade] = useState('');
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [ordenacao, setOrdenacao] = useState<'atualizado' | 'nome'>('atualizado');

  const [menuId, setMenuId] = useState<number | null>(null);
  const [modal, setModal] = useState<{ modo: 'criar' } | { modo: 'editar'; farmacia: Pharmacy } | null>(null);
  const [form, setForm] = useState<FormState>(FORM_VAZIO);
  const [formErro, setFormErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [passo, setPasso] = useState<1 | 2>(1);
  const [posicao, setPosicao] = useState<[number, number] | null>(null);

  const carregar = async () => {
    if (!token) return;
    try {
      setError('');
      setFarmacias(await adminApi.getFarmacias(token));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    setPagina(1);
  }, [aba, busca, filtroLocalidade]);

  const contagens = useMemo(
    () => ({
      total: farmacias.length,
      ativas: farmacias.filter((f) => estadoDe(f) === 'ativa').length,
      emAnalise: farmacias.filter((f) => estadoDe(f) === 'em_analise').length,
    }),
    [farmacias]
  );

  const localidades = useMemo(
    () => [...new Set(farmacias.map((f) => f.cidade).filter(Boolean))].sort(),
    [farmacias]
  );

  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const lista = farmacias.filter((f) => {
      if (aba === 'ativas' && estadoDe(f) !== 'ativa') return false;
      if (aba === 'em_analise' && estadoDe(f) !== 'em_analise') return false;
      if (aba === 'inativas' && estadoDe(f) !== 'inativa') return false;
      if (filtroLocalidade && f.cidade !== filtroLocalidade) return false;
      if (!termo) return true;
      return [f.nome, f.cnpj, f.responsavel || '', f.cidade, f.bairro]
        .some((campo) => campo.toLowerCase().includes(termo));
    });
    if (ordenacao === 'nome') {
      lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    } else {
      lista.sort(
        (a, b) =>
          new Date(b.atualizado_em || b.criado_em).getTime() -
          new Date(a.atualizado_em || a.criado_em).getTime()
      );
    }
    return lista;
  }, [farmacias, aba, busca, filtroLocalidade, ordenacao]);

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const paginaSegura = Math.min(pagina, totalPaginas);
  const inicio = (paginaSegura - 1) * POR_PAGINA;
  const paginadas = filtradas.slice(inicio, inicio + POR_PAGINA);

  const paginas = useMemo(() => {
    const ps: (number | string)[] = [];
    if (totalPaginas <= 7) {
      for (let i = 1; i <= totalPaginas; i++) ps.push(i);
    } else {
      ps.push(1);
      const ini = Math.max(2, paginaSegura - 1);
      const fim = Math.min(totalPaginas - 1, paginaSegura + 1);
      if (ini > 2) ps.push('…');
      for (let i = ini; i <= fim; i++) ps.push(i);
      if (fim < totalPaginas - 1) ps.push('…');
      ps.push(totalPaginas);
    }
    return ps;
  }, [totalPaginas, paginaSegura]);

  const abrirCriar = () => {
    setForm(FORM_VAZIO);
    setFormErro('');
    setPasso(1);
    setPosicao(null);
    setModal({ modo: 'criar' });
  };

  const abrirEditar = (f: Pharmacy) => {
    setForm(deFarmacia(f));
    setFormErro('');
    setPasso(1);
    setPosicao(f.latitude && f.longitude ? [f.latitude, f.longitude] : null);
    setModal({ modo: 'editar', farmacia: f });
  };

  const submeter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !modal) return;
    const erro = validarForm(form);
    if (erro) {
      setFormErro(erro);
      return;
    }
    setFormErro('');
    setSalvando(true);
    try {
      const payload = {
        nome: form.nome.trim(),
        cidade: 'Luanda',
        bairro: form.endereco.split(',')[0]?.trim() || '',
        rua: form.endereco,
        numero: '1',
        cep: '',
        telefone: form.telefone.trim(),
        email: form.email.trim(),
        responsavel: '',
        latitude: form.latitude,
        longitude: form.longitude,
      };
      if (modal.modo === 'criar') {
        await adminApi.criarFarmacia(token, { ...payload, estado: 'em_analise' });
      } else {
        await adminApi.atualizarFarmacia(token, modal.farmacia.id, {
          ...payload,
          estado: estadoDe(modal.farmacia),
          ativa: estadoDe(modal.farmacia) === 'ativa',
        });
      }
      setModal(null);
      await carregar();
    } catch (err: any) {
      setFormErro(err.message || 'Erro ao guardar');
    } finally {
      setSalvando(false);
    }
  };

  const excluir = async (f: Pharmacy) => {
    if (!token) return;
    if (!confirm(`Pretende excluir a farmácia "${f.nome}"?`)) return;
    try {
      setError('');
      await adminApi.excluirFarmacia(token, f.id);
      await carregar();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const alternarOrdenacao = () => {
    setOrdenacao((o) => (o === 'nome' ? 'atualizado' : 'nome'));
  };

  const cards = [
    { label: 'Farmácias na rede', valor: contagens.total, destaque: true },
    { label: 'Ativas', valor: contagens.ativas, destaque: false },
    { label: 'Em análise', valor: contagens.emAnalise, destaque: false },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 md:py-8">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold tracking-widest text-emerald-600 uppercase mb-1">
            Gestão da plataforma
          </p>
          <h2 className="text-2xl md:text-3xl font-bold text-gray-900">Farmácias</h2>
          <p className="text-sm md:text-base text-gray-600 mt-1">
            Gere a rede de farmácias parceiras e acompanha as novas adesões.
          </p>
        </div>
        <button
          onClick={abrirCriar}
          className="flex items-center justify-center gap-2 bg-[#0F2E23] hover:bg-[#1E4D3B] text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors shrink-0 self-start"
        >
          <Plus size={16} />
          Nova farmácia
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg mb-5 text-sm">
          {error}
        </div>
      )}

      {loading && farmacias.length === 0 ? (
        <div className="text-center py-16">
          <Loader2 size={32} className="text-emerald-500 animate-spin mx-auto" />
          <p className="mt-3 text-sm text-gray-600">A carregar farmácias...</p>
        </div>
      ) : (
        <>
          {/* Cartões */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
            {cards.map((c) => (
              <div
                key={c.label}
                className={`rounded-xl p-5 border ${
                  c.destaque ? 'bg-[#EFF6F2] border-emerald-100' : 'bg-white border-gray-200'
                }`}
              >
                <p className="text-sm text-gray-600">{c.label}</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{c.valor}</p>
              </div>
            ))}
          </div>

          {/* Tabela */}
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            {/* Toolbar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4 pt-4 pb-3">
              <div className="flex items-center gap-1">
                {ABAS.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => setAba(a.id)}
                    className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                      aba === a.id
                        ? 'bg-emerald-50 text-emerald-700 font-medium'
                        : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Pesquisar..."
                    className="pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm w-40 sm:w-48 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>

                <div className="relative">
                  <button
                    onClick={() => setMostrarFiltros((v) => !v)}
                    className={`flex items-center gap-1.5 border rounded-lg px-3 py-2 text-sm transition-colors ${
                      filtroLocalidade
                        ? 'border-emerald-400 text-emerald-700 bg-emerald-50'
                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <SlidersHorizontal size={14} />
                    Filtros
                  </button>
                  {mostrarFiltros && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setMostrarFiltros(false)} />
                      <div className="absolute right-0 mt-2 w-56 bg-white border border-gray-200 rounded-xl shadow-lg p-3 z-20">
                        <p className="text-[10px] font-semibold tracking-widest text-gray-400 uppercase">
                          Localidade
                        </p>
                        <select
                          value={filtroLocalidade}
                          onChange={(e) => setFiltroLocalidade(e.target.value)}
                          className="mt-2 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                          <option value="">Todas as localidades</option>
                          {localidades.map((l) => (
                            <option key={l} value={l}>
                              {l}
                            </option>
                          ))}
                        </select>
                        {filtroLocalidade && (
                          <button
                            onClick={() => setFiltroLocalidade('')}
                            className="mt-2 text-xs text-emerald-700 hover:underline"
                          >
                            Limpar filtro
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Linhas */}
            {filtradas.length === 0 ? (
              <p className="text-center text-sm text-gray-500 py-12 border-t border-gray-100">
                {farmacias.length === 0
                  ? 'Ainda não há farmácias registadas.'
                  : 'Sem farmácias para este filtro.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50 border-t border-b border-gray-100">
                    <tr className="text-left text-xs text-gray-500">
                      <th
                        onClick={alternarOrdenacao}
                        className="px-5 py-3 font-medium cursor-pointer select-none hover:text-gray-700"
                      >
                        <span className="inline-flex items-center gap-1">
                          Farmácia
                          {ordenacao === 'nome' ? (
                            <ChevronUp size={13} className="text-emerald-600" />
                          ) : (
                            <ChevronUp size={13} className="opacity-30" />
                          )}
                        </span>
                      </th>
                      <th className="px-5 py-3 font-medium">Localidade</th>
                      <th className="px-5 py-3 font-medium">Responsável</th>
                      <th className="px-5 py-3 font-medium">Estado</th>
                      <th className="px-5 py-3 font-medium">Atualizado em</th>
                      <th className="px-5 py-3 w-12">
                        <span className="sr-only">Ações</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {paginadas.map((f) => {
                      const estado = ESTADOS[estadoDe(f)];
                      return (
                        <tr key={f.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-5 py-3.5">
                            <p className="font-medium text-gray-900">{f.nome}</p>
                            <p className="text-xs text-gray-400 mt-0.5">{codigoFar(f.id)}</p>
                          </td>
                          <td className="px-5 py-3.5 text-gray-700">{f.cidade}</td>
                          <td className="px-5 py-3.5 text-gray-700">{f.responsavel || '—'}</td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${estado.badge}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${estado.dot}`} />
                              {estado.label}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-gray-500">
                            {formatarData(f.atualizado_em || f.criado_em)}
                          </td>
                          <td className="px-5 py-3.5 relative text-right">
                            <button
                              onClick={() => setMenuId(menuId === f.id ? null : f.id)}
                              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600"
                              aria-label={`Ações de ${f.nome}`}
                            >
                              <MoreHorizontal size={16} />
                            </button>
                            {menuId === f.id && (
                              <>
                                <div
                                  className="fixed inset-0 z-10"
                                  onClick={() => setMenuId(null)}
                                />
                                <div className="absolute right-0 top-full mt-1 w-36 bg-white border border-gray-200 rounded-lg shadow-lg z-20 overflow-hidden text-left">
                                  <button
                                    onClick={() => {
                                      setMenuId(null);
                                      abrirEditar(f);
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                                  >
                                    <Pencil size={14} />
                                    Editar
                                  </button>
                                  <button
                                    onClick={() => {
                                      setMenuId(null);
                                      excluir(f);
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                                  >
                                    <Trash2 size={14} />
                                    Excluir
                                  </button>
                                </div>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Rodapé + paginação */}
            {filtradas.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 border-t border-gray-100 text-sm text-gray-500">
                <span>
                  A mostrar {inicio + 1}–{Math.min(inicio + POR_PAGINA, filtradas.length)} de{' '}
                  {filtradas.length} registos
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPagina((p) => Math.max(1, p - 1))}
                    disabled={paginaSegura <= 1}
                    className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40"
                    aria-label="Página anterior"
                  >
                    <ChevronLeft size={15} />
                  </button>
                  {paginas.map((p, i) =>
                    typeof p === 'string' ? (
                      <span key={`gap-${i}`} className="px-1 text-gray-400">
                        {p}
                      </span>
                    ) : (
                      <button
                        key={p}
                        onClick={() => setPagina(p)}
                        className={`min-w-[30px] h-[30px] rounded-lg text-sm border transition-colors ${
                          p === paginaSegura
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-medium'
                            : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        {p}
                      </button>
                    )
                  )}
                  <button
                    onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                    disabled={paginaSegura >= totalPaginas}
                    className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40"
                    aria-label="Página seguinte"
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Modal criar/editar */}
      {modal && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => !salvando && setModal(null)}
          />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 sticky top-0 bg-white">
              <h3 className="font-semibold text-gray-900">
                {modal.modo === 'criar' ? 'Nova farmácia' : `Editar ${modal.farmacia.nome}`}
              </h3>
              <button
                onClick={() => setModal(null)}
                disabled={salvando}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
                aria-label="Fechar"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={submeter} className="p-5 space-y-4">
              {formErro && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2 rounded-lg">
                  {formErro}
                </div>
              )}

              {passo === 1 && (
                <div className="space-y-4">
                  <Campo label="Nome da Farmácia" value={form.nome} onChange={(v) => setForm({ ...form, nome: v })} placeholder="Ex: Farmácia Central" span2 />
                  <Campo label="E-mail Comercial" value={form.email} onChange={(v) => setForm({ ...form, email: v })} placeholder="comercial@farmacia.com" type="email" span2 />
                  <Campo label="Telefone" value={form.telefone} onChange={(v) => setForm({ ...form, telefone: v })} placeholder="+244 923 000 000" span2 />
                  <Campo label="Endereço Completo" value={form.endereco} onChange={(v) => setForm({ ...form, endereco: v })} placeholder="Rua, número, bairro, cidade" span2 />

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => setPasso(2)}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F2E23] hover:bg-[#1E4D3B] text-white text-sm font-medium transition-colors"
                    >
                      Continuar
                    </button>
                  </div>
                </div>
              )}

              {passo === 2 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Localização da Farmácia</label>
                    <div className="relative">
                      <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Pesquise o endereço ou clique no mapa..."
                        className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

      <div className="aspect-video bg-gray-100 rounded-lg border border-gray-200 overflow-hidden">
        <MapContainer
          center={[-8.8383, 13.2343]}
          zoom={13}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapaSelecao onSelecionar={(lat, lng) => setPosicao([lat, lng])} />
        </MapContainer>
      </div>

      <p className="text-xs text-gray-500 flex items-center gap-1">
        <MapPin size={14} className="text-emerald-500" />
        {posicao ? `Localização selecionada: ${posicao[0].toFixed(6)}, ${posicao[1].toFixed(6)}` : 'Clique no mapa para marcar a localização'}
      </p>

                  <div className="flex justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => setPasso(1)}
                      className="px-4 py-2.5 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      Voltar
                    </button>
                    <button
                      type="submit"
                      disabled={salvando}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F2E23] hover:bg-[#1E4D3B] text-white text-sm font-medium disabled:opacity-50 transition-colors"
                    >
                      {salvando && <Loader2 size={15} className="animate-spin" />}
                      {modal.modo === 'criar' ? 'Criar farmácia' : 'Guardar alterações'}
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
