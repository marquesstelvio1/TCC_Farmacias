-- Candidaturas de estafetas (BI/Passaporte, Livrete, Veículo, Aprovação Admin) e Recargas (>= 500 AOA)
-- Idempotente: seguro de executar múltiplas vezes.

CREATE TABLE IF NOT EXISTS estafetas_perfis (
  estafeta_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  bi_passaporte_numero VARCHAR(60),
  bi_passaporte_url TEXT NOT NULL,
  livrete_url TEXT NOT NULL,
  tipo_veiculo VARCHAR(30) NOT NULL DEFAULT 'moto'
    CHECK (tipo_veiculo IN ('moto', 'carro', 'bicicleta', 'outro')),
  matricula VARCHAR(30),
  marca_modelo VARCHAR(120),
  status_candidatura VARCHAR(20) NOT NULL DEFAULT 'pendente'
    CHECK (status_candidatura IN ('pendente', 'aprovada', 'rejeitada')),
  motivo_rejeicao TEXT,
  aprovado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  aprovado_em TIMESTAMP,
  saldo_aoa NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (saldo_aoa >= 0),
  criado_em TIMESTAMP NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_estafetas_perfis_status
  ON estafetas_perfis (status_candidatura);

ALTER TABLE estafetas_perfis ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins gerem estafetas_perfis" ON estafetas_perfis;
CREATE POLICY "Admins gerem estafetas_perfis" ON estafetas_perfis
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Estafeta ve proprio perfil" ON estafetas_perfis;
CREATE POLICY "Estafeta ve proprio perfil" ON estafetas_perfis
  FOR SELECT TO authenticated
  USING (estafeta_id = public.current_user_id());

-- Tabela de recargas (mínimo 500 AOA)
CREATE TABLE IF NOT EXISTS estafetas_recargas (
  id SERIAL PRIMARY KEY,
  estafeta_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  valor_aoa NUMERIC(12, 2) NOT NULL CHECK (valor_aoa >= 500),
  metodo VARCHAR(40) NOT NULL DEFAULT 'transferencia',
  referencia VARCHAR(120),
  status VARCHAR(20) NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente', 'confirmada', 'rejeitada')),
  aprovado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em TIMESTAMP NOT NULL DEFAULT NOW(),
  confirmado_em TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_estafetas_recargas_estafeta
  ON estafetas_recargas (estafeta_id, criado_em DESC);

ALTER TABLE estafetas_recargas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins gerem estafetas_recargas" ON estafetas_recargas;
CREATE POLICY "Admins gerem estafetas_recargas" ON estafetas_recargas
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Estafeta gere proprias recargas" ON estafetas_recargas;
CREATE POLICY "Estafeta gere proprias recargas" ON estafetas_recargas
  FOR ALL TO authenticated
  USING (estafeta_id = public.current_user_id())
  WITH CHECK (estafeta_id = public.current_user_id());
