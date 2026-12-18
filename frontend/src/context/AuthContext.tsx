import React, { createContext, useContext, useState } from 'react';

interface AuthContextType {
  token: string | null;
  usuario: {
    id: number;
    nome: string;
    email: string;
    tipo: string;
    ativo: boolean;
  } | null;
  isAdmin: boolean;
  login: (token: string, usuario: any) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function tokenExpirado(jwtToken: string | null): boolean {
  if (!jwtToken) return true;
  try {
    const partes = jwtToken.split('.');
    if (partes.length !== 3) return true;
    const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => {
    const salvo = localStorage.getItem('admin_token');
    if (tokenExpirado(salvo)) {
      localStorage.removeItem('admin_token');
      localStorage.removeItem('admin_usuario');
      return null;
    }
    return salvo;
  });
  const [usuario, setUsuario] = useState<any>(() => {
    const salvoToken = localStorage.getItem('admin_token');
    if (tokenExpirado(salvoToken)) return null;
    const saved = localStorage.getItem('admin_usuario');
    if (!saved) return null;
    try {
      return JSON.parse(saved);
    } catch {
      localStorage.removeItem('admin_token');
      localStorage.removeItem('admin_usuario');
      return null;
    }
  });

  const isAdmin =
    Boolean(token) &&
    !tokenExpirado(token) &&
    (usuario?.tipo === 'admin' || usuario?.tipo === 'superadmin');

  const login = (newToken: string, newUsuario: any) => {
    setToken(newToken);
    setUsuario(newUsuario);
    localStorage.setItem('admin_token', newToken);
    localStorage.setItem('admin_usuario', JSON.stringify(newUsuario));
  };

  const logout = () => {
    setToken(null);
    setUsuario(null);
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_usuario');
  };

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