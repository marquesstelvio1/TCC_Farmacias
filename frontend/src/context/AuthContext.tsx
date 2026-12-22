import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { disconnectSocket } from '../services/socket';
import { limparSessao, obterSessaoValida, salvarSessao, tokenExpirado } from '../utils/session';

interface AdminUsuario {
  id: number;
  nome: string;
  email: string;
  tipo: string;
  ativo: boolean;
}

interface AuthContextType {
  token: string | null;
  usuario: AdminUsuario | null;
  isAdmin: boolean;
  login: (token: string, usuario: AdminUsuario) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const ADMIN_ROLES = ['admin', 'superadmin'];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => {
    const sessao = obterSessaoValida<AdminUsuario>('admin', ADMIN_ROLES);
    if (!sessao) {
      limparSessao('admin');
      return null;
    }
    return sessao.token;
  });

  const [usuario, setUsuario] = useState<AdminUsuario | null>(() => {
    const sessao = obterSessaoValida<AdminUsuario>('admin', ADMIN_ROLES);
    return sessao ? sessao.usuario : null;
  });

  const logout = useCallback(() => {
    setToken(null);
    setUsuario(null);
    limparSessao('admin');
    disconnectSocket();
  }, []);

  const login = useCallback((newToken: string, newUsuario: AdminUsuario) => {
    setToken(newToken);
    setUsuario(newUsuario);
    salvarSessao('admin', newToken, newUsuario);
  }, []);

  const isAdmin =
    Boolean(token) &&
    !tokenExpirado(token) &&
    Boolean(usuario?.tipo && ADMIN_ROLES.includes(usuario.tipo));

  // Validador contínuo de sessão (sessionStorage + expiração JWT)
  useEffect(() => {
    if (!token) return;

    const verificarSessao = () => {
      const sessao = obterSessaoValida<AdminUsuario>('admin', ADMIN_ROLES);
      if (!sessao || sessao.token !== token) {
        logout();
      }
    };

    const intervalId = setInterval(verificarSessao, 15000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') verificarSessao();
    };

    window.addEventListener('focus', verificarSessao);
    window.addEventListener('storage', verificarSessao);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', verificarSessao);
      window.removeEventListener('storage', verificarSessao);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [token, logout]);

  return (
    <AuthContext.Provider value={{ token, usuario, isAdmin, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
