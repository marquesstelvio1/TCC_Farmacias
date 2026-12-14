import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ClientePage from '../pages/cliente/index';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/cliente" replace />} />
      <Route path="/login" element={<div>Login</div>} />
      <Route path="/cliente" element={<ClientePage />} />
      <Route path="/farmacia" element={<div>Página Farmácia</div>} />
      <Route path="/estafeta" element={<div>Página Estafeta</div>} />
      <Route path="/admin" element={<div>Painel Admin</div>} />
    </Routes>
  );
}
