import { Routes, Route, Navigate } from 'react-router-dom';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<div>Home</div>} />
      <Route path="/login" element={<div>Login</div>} />
      <Route path="/cliente" element={<div>Página Cliente</div>} />
      <Route path="/farmacia" element={<div>Página Farmácia</div>} />
      <Route path="/estafeta" element={<div>Página Estafeta</div>} />
      <Route path="/admin" element={<div>Painel Admin</div>} />
    </Routes>
  );
}
