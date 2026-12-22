import React, { useEffect, useState } from 'react';
import {
  Camera,
  Store,
  Image as ImageIcon,
  Plus,
  X,
  Box,
  CreditCard,
  Phone,
  MapPin,
  Globe,
  Mail,
  Clock,
  Save,
  ExternalLink,
  Check,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  getPerfilFarmacia,
  savePerfilFarmacia,
  uploadImagemPerfil,
  type HorarioDia,
} from '../../services/farmaciaApi';
import { Skeleton } from '../../components/Skeleton';

interface PerfilTabProps {
  nomeFarmacia: string;
  emailFarmacia?: string;
}

const METODOS_DISPONIVEIS = [
  'Numerário',
  'Multicaixa Express',
  'Transferência bancária',
  'Cartão (débito/crédito)',
];

const DIAS_SEMANA = [
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
  'Domingo',
];

const horariosIniciais = (): Record<string, HorarioDia> =>
  Object.fromEntries(
    DIAS_SEMANA.map((d) => [d, { fechado: false, abre: '08:00', fecha: '18:00' }])
  );

export default function PerfilTab({ nomeFarmacia, emailFarmacia }: PerfilTabProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<'logo' | 'banner' | 'galeria' | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);

  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [galeria, setGaleria] = useState<string[]>([]);

  const [novoServico, setNovoServico] = useState('');
  const [servicos, setServicos] = useState<string[]>([]);
  const [metodosPagamento, setMetodosPagamento] = useState<string[]>([]);

  const [telefone, setTelefone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [morada, setMorada] = useState('');
  const [descricao, setDescricao] = useState('');
  const [website, setWebsite] = useState('');
  const [emailPublico, setEmailPublico] = useState(emailFarmacia || '');
  const [instagram, setInstagram] = useState('');
  const [facebook, setFacebook] = useState('');

  const [aberto24h, setAberto24h] = useState(false);
  const [horarios, setHorarios] = useState<Record<string, HorarioDia>>(horariosIniciais);

  useEffect(() => {
    let ativo = true;
    (async () => {
      try {
        setLoading(true);
        const p = await getPerfilFarmacia();
        if (!ativo) return;
        setLogoUrl(p.logo_url);
        setBannerUrl(p.banner_url);
        setGaleria(Array.isArray(p.galeria) ? p.galeria : []);
        setServicos(Array.isArray(p.servicos) ? p.servicos : []);
        setMetodosPagamento(Array.isArray(p.metodos_pagamento) ? p.metodos_pagamento : []);
        setTelefone(p.telefone || '');
        setWhatsapp(p.whatsapp || '');
        setMorada(p.morada || [p.rua, p.numero, p.bairro, p.cidade].filter(Boolean).join(', '));
        setDescricao(p.descricao || '');
        setWebsite(p.website || '');
        setEmailPublico(p.email_publico || p.email || emailFarmacia || '');
        setInstagram(p.instagram || '');
        setFacebook(p.facebook || '');
        setAberto24h(Boolean(p.aberto_24h));
        if (p.horarios && Object.keys(p.horarios).length > 0) {
          setHorarios({ ...horariosIniciais(), ...p.horarios });
        }
      } catch (err: any) {
        if (ativo) setErro(err?.message || 'Erro ao carregar perfil');
      } finally {
        if (ativo) setLoading(false);
      }
    })();
    return () => {
      ativo = false;
    };
  }, [emailFarmacia]);

  const handleImageSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    tipo: 'logo' | 'banner',
    setter: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErro(null);
    setUploading(tipo);
    try {
      const url = await uploadImagemPerfil(file);
      setter(url);
    } catch (err: any) {
      setErro(err?.message || 'Erro ao enviar imagem');
    } finally {
      setUploading(null);
    }
  };

  const handleGaleriaSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setErro(null);
    setUploading('galeria');
    try {
      const urls = await Promise.all(files.slice(0, 24 - galeria.length).map(uploadImagemPerfil));
      setGaleria((prev) => [...prev, ...urls].slice(0, 24));
    } catch (err: any) {
      setErro(err?.message || 'Erro ao enviar imagens da galeria');
    } finally {
      setUploading(null);
    }
  };

  const adicionarServico = () => {
    const val = novoServico.trim();
    if (!val || servicos.includes(val)) return;
    setServicos((prev) => [...prev, val]);
    setNovoServico('');
  };

  const toggleMetodo = (metodo: string) => {
    setMetodosPagamento((prev) =>
      prev.includes(metodo) ? prev.filter((m) => m !== metodo) : [...prev, metodo]
    );
  };

  const atualizarHorario = (dia: string, patch: Partial<HorarioDia>) => {
    setHorarios((prev) => ({
      ...prev,
      [dia]: { ...prev[dia], ...patch },
    }));
  };

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setGuardado(false);
    setSaving(true);
    try {
      await savePerfilFarmacia({
        logo_url: logoUrl,
        banner_url: bannerUrl,
        galeria,
        servicos,
        metodos_pagamento: metodosPagamento,
        telefone: telefone.trim() || null,
        whatsapp: whatsapp.trim() || null,
        morada: morada.trim() || null,
        descricao: descricao.trim() || null,
        website: website.trim() || null,
        email_publico: emailPublico.trim() || null,
        instagram: instagram.trim() || null,
        facebook: facebook.trim() || null,
        aberto_24h: aberto24h,
        horarios,
      });
      setGuardado(true);
      setTimeout(() => setGuardado(false), 3500);
    } catch (err: any) {
      setErro(err?.message || 'Erro ao guardar perfil');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-500';

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-44 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <form onSubmit={handleGuardar} className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Perfil da Farmácia</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Fotos, serviços e contactos que aparecem na página pública de {nomeFarmacia}.
          </p>
        </div>
        <button
          type="button"
          className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:border-emerald-300 text-xs font-semibold text-gray-700 transition-colors"
        >
          <ExternalLink size={14} />
          Ver página pública
        </button>
      </div>

      {erro && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
          <AlertCircle size={16} className="shrink-0" />
          <span>{erro}</span>
        </div>
      )}

      {/* Fotos */}
      <section className="bg-white rounded-2xl border border-gray-100 p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <Camera size={17} className="text-emerald-600" />
          Fotos
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Logo */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-gray-600">Logo</p>
            <div className="h-32 rounded-xl border border-dashed border-gray-200 bg-gray-50 flex flex-col items-center justify-center overflow-hidden">
              {logoUrl ? (
                <img src={logoUrl} alt="Logo" className="h-full w-full object-contain p-2" />
              ) : (
                <>
                  <Store size={22} className="text-gray-400 mb-1" />
                  <span className="text-xs text-gray-400">Sem logo</span>
                </>
              )}
            </div>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer">
              {uploading === 'logo' ? 'A enviar...' : 'Enviar logo'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploading !== null}
                onChange={(e) => handleImageSelect(e, 'logo', setLogoUrl)}
              />
            </label>
          </div>

          {/* Banner */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-gray-600">Banner (cabeçalho da página)</p>
            <div className="h-32 rounded-xl border border-dashed border-gray-200 bg-gray-50 flex flex-col items-center justify-center overflow-hidden">
              {bannerUrl ? (
                <img src={bannerUrl} alt="Banner" className="h-full w-full object-cover" />
              ) : (
                <>
                  <ImageIcon size={22} className="text-gray-400 mb-1" />
                  <span className="text-xs text-gray-400">Sem banner</span>
                </>
              )}
            </div>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer">
              {uploading === 'banner' ? 'A enviar...' : 'Enviar banner'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploading !== null}
                onChange={(e) => handleImageSelect(e, 'banner', setBannerUrl)}
              />
            </label>
          </div>

          {/* Galeria */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-gray-600">Galeria ({galeria.length}/24)</p>
            <div className="flex flex-wrap gap-2">
              {galeria.map((url, idx) => (
                <div key={idx} className="relative w-16 h-16 rounded-xl overflow-hidden border border-gray-200">
                  <img src={url} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setGaleria((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/60 text-white"
                    aria-label="Remover foto"
                  >
                    <X size={10} />
                  </button>
                </div>
              ))}
              {galeria.length < 24 && (
                <label className="w-16 h-16 rounded-xl border border-dashed border-gray-200 bg-gray-50 hover:border-emerald-300 flex flex-col items-center justify-center text-[10px] text-gray-500 cursor-pointer">
                  <Plus size={15} className="mb-0.5" />
                  {uploading === 'galeria' ? '...' : 'Adicionar'}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    disabled={uploading !== null}
                    onChange={handleGaleriaSelect}
                  />
                </label>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Serviços */}
      <section className="bg-white rounded-2xl border border-gray-100 p-6 shadow-xs space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <Box size={17} className="text-emerald-600" />
          Serviços
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={novoServico}
            onChange={(e) => setNovoServico(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                adicionarServico();
              }
            }}
            placeholder="Ex: Vacinação, Análises clínicas, Entrega ao domicílio"
            className={inputClass}
          />
          <button
            type="button"
            onClick={adicionarServico}
            className="px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shrink-0 transition-colors"
            aria-label="Adicionar serviço"
          >
            <Plus size={18} />
          </button>
        </div>
        {servicos.length === 0 ? (
          <p className="text-xs text-gray-400">Ainda não há serviços registados.</p>
        ) : (
          <div className="flex flex-wrap gap-2 pt-1">
            {servicos.map((s) => (
              <span
                key={s}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-medium"
              >
                {s}
                <button
                  type="button"
                  onClick={() => setServicos((prev) => prev.filter((item) => item !== s))}
                  className="hover:text-emerald-900"
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Métodos de pagamento */}
      <section className="bg-white rounded-2xl border border-gray-100 p-6 shadow-xs space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <CreditCard size={17} className="text-emerald-600" />
          Métodos de pagamento
        </div>
        <p className="text-xs text-gray-500">
          Aparecem na página pública da farmácia, para o cliente saber como pode pagar.
        </p>
        <div className="flex flex-wrap gap-2">
          {METODOS_DISPONIVEIS.map((metodo) => {
            const ativo = metodosPagamento.includes(metodo);
            return (
              <button
                key={metodo}
                type="button"
                onClick={() => toggleMetodo(metodo)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                  ativo
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-gray-700 border-gray-200 hover:border-emerald-300'
                }`}
              >
                {ativo ? <Check size={13} /> : <Plus size={13} />}
                {metodo}
              </button>
            );
          })}
        </div>
        {metodosPagamento.length === 0 && (
          <p className="text-xs text-gray-400">
            Nenhum método selecionado — a página pública não mostra nada.
          </p>
        )}
      </section>

      {/* Contactos */}
      <section className="bg-white rounded-2xl border border-gray-100 p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <Phone size={17} className="text-emerald-600" />
          Contactos
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-600">Telefone</label>
            <input
              type="text"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              placeholder="935 165 532"
              className={inputClass}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-600">WhatsApp</label>
            <input
              type="text"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="+244 900 000 000"
              className={inputClass}
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-gray-600 flex items-center gap-1">
            <MapPin size={12} /> Morada
          </label>
          <input
            type="text"
            value={morada}
            onChange={(e) => setMorada(e.target.value)}
            placeholder="Luanda, Angola"
            className={inputClass}
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-gray-600">Descrição / Sobre a farmácia</label>
          <textarea
            rows={3}
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Fale da farmácia, especialidades, anos de atividade..."
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-600 flex items-center gap-1">
              <Globe size={12} /> Website
            </label>
            <input
              type="text"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="exemplo.ao"
              className={inputClass}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-600 flex items-center gap-1">
              <Mail size={12} /> E-mail público
            </label>
            <input
              type="email"
              value={emailPublico}
              onChange={(e) => setEmailPublico(e.target.value)}
              placeholder="contacto@farmacia.ao"
              className={inputClass}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-600">Instagram</label>
            <input
              type="text"
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              placeholder="@farmacia ou URL"
              className={inputClass}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-600">Facebook</label>
            <input
              type="text"
              value={facebook}
              onChange={(e) => setFacebook(e.target.value)}
              placeholder="URL da página"
              className={inputClass}
            />
          </div>
        </div>
      </section>

      {/* Horário de funcionamento */}
      <section className="bg-white rounded-2xl border border-gray-100 p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <Clock size={17} className="text-emerald-600" />
          Horário de funcionamento
        </div>

        <label className="flex items-start gap-3 p-3.5 rounded-xl bg-gray-50 border border-gray-100 cursor-pointer">
          <input
            type="checkbox"
            checked={aberto24h}
            onChange={(e) => setAberto24h(e.target.checked)}
            className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500"
          />
          <div>
            <p className="text-xs font-semibold text-gray-800">Aberto 24 horas (todos os dias)</p>
            <p className="text-[11px] text-gray-500">
              Se ativar, a farmácia aparece sempre como aberta e o horário por dia abaixo é ignorado.
            </p>
          </div>
        </label>

        <div className={`space-y-2.5 ${aberto24h ? 'opacity-50 pointer-events-none' : ''}`}>
          {DIAS_SEMANA.map((dia) => {
            const h = horarios[dia];
            return (
              <div
                key={dia}
                className="flex flex-wrap items-center gap-3 text-xs py-1 border-b border-gray-50 last:border-b-0"
              >
                <span className="w-20 font-medium text-gray-700">{dia}</span>
                <label className="inline-flex items-center gap-1.5 text-gray-500">
                  <input
                    type="checkbox"
                    checked={h.fechado}
                    onChange={(e) => atualizarHorario(dia, { fechado: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  Fechado
                </label>
                {!h.fechado && (
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={h.abre}
                      onChange={(e) => atualizarHorario(dia, { abre: e.target.value })}
                      className="px-2.5 py-1 rounded-lg border border-gray-200 text-gray-700"
                    />
                    <span className="text-gray-400">até</span>
                    <input
                      type="time"
                      value={h.fecha}
                      onChange={(e) => atualizarHorario(dia, { fecha: e.target.value })}
                      className="px-2.5 py-1 rounded-lg border border-gray-200 text-gray-700"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex items-center justify-end gap-3">
        {guardado && (
          <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
            <Check size={14} /> Perfil guardado com sucesso
          </span>
        )}
        <button
          type="submit"
          disabled={saving || uploading !== null}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors"
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          {saving ? 'A guardar...' : 'Guardar perfil'}
        </button>
      </div>
    </form>
  );
}
