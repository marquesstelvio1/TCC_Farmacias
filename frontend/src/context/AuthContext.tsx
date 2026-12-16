import React, { createContext, useContext, useState, useEffect } from 'react';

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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [usuario, setUsuario] = useState<any>(null);

  const isAdmin = usuario?.tipo === 'admin' || usuario?.tipo === 'superadmin';

  useEffect(() => {
    const savedToken = localStorage.getItem('admin_token');
    const savedUsuario = localStorage.getItem('admin_usuario');

    if (savedToken && savedUsuario) {
      try {
        setToken(savedToken);
        setUsuario(JSON.parse(savedUsuario));
      } catch (err) {
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_usuario');
      }
    }
  }, []);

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