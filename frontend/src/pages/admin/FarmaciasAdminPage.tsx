import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Search,
  SlidersHorizontal,
  MoreHorizontal,
  Pencil,
  Trash2,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  X,
  Loader2,
  MapPin,
  Copy,
  Check,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { Pharmacy } from '../../services/adminApi';
import { adminApi } from '../../services/adminApi';
import { FarmaciasSkeleton } from '../../components/Skeleton';
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';

const POR_PAGINA = 7;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const LOCALIDADES = [
  'Luanda', 'Benguela', 'Lobito', 'Huambo', 'Lubango', 'Cabinda', 'Kuito',
  'Namibe', 'Uíge', 'Malanje', 'Saurimo', 'Dundo', 'Menongue', 'Sumbe', 'Ondjiva',
];

type Estado = 'ativa' | 'inativa';

const ESTADOS: Record<Estado, { label: string; dot: string; badge: string }> = {
  ativa: { label: 'Ativa', dot: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700' },
  inativa: { label: 'Suspensa', dot: 'bg-red-500', badge: 'bg-red-50 text-red-700' },
};

const ABAS = [
  { id: 'todas', label: 'Todas' },
  { id: 'ativas', label: 'Ativas' },
  { id: 'suspensas', label: 'Suspensas' },
] as const;

type AbaId = (typeof ABAS)[number]['id'];

function estadoDe(f: Pharmacy): Estado {
  if (f.estado === 'ativa' || (f.estado !== 'inativa' && f.ativa)) return 'ativa';
  return 'inativa';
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
  nif: string;
  cidade: string;
  email: string;
  telefone: string;
  endereco: string;
  latitude?: number;
  longitude?: number;
}

const FORM_VAZIO: FormState = {
  nome: '',
  nif: '',
  cidade: 'Luanda',
  email: '',
  telefone: '',
  endereco: '',
};

function validarPasso1(f: FormState): string | null {
  if (!f.nome.trim()) return 'Nome é obrigatório';
  const nifLimpo = f.nif.replace(/\D/g, '');
  if (nifLimpo.length !== 10) return 'NIF deve ter 10 dígitos';
  if (!f.cidade.trim()) return 'Localidade é obrigatória';
  if (!f.email.trim()) return 'E-mail é obrigatório';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return 'E-mail inválido';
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
    nif: f.cnpj || '',
    cidade: f.cidade || 'Luanda',
    email: f.email || '',
    telefone: f.telefone || '',
    endereco: [f.rua, f.numero, f.bairro].filter(Boolean).join(', '),
    latitude: f.latitude ?? undefined,
    longitude: f.longitude ?? undefined,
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

function MapaSelecao({
  posicao,
  raioMetros,
  onSelecionar,
}: {
  posicao: [number, number] | null;
  raioMetros: number;
  onSelecionar: (lat: number, lng: number) => void;
}) {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 120);
    return () => clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    if (posicao) {
      map.setView(posicao, Math.max(map.getZoom(), 14));
    }
  }, [map, posicao]);

  useMapEvents({
    click(e) {
      onSelecionar(e.latlng.lat, e.latlng.lng);
    },
  });

  if (!posicao) return null;

  return (
    <>
      <Circle
        center={posicao}
        radius={raioMetros}
        pathOptions={{
          color: '#16A34A',
          fillColor: '#22C55E',
          fillOpacity: 0.16,
          weight: 2,
        }}
      />
      <Marker position={posicao} icon={marcadorIcon} />
    </>
  );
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
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [modal, setModal] = useState<{ modo: 'criar' } | { modo: 'editar'; farmacia: Pharmacy } | null>(null);
  const [form, setForm] = useState<FormState>(FORM_VAZIO);
  const [formErro, setFormErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [posicao, setPosicao] = useState<[number, number] | null>(null);
  const [raioMetros, setRaioMetros] = useState(1000);
  const [areaReconhecida, setAreaReconhecida] = useState('');
  const [reconhecendoArea, setReconhecendoArea] = useState(false);
  const [buscaMapa, setBuscaMapa] = useState('');
  const [buscandoMapa, setBuscandoMapa] = useState(false);
  const [sugestoesMapa, setSugestoesMapa] = useState<
    { place_id: number; display_name: string; lat: string; lon: string; address?: Record<string, string> }[]
  >([]);
  const [mostrarSugestoes, setMostrarSugestoes] = useState(false);
  const [credenciaisGeradas, setCredenciaisGeradas] = useState<{
    nomeFarmacia: string;
    email: string;
    senhaTemporaria: string;
  } | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [verCredenciaisModal, setVerCredenciaisModal] = useState<Pharmacy | null>(null);
  const [senhaVerificacao, setSenhaVerificacao] = useState('');
  const [regenerarSenha, setRegenerarSenha] = useState(false);
  const [verificandoCredenciais, setVerificandoCredenciais] = useState(false);
  const [erroVerificacao, setErroVerificacao] = useState('');
  const [credenciaisConsultadas, setCredenciaisConsultadas] = useState<{
    nomeFarmacia: string;
    email: string;
    contaAtiva: boolean;
    senhaTemporaria?: string;
  } | null>(null);
  const [copiadoConsulta, setCopiadoConsulta] = useState(false);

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

  // Autocomplete de moradas/zonas no mapa (debounced)
  useEffect(() => {
    const termo = buscaMapa.trim();
    if (!modal || termo.length < 3) {
      setSugestoesMapa([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&countrycodes=ao&q=${encodeURIComponent(termo)}`,
          { signal: controller.signal }
        );
        const dados = await res.json();
        if (Array.isArray(dados)) {
          setSugestoesMapa(dados);
          setMostrarSugestoes(true);
        }
      } catch {
        // abortado ou falha de rede
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [buscaMapa, modal]);

  const contagens = useMemo(
    () => ({
      total: farmacias.length,
      ativas: farmacias.filter((f) => estadoDe(f) === 'ativa').length,
      suspensas: farmacias.filter((f) => estadoDe(f) === 'inativa').length,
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
      if (aba === 'suspensas' && estadoDe(f) !== 'inativa') return false;
      if (filtroLocalidade && f.cidade !== filtroLocalidade) return false;
      if (!termo) return true;
      return [f.nome, f.cnpj, f.cidade, f.bairro]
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
    setPosicao(null);
    setRaioMetros(1000);
    setAreaReconhecida('');
    setBuscaMapa('');
    setSugestoesMapa([]);
    setMostrarSugestoes(false);
    setModal({ modo: 'criar' });
  };

  const abrirEditar = (f: Pharmacy) => {
    setForm(deFarmacia(f));
    setFormErro('');
    setPosicao(
      typeof f.latitude === 'number' && typeof f.longitude === 'number'
        ? [f.latitude, f.longitude]
        : null
    );
    setRaioMetros(1000);
    setAreaReconhecida('');
    setBuscaMapa('');
    setSugestoesMapa([]);
    setMostrarSugestoes(false);
    setModal({ modo: 'editar', farmacia: f });
  };

  const aplicarEnderecoReconhecido = (
    addr: Record<string, string> | undefined,
    displayName?: string
  ) => {
    const a = addr || {};
    const bairro = a.suburb || a.neighbourhood || a.city_district || a.quarter || '';
    const cidade = a.city || a.town || a.municipality || a.state || '';
    const rua = [a.road, a.house_number].filter(Boolean).join(', ');
    const resumo = [bairro, cidade].filter(Boolean).join(', ') || displayName || '';

    setAreaReconhecida(resumo);
    setForm((prev) => ({
      ...prev,
      cidade: cidade || prev.cidade,
      endereco: prev.endereco.trim() ? prev.endereco : [rua, bairro].filter(Boolean).join(', '),
    }));
  };

  const selecionarSugestaoMapa = (item: {
    display_name: string;
    lat: string;
    lon: string;
    address?: Record<string, string>;
  }) => {
    const lat = parseFloat(item.lat);
    const lng = parseFloat(item.lon);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;
    setBuscaMapa(item.display_name.split(',').slice(0, 2).join(',').trim());
    setMostrarSugestoes(false);
    selecionarCoordenadas(lat, lng, false);
    aplicarEnderecoReconhecido(item.address, item.display_name);
  };

  const reconhecerArea = async (lat: number, lng: number) => {
    setReconhecendoArea(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`
      );
      const dados = await res.json();
      const addr = dados?.address || {};
      const bairro = addr.suburb || addr.neighbourhood || addr.city_district || addr.quarter || '';
      const cidade = addr.city || addr.town || addr.municipality || addr.state || '';
      const rua = [addr.road, addr.house_number].filter(Boolean).join(', ');
      const resumoArea = [bairro, cidade].filter(Boolean).join(', ') || dados?.display_name || '';

      setAreaReconhecida(resumoArea);
      setForm((prev) => ({
        ...prev,
        cidade: cidade || prev.cidade,
        endereco: prev.endereco.trim() ? prev.endereco : [rua, bairro].filter(Boolean).join(', '),
      }));
    } catch {
      setAreaReconhecida('');
    } finally {
      setReconhecendoArea(false);
    }
  };

  const selecionarCoordenadas = (lat: number, lng: number, buscarArea = true) => {
    const latRound = Number(lat.toFixed(6));
    const lngRound = Number(lng.toFixed(6));
    setPosicao([latRound, lngRound]);
    setForm((prev) => ({ ...prev, latitude: latRound, longitude: lngRound }));
    if (buscarArea) {
      void reconhecerArea(latRound, lngRound);
    }
  };

  const pesquisarEnderecoNoMapa = async () => {
    const termo = buscaMapa.trim() || `${form.endereco}, ${form.cidade}, Angola`;
    if (!termo) return;
    setBuscandoMapa(true);
    setFormErro('');
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(termo)}`
      );
      const dados = await res.json();
      if (Array.isArray(dados) && dados.length > 0) {
        const lat = parseFloat(dados[0].lat);
        const lng = parseFloat(dados[0].lon);
        if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
          selecionarCoordenadas(lat, lng, true);
          return;
        }
      }
      setFormErro('Endereço não encontrado no mapa. Clique diretamente no mapa para marcar.');
    } catch {
      setFormErro('Não foi possível pesquisar o endereço. Clique diretamente no mapa.');
    } finally {
      setBuscandoMapa(false);
    }
  };

  const submeter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !modal) return;
    const erro = validarPasso1(form);
    if (erro) {
      setFormErro(erro);
      return;
    }
    if (modal.modo === 'criar' && (form.latitude === undefined || form.longitude === undefined)) {
      setFormErro('Selecione a localização da farmácia no mapa.');
      return;
    }
    setFormErro('');
    setSalvando(true);
    try {
      const partesEnd = form.endereco.split(',').map((s) => s.trim()).filter(Boolean);
      const payload = {
        nome: form.nome.trim(),
        cnpj: form.nif.replace(/\D/g, ''),
        cidade: form.cidade.trim() || 'Luanda',
        bairro: partesEnd[2] || partesEnd[1] || form.cidade.trim() || 'Centro',
        rua: partesEnd[0] || form.endereco.trim(),
        numero: partesEnd[1] || 'S/N',
        cep: '',
        telefone: form.telefone.trim(),
        email: form.email.trim(),
        responsavel: '',
        latitude: form.latitude,
        longitude: form.longitude,
      };
      if (modal.modo === 'criar') {
        const criada = await adminApi.criarFarmacia(token, { ...payload, estado: 'ativa' });
        setModal(null);
        if (criada.credenciais) {
          setCopiado(false);
          setCredenciaisGeradas({
            nomeFarmacia: criada.nome,
            email: criada.credenciais.email,
            senhaTemporaria: criada.credenciais.senhaTemporaria,
          });
        }
      } else {
        await adminApi.atualizarFarmacia(token, modal.farmacia.id, {
          ...payload,
          estado: estadoDe(modal.farmacia),
          ativa: estadoDe(modal.farmacia) === 'ativa',
        });
        setModal(null);
      }
      await carregar();
    } catch (err: any) {
      setFormErro(err.message || 'Erro ao guardar');
    } finally {
      setSalvando(false);
    }
  };

  const abrirVerCredenciais = (f: Pharmacy) => {
    setVerCredenciaisModal(f);
    setSenhaVerificacao('');
    setRegenerarSenha(false);
    setErroVerificacao('');
    setCredenciaisConsultadas(null);
    setCopiadoConsulta(false);
  };

  const consultarCredenciais = async (e?: React.FormEvent, forcarRegenerar = false) => {
    e?.preventDefault();
    if (!token || !verCredenciaisModal) return;
    if (!senhaVerificacao.trim()) {
      setErroVerificacao('Introduza a sua palavra-passe para continuar');
      return;
    }
    try {
      setVerificandoCredenciais(true);
      setErroVerificacao('');
      const dados = await adminApi.verCredenciaisFarmacia(
        token,
        verCredenciaisModal.id,
        senhaVerificacao,
        forcarRegenerar || regenerarSenha
      );
      setCredenciaisConsultadas(dados);
      setCopiadoConsulta(false);
    } catch (err: any) {
      setErroVerificacao(err.message || 'Falha na verificação');
    } finally {
      setVerificandoCredenciais(false);
    }
  };

  const alternarEstado = async (f: Pharmacy) => {
    if (!token) return;
    const novoEstado: Estado = estadoDe(f) === 'ativa' ? 'inativa' : 'ativa';
    try {
      setError('');
      await adminApi.atualizarFarmacia(token, f.id, {
        nome: f.nome,
        cnpj: f.cnpj,
        cidade: f.cidade,
        bairro: f.bairro,
        rua: f.rua,
        numero: f.numero,
        cep: f.cep || '',
        telefone: f.telefone || '',
        email: f.email || '',
        responsavel: f.responsavel || '',
        estado: novoEstado,
        ativa: novoEstado === 'ativa',
      });
      await carregar();
    } catch (err: any) {
      setError(err.message);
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
    { label: 'Suspensas', valor: contagens.suspensas, destaque: false },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 md:py-8">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold tracking-widest text-teal-700 uppercase mb-1">
            Gestão da plataforma
          </p>
          <h2 className="text-2xl md:text-3xl font-bold text-gray-900">Farmácias</h2>
          <p className="text-sm md:text-base text-gray-600 mt-1">
            Gere a rede de farmácias parceiras e acompanha as novas adesões.
          </p>
        </div>
        <button
          onClick={abrirCriar}
          className="flex items-center justify-center gap-2 bg-[#0B2D39] hover:bg-[#154A5C] text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors shrink-0 self-start"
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
        <FarmaciasSkeleton />
      ) : (
        <>
          {/* Cartões */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
            {cards.map((c) => (
              <div
                key={c.label}
                className={`rounded-xl p-5 border ${
                  c.destaque ? 'bg-[#EFF6F8] border-teal-100' : 'bg-white border-gray-200'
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
                              onClick={(e) => {
                                if (menuId === f.id) {
                                  setMenuId(null);
                                  setMenuPos(null);
                                  return;
                                }
                                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                                const ALTURA = 152;
                                const LARGURA = 172;
                                const abrirParaCima = r.bottom + ALTURA + 8 > window.innerHeight;
                                setMenuPos({
                                  top: abrirParaCima ? r.top - ALTURA - 4 : r.bottom + 4,
                                  left: Math.max(8, r.right - LARGURA),
                                });
                                setMenuId(f.id);
                              }}
                              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600"
                              aria-label={`Ações de ${f.nome}`}
                            >
                              <MoreHorizontal size={16} />
                            </button>
                            {menuId === f.id && menuPos && (
                              <>
                                <div
                                  className="fixed inset-0 z-40"
                                  onClick={() => {
                                    setMenuId(null);
                                    setMenuPos(null);
                                  }}
                                />
                                <div
                                  className="fixed z-50 w-44 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden text-left"
                                  style={{ top: menuPos.top, left: menuPos.left }}
                                >
                                  <button
                                    onClick={() => {
                                      setMenuId(null);
                                      setMenuPos(null);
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
                                      setMenuPos(null);
                                      abrirVerCredenciais(f);
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                                  >
                                    <KeyRound size={14} />
                                    Ver credenciais
                                  </button>
                                  <button
                                    onClick={() => {
                                      setMenuId(null);
                                      setMenuPos(null);
                                      alternarEstado(f);
                                    }}
                                    className={`w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50 ${
                                      estadoDe(f) === 'ativa' ? 'text-amber-700' : 'text-emerald-700'
                                    }`}
                                  >
                                    {estadoDe(f) === 'ativa' ? 'Suspender' : 'Ativar'}
                                  </button>
                                  <button
                                    onClick={() => {
                                      setMenuId(null);
                                      setMenuPos(null);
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
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 sticky top-0 bg-white z-10">
              <h3 className="font-semibold text-gray-900">
                {modal.modo === 'criar' ? 'Nova farmácia' : `Editar ${modal.farmacia.nome}`}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                disabled={salvando}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
                aria-label="Fechar"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={submeter} className="p-5 space-y-5">
              {formErro && (
                <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2 rounded-lg">
                  {formErro}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Dados da farmácia */}
                <div className="grid grid-cols-2 gap-3 content-start">
                  <Campo
                    label="Nome da Farmácia"
                    value={form.nome}
                    onChange={(v) => setForm({ ...form, nome: v })}
                    placeholder="Ex: Farmácia Central"
                    span2
                  />
                  <Campo
                    label="NIF (10 dígitos)"
                    value={form.nif}
                    onChange={(v) => setForm({ ...form, nif: v.replace(/\D/g, '').slice(0, 10) })}
                    placeholder="5417001234"
                  />
                  <Campo
                    label="Localidade"
                    value={form.cidade}
                    onChange={(v) => setForm({ ...form, cidade: v })}
                    placeholder="Luanda"
                    list="localidades-angola"
                  />
                  <datalist id="localidades-angola">
                    {LOCALIDADES.map((l) => (
                      <option key={l} value={l} />
                    ))}
                  </datalist>
                  <Campo
                    label="E-mail Comercial (login)"
                    value={form.email}
                    onChange={(v) => setForm({ ...form, email: v })}
                    placeholder="comercial@farmacia.ao"
                    type="email"
                  />
                  <Campo
                    label="Telefone"
                    value={form.telefone}
                    onChange={(v) => setForm({ ...form, telefone: v })}
                    placeholder="+244 923 000 000"
                  />
                  <Campo
                    label="Endereço Completo"
                    value={form.endereco}
                    onChange={(v) => setForm({ ...form, endereco: v })}
                    placeholder="Rua, número, bairro"
                    span2
                  />
                </div>

                {/* Mapa + Área específica */}
                <div className="space-y-3">
                  <div className="relative">
                    <label className="block text-xs font-medium text-gray-500 mb-1">
                      Mapa e Área Específica da Farmácia
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                          type="text"
                          value={buscaMapa}
                          onChange={(e) => {
                            setBuscaMapa(e.target.value);
                            setMostrarSugestoes(true);
                          }}
                          onFocus={() => {
                            if (sugestoesMapa.length > 0) setMostrarSugestoes(true);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setMostrarSugestoes(false);
                            } else if (e.key === 'Enter') {
                              e.preventDefault();
                              if (mostrarSugestoes && sugestoesMapa.length > 0) {
                                selecionarSugestaoMapa(sugestoesMapa[0]);
                              } else {
                                pesquisarEnderecoNoMapa();
                              }
                            }
                          }}
                          placeholder="Pesquisar zona ou morada..."
                          autoComplete="off"
                          className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={pesquisarEnderecoNoMapa}
                        disabled={buscandoMapa}
                        className="px-3 py-2 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 shrink-0"
                      >
                        {buscandoMapa ? 'A procurar...' : 'Procurar'}
                      </button>
                    </div>

                    {mostrarSugestoes && sugestoesMapa.length > 0 && (
                      <>
                        <div
                          className="fixed inset-0 z-[999]"
                          onClick={() => setMostrarSugestoes(false)}
                        />
                        <ul className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-[1000] max-h-48 overflow-y-auto divide-y divide-gray-100">
                          {sugestoesMapa.map((item) => {
                            const partes = item.display_name.split(',');
                            const titulo = partes.slice(0, 2).join(',').trim();
                            return (
                              <li key={item.place_id}>
                                <button
                                  type="button"
                                  onClick={() => selecionarSugestaoMapa(item)}
                                  className="w-full text-left px-3 py-2 hover:bg-emerald-50 transition-colors flex items-start gap-2"
                                >
                                  <MapPin size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                                  <div className="min-w-0">
                                    <p className="text-xs font-medium text-gray-900 truncate">{titulo}</p>
                                    <p className="text-[11px] text-gray-500 truncate">{item.display_name}</p>
                                  </div>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </>
                    )}
                  </div>

                  <div className="h-52 bg-gray-100 rounded-lg border border-gray-200 overflow-hidden">
                    <MapContainer
                      center={posicao || [-8.8383, 13.2343]}
                      zoom={13}
                      style={{ height: '100%', width: '100%' }}
                    >
                      <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      />
                      <MapaSelecao
                        posicao={posicao}
                        raioMetros={raioMetros}
                        onSelecionar={(lat, lng) => selecionarCoordenadas(lat, lng, true)}
                      />
                    </MapContainer>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-gray-500 mb-1">Latitude</label>
                      <input
                        type="number"
                        step="any"
                        value={form.latitude ?? ''}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          if (!Number.isNaN(val) && form.longitude !== undefined) {
                            selecionarCoordenadas(val, form.longitude, false);
                          } else {
                            setForm({ ...form, latitude: Number.isNaN(val) ? undefined : val });
                          }
                        }}
                        placeholder="-8.838333"
                        className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-gray-500 mb-1">Longitude</label>
                      <input
                        type="number"
                        step="any"
                        value={form.longitude ?? ''}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          if (!Number.isNaN(val) && form.latitude !== undefined) {
                            selecionarCoordenadas(form.latitude, val, false);
                          } else {
                            setForm({ ...form, longitude: Number.isNaN(val) ? undefined : val });
                          }
                        }}
                        placeholder="13.234444"
                        className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-gray-500 mb-1">Raio da área</label>
                      <select
                        value={raioMetros}
                        onChange={(e) => setRaioMetros(Number(e.target.value))}
                        className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        <option value={500}>500 m</option>
                        <option value={1000}>1 km</option>
                        <option value={2000}>2 km</option>
                        <option value={5000}>5 km</option>
                      </select>
                    </div>
                  </div>

                  <div className="rounded-lg bg-emerald-50/70 border border-emerald-100 px-3 py-2 text-xs text-gray-700 flex items-start gap-2">
                    <MapPin size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      {posicao ? (
                        <>
                          <p className="font-medium text-emerald-900">
                            {reconhecendoArea
                              ? 'A reconhecer área específica...'
                              : areaReconhecida
                              ? `Área reconhecida: ${areaReconhecida}`
                              : `Coordenadas: ${posicao[0].toFixed(6)}, ${posicao[1].toFixed(6)}`}
                          </p>
                          <p className="text-[11px] text-emerald-700 tabular-nums mt-0.5">
                            Lat {posicao[0].toFixed(6)} · Lng {posicao[1].toFixed(6)} · Raio {raioMetros >= 1000 ? `${raioMetros / 1000} km` : `${raioMetros} m`}
                          </p>
                        </>
                      ) : (
                        <p className="text-gray-600">
                          Clique no mapa para marcar a localização e reconhecer a área específica da farmácia.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  disabled={salvando}
                  className="px-4 py-2.5 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B2D39] hover:bg-[#154A5C] text-white text-sm font-medium disabled:opacity-50 transition-colors"
                >
                  {salvando && <Loader2 size={15} className="animate-spin" />}
                  {modal.modo === 'criar' ? 'Criar farmácia e gerar acesso' : 'Guardar alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de credenciais geradas */}
      {credenciaisGeradas && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
                <KeyRound size={18} className="text-emerald-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Credenciais geradas</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Acesso criado para <span className="font-medium text-gray-700">{credenciaisGeradas.nomeFarmacia}</span>.
                  Partilhe estes dados com a farmácia — a palavra-passe não volta a ser exibida.
                </p>
              </div>
            </div>

            <div className="bg-gray-50 border border-gray-200 rounded-lg p-3.5 space-y-2 text-sm">
              <div>
                <p className="text-[11px] font-medium text-gray-500 uppercase">E-mail de acesso</p>
                <p className="font-mono text-gray-900 break-all">{credenciaisGeradas.email}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-gray-500 uppercase">Palavra-passe temporária</p>
                <p className="font-mono font-semibold text-emerald-700 select-all">
                  {credenciaisGeradas.senhaTemporaria}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard
                    ?.writeText(credenciaisGeradas.senhaTemporaria)
                    .then(() => setCopiado(true))
                    .catch(() => {});
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50"
              >
                {copiado ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                {copiado ? 'Copiada!' : 'Copiar palavra-passe'}
              </button>
              <button
                type="button"
                onClick={() => setCredenciaisGeradas(null)}
                className="px-4 py-2 rounded-lg bg-[#0B2D39] hover:bg-[#154A5C] text-white text-sm font-medium"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de verificação e visualização de credenciais */}
      {verCredenciaisModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => !verificandoCredenciais && setVerCredenciaisModal(null)}
          />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
                  <KeyRound size={18} className="text-emerald-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">Credenciais da farmácia</h3>
                  <p className="text-xs text-gray-500 mt-0.5">{verCredenciaisModal.nome}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVerCredenciaisModal(null)}
                disabled={verificandoCredenciais}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg"
                aria-label="Fechar"
              >
                <X size={18} />
              </button>
            </div>

            {!credenciaisConsultadas ? (
              <form onSubmit={(e) => consultarCredenciais(e, false)} className="space-y-4">
                <p className="text-xs text-gray-600">
                  Por segurança, confirme a sua palavra-passe de administrador para aceder às credenciais desta farmácia.
                </p>

                {erroVerificacao && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-2.5 rounded-lg">
                    {erroVerificacao}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Palavra-passe do administrador
                  </label>
                  <input
                    type="password"
                    required
                    autoFocus
                    value={senhaVerificacao}
                    onChange={(e) => setSenhaVerificacao(e.target.value)}
                    placeholder="Introduza a sua palavra-passe"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-gray-600 select-none cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regenerarSenha}
                    onChange={(e) => setRegenerarSenha(e.target.checked)}
                    className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Gerar nova palavra-passe temporária (substitui a atual)
                </label>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setVerCredenciaisModal(null)}
                    disabled={verificandoCredenciais}
                    className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={verificandoCredenciais}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B2D39] hover:bg-[#154A5C] text-white text-sm font-medium disabled:opacity-50"
                  >
                    {verificandoCredenciais && <Loader2 size={15} className="animate-spin" />}
                    Verificar e ver
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                {erroVerificacao && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-2.5 rounded-lg">
                    {erroVerificacao}
                  </div>
                )}

                <div className="bg-gray-50 border border-gray-200 rounded-lg p-3.5 space-y-2.5 text-sm">
                  <div>
                    <p className="text-[11px] font-medium text-gray-500 uppercase">E-mail de acesso</p>
                    <p className="font-mono text-gray-900 break-all">{credenciaisConsultadas.email}</p>
                  </div>

                  {credenciaisConsultadas.senhaTemporaria ? (
                    <div>
                      <p className="text-[11px] font-medium text-gray-500 uppercase">
                        Nova palavra-passe temporária
                      </p>
                      <p className="font-mono font-semibold text-emerald-700 select-all">
                        {credenciaisConsultadas.senhaTemporaria}
                      </p>
                    </div>
                  ) : (
                    <div className="pt-1 border-t border-gray-200 flex items-center justify-between gap-2">
                      <p className="text-xs text-gray-500">
                        A palavra-passe atual é encriptada e não pode ser exibida.
                      </p>
                      <button
                        type="button"
                        onClick={() => consultarCredenciais(undefined, true)}
                        disabled={verificandoCredenciais}
                        className="shrink-0 text-xs font-medium text-emerald-700 hover:text-emerald-800 underline disabled:opacity-50"
                      >
                        {verificandoCredenciais ? 'A gerar...' : 'Gerar nova senha'}
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const texto = credenciaisConsultadas.senhaTemporaria || credenciaisConsultadas.email;
                      navigator.clipboard?.writeText(texto).then(() => setCopiadoConsulta(true)).catch(() => {});
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    {copiadoConsulta ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                    {copiadoConsulta
                      ? 'Copiado!'
                      : credenciaisConsultadas.senhaTemporaria
                      ? 'Copiar palavra-passe'
                      : 'Copiar e-mail'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVerCredenciaisModal(null)}
                    className="px-4 py-2 rounded-lg bg-[#0B2D39] hover:bg-[#154A5C] text-white text-sm font-medium"
                  >
                    Concluir
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
