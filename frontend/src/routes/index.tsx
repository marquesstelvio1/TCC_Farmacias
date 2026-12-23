import React, { useState } from 'react';
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ClientePage from '../pages/cliente/index';
import ChatbotPage from '../pages/chatbot/index';
import LoginAdminPage from '../pages/admin/LoginAdminPage';
import DashboardAdminPage from '../pages/admin/DashboardAdminPage';
import UsuariosAdminPage from '../pages/admin/UsuariosAdminPage';
import FarmaciasAdminPage from '../pages/admin/FarmaciasAdminPage';
import EstafetasAdminPage from '../pages/admin/EstafetasAdminPage';
import FinancasAdminPage from '../pages/admin/FinancasAdminPage';
import MarcasAdminPage from '../pages/admin/MarcasAdminPage';
import LoginEstafetaPage from '../pages/estafeta/LoginEstafetaPage';
import RegistroEstafetaPage from '../pages/estafeta/RegistroEstafetaPage';
import EstafetaPage from '../pages/estafeta/index';
import { getEstafetaSessao } from '../services/estafetaApi';
import EstafetaSplash from '../components/EstafetaSplash';
import AcompanhamentoAdminPage from '../pages/admin/AcompanhamentoAdminPage';
import AdminLayout from '../pages/admin/AdminLayout';
import FarmaciaPage from '../pages/farmacia/index';
import LoginFarmaciaPage from '../pages/farmacia/LoginFarmaciaPage';

// Protected route for admin pages
function AdminProtectedRoute() {
  const { isAdmin } = useAuth();
  return isAdmin ? <Outlet /> : <Navigate to="/admin/login" replace />;
}

// Protected route for estafeta pages
function EstafetaProtectedRoute() {
  const sessao = getEstafetaSessao();
  return sessao ? <Outlet /> : <Navigate to="/estafeta/login" replace />;
}

// Splash screen animada exibida no arranque da app/sessão de estafeta
function EstafetaSplashWrapper() {
  const [showSplash, setShowSplash] = useState(true);

  return (
    <>
      {showSplash && <EstafetaSplash onFinish={() => setShowSplash(false)} />}
      <Outlet />
    </>
  );
}

const persona = import.meta.env.VITE_PERSONA || 'cliente';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to={`/${persona}`} replace />} />
      <Route path="/login" element={<div>Login</div>} />
      <Route path="/cliente" element={<ClientePage />} />
      <Route path="/farmacia/login" element={<LoginFarmaciaPage />} />
      <Route path="/farmacia" element={<FarmaciaPage />} />
      <Route element={<EstafetaSplashWrapper />}>
        <Route path="/estafeta/login" element={<LoginEstafetaPage />} />
        <Route path="/estafeta/registro" element={<RegistroEstafetaPage />} />
        <Route element={<EstafetaProtectedRoute />}>
          <Route path="/estafeta" element={<Navigate to="/estafeta/dashboard" replace />} />
          <Route path="/estafeta/dashboard" element={<EstafetaPage />} />
        </Route>
      </Route>
      <Route path="/chatbot" element={<ChatbotPage />} />
      {/* Admin routes */}
      <Route path="/admin/login" element={<LoginAdminPage />} />
      <Route element={<AdminProtectedRoute />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardAdminPage />} />
          <Route path="usuarios" element={<UsuariosAdminPage />} />
          <Route path="farmacias" element={<FarmaciasAdminPage />} />
          <Route path="estafetas" element={<EstafetasAdminPage />} />
          <Route path="financas" element={<FinancasAdminPage />} />
          <Route path="marcas" element={<MarcasAdminPage />} />
          <Route path="acompanhamento" element={<AcompanhamentoAdminPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
