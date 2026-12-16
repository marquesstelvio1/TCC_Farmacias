import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function LoginAdminPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@cuida.app');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login, isAdmin } = useAuth();

  useEffect(() => {
    if (isAdmin) navigate('/admin/dashboard', { replace: true });
  }, [isAdmin, navigate]);

  const handleLogin = async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, senha }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Credenciais inválidas');
      }

      const data = await response.json();
      login(data.token, data.usuario);
      navigate('/admin/dashboard', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Erro no login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-blue-50">
      <div className="flex flex-col md:flex-row h-screen">
        {/* Left Side - Blue Background with Logo */}
        <div className="w-full md:w-1/2 bg-blue-800 text-white p-16 flex flex-col items-center justify-center">
          <div className="max-w-md">
            <div className="flex justify-center mb-6">
              <svg className="w-24 h-24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2C7.586 2 4 5.586 4 10C4 14.414 7.586 18 12 18C16.414 18 20 14.414 20 10C20 5.586 16.414 2 12 2Z" fill="currentColor"/>
                <path d="M12 6C8.133 6 6 8.133 6 10C6 11.867 8.133 14 10 14C11.867 14 14 11.867 14 12C14 8.133 11.867 6 10 6Z" fill="currentColor"/>
              </svg>
            </div>
            <h1 className="text-4xl font-bold text-center mb-6">cuida+ Admin</h1>
            <p className="text-xl text-center mb-8">
              Gerencie a rede cuida+ com segurança, agilidade e
              <br className="hidden md:inline-block" />
              inteligência baseada em dados.
            </p>
          </div>
        </div>

        {/* Right Side - Login Form */}
        <div className="w-full md:w-1/2 bg-white p-16 flex flex-col items-center justify-center">
          <div className="w-full max-w-md">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-2">Autenticação</h2>
              <p className="text-gray-600 mb-4">Insira seus dados para validar o acesso ao painel central.</p>
            </div>

            <div className="flex flex-col space-y-4">
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">E-MAIL CORPORATIVO</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="admin@cuida.app"
                  autoComplete="email"
                />
              </div>

              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-1">PALAVRA-PASSE</label>
                <div className="flex items-center">
                  <input
                    type="password"
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="••••••••"
                    autoComplete="current-password"
                  />
                  <button type="button" className="ml-2">
                    <svg
                      className="h-5 w-5 text-gray-500"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M17 8m1 4a4 4 0 11-8 0 4 4 0 018 0z"
                      />
                    </svg>
                  </button>
                  <button type="button" className="ml-2">
                    <svg
                      className="h-5 w-5 text-gray-400"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M12 15v2m0 0l-3-3m3-3 3 3m-6 6h2a2 2 0 002 2v2"
                      />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="flex items-center mb-6">
                <input
                  type="checkbox"
                  id="rememberMe"
                  className="form-checkbox h-4 w-4"
                  defaultChecked
                />
                <label className="ml-2 block text-sm text-gray-700" htmlFor="rememberMe">
                  MANTENHA-ME CONECTADO
                </label>
              </div>

              <button
                type="button"
                onClick={handleLogin}
                className="w-full bg-blue-600 text-white py-3 rounded-md font-bold hover:bg-blue-700 transition-colors"
                disabled={loading}
              >
                {loading ? 'Acessando...' : 'ACESSAR SISTEMA MASTER'}
              </button>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm mt-4 p-3 rounded-md">
                {error}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}