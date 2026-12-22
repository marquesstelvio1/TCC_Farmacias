import React from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, MessageSquare, Building2, Package, DollarSign, Tag, Users, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocketMonitor } from '../../hooks/useSocketMonitor';
import { SocketStatusBadge, SocketToast } from '../../components/SocketStatusToast';

const links = [
  { to: '/admin/dashboard', label: 'Visão geral', icon: LayoutDashboard },
  { to: '/admin/acompanhamento', label: 'Ayla · Operações', icon: MessageSquare },
  { to: '/admin/farmacias', label: 'Farmácias', icon: Building2 },
  { to: '/admin/estafetas', label: 'Estafetas', icon: Package },
  { to: '/admin/financas', label: 'Finanças', icon: DollarSign },
  { to: '/admin/marcas', label: 'Marcas', icon: Tag },
  { to: '/admin/usuarios', label: 'Utilizadores', icon: Users },
];

function breadcrumb(pathname: string): string {
  return links.find((l) => pathname.startsWith(l.to))?.label || 'Visão geral';
}

export default function AdminLayout() {
  const { token, usuario, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/admin/login', { replace: true });
  };

  const {
    status: socketStatus,
    mensagem: socketMensagem,
    toastVisivel,
    fecharToast,
  } = useSocketMonitor(token, { onAuthError: handleLogout });

  const navItemClass = (isActive: boolean) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-[#154A5C] text-white'
        : 'text-cyan-100/75 hover:bg-[#103B4A] hover:text-white'
    }`;

  return (
    <div className="min-h-screen bg-[#F3F7F8] font-sans">
      {/* ===== Sidebar (desktop) ===== */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-60 bg-[#0B2D39] flex-col z-20">
        {/* Logo */}
        <div className="px-5 py-5 border-b border-[#144354]">
          <img src="/cuida-logo-white.png?v=1" alt="cuida+" className="h-7 w-auto object-contain" />
        </div>

        {/* Seção */}
        <div className="px-5 pt-6 pb-2">
          <p className="text-[10px] font-semibold tracking-widest text-cyan-200/60 uppercase">
            Área administrativa
          </p>
          <p className="text-xs text-cyan-100/80 mt-0.5">Painel central</p>
        </div>

        {/* Navegação */}
        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => navItemClass(isActive)}>
              {({ isActive }) => (
                <>
                  <Icon size={17} className="shrink-0" />
                  <span className="flex-1">{label}</span>
                  {isActive && <span className="w-1.5 h-1.5 rounded-full bg-teal-300" />}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Utilizador + logout */}
        <div className="px-4 py-4 border-t border-[#144354]">
          <p className="text-xs text-cyan-200/60 truncate">{usuario?.nome || 'Equipa Cuida+'}</p>
          <button
            onClick={handleLogout}
            className="mt-2 flex items-center gap-2 text-sm text-cyan-100/80 hover:text-white transition-colors"
          >
            <LogOut size={15} />
            Terminar sessão
          </button>
        </div>
      </aside>

      {/* ===== Conteúdo ===== */}
      <div className="md:ml-60 flex flex-col min-h-screen">
        {/* Topbar */}
        <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
          <div className="flex items-center justify-between px-4 md:px-6 py-3">
            <div className="flex items-center gap-2 text-sm">
              {/* Logo no mobile */}
              <img src="/cuida-logo.png?v=1" alt="cuida+" className="h-6 w-auto md:hidden" />
              <nav className="hidden md:flex items-center gap-1.5 text-gray-500">
                <span>Administração</span>
                <span className="text-gray-300">/</span>
                <span className="text-gray-900 font-medium">{breadcrumb(location.pathname)}</span>
              </nav>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:block">
                <SocketStatusBadge status={socketStatus} mensagem={socketMensagem} />
              </div>
              <span className="hidden sm:flex items-center gap-2 border border-gray-200 rounded-full pl-1.5 pr-3 py-1 text-sm text-gray-700">
                <img
                  src="/cuida-simbolo.jpg?v=1"
                  alt=""
                  className="w-6 h-6 rounded-full object-cover border border-gray-200"
                />
                {usuario?.nome ? `Equipa ${usuario.nome}` : 'Equipa Cuida+'}
              </span>
              <button
                onClick={handleLogout}
                className="md:hidden flex items-center gap-1.5 text-sm text-gray-600 border border-gray-300 rounded-lg px-3 py-1.5"
              >
                <LogOut size={15} />
                Sair
              </button>
            </div>
          </div>

          {/* Navegação no mobile */}
          <nav className="md:hidden flex gap-1 px-3 pb-2 overflow-x-auto">
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    isActive ? 'bg-[#0B2D39] text-white' : 'text-gray-600 bg-gray-100'
                  }`
                }
              >
                <Icon size={14} />
                {label}
              </NavLink>
            ))}
          </nav>
        </header>

        {/* Página */}
        <main className="flex-1">
          <Outlet />
        </main>
      </div>

      <SocketToast
        status={socketStatus}
        mensagem={socketMensagem}
        visivel={toastVisivel}
        onClose={fecharToast}
      />
    </div>
  );
}
