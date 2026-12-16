import React from 'react';
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ClientePage from '../pages/cliente/index';
import ChatbotPage from '../pages/chatbot/index';
import LoginAdminPage from '../pages/admin/LoginAdminPage';
import DashboardAdminPage from '../pages/admin/DashboardAdminPage';
import UsuariosAdminPage from '../pages/admin/UsuariosAdminPage';
import FarmaciasAdminPage from '../pages/admin/FarmaciasAdminPage';

// Protected route for admin pages
function AdminProtectedRoute() {
  const { isAdmin } = useAuth();
  return isAdmin ? <Outlet /> : <Navigate to="/admin/login" replace />;
}

const persona = import.meta.env.VITE_PERSONA || 'cliente';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to={`/${persona}`} replace />} />
      <Route path="/login" element={<div>Login</div>} />
      <Route path="/cliente" element={<ClientePage />} />
      <Route path="/farmacia" element={<div>Página Farmácia</div>} />
      <Route path="/estafeta" element={<div>Página Estafeta</div>} />
      <Route path="/chatbot" element={<ChatbotPage />} />
      {/* Admin routes */}
      <Route path="/admin/login" element={<LoginAdminPage />} />
      <Route element={<AdminProtectedRoute />}>
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="/admin/dashboard" element={<DashboardAdminPage />} />
        <Route path="/admin/usuarios" element={<UsuariosAdminPage />} />
        <Route path="/admin/farmacias" element={<FarmaciasAdminPage />} />
      </Route>
    </Routes>
  );
}
