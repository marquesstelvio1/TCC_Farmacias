-- Campos de perfil público e operacional para a tabela farmacias
ALTER TABLE farmacias
  ADD COLUMN IF NOT EXISTS logo_url TEXT,
  ADD COLUMN IF NOT EXISTS banner_url TEXT,
  ADD COLUMN IF NOT EXISTS galeria TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS servicos TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS metodos_pagamento TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS whatsapp VARCHAR(30),
  ADD COLUMN IF NOT EXISTS morada TEXT,
  ADD COLUMN IF NOT EXISTS descricao TEXT,
  ADD COLUMN IF NOT EXISTS website VARCHAR(255),
  ADD COLUMN IF NOT EXISTS email_publico VARCHAR(255),
  ADD COLUMN IF NOT EXISTS instagram VARCHAR(255),
  ADD COLUMN IF NOT EXISTS facebook VARCHAR(255),
  ADD COLUMN IF NOT EXISTS aberto_24h BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS horarios JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Segurança ao nível da linha (AGENTS.md regra 7)
ALTER TABLE farmacias ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS farmacias_select_public_or_owner ON farmacias;
CREATE POLICY farmacias_select_public_or_owner
  ON farmacias
  FOR SELECT
  USING (
    ativa = true
    OR LOWER(email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
    OR (auth.jwt() ->> 'tipo') IN ('admin', 'superadmin')
  );

DROP POLICY IF EXISTS farmacias_update_owner_or_admin ON farmacias;
CREATE POLICY farmacias_update_owner_or_admin
  ON farmacias
  FOR UPDATE
  USING (
    LOWER(email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
    OR (auth.jwt() ->> 'tipo') IN ('admin', 'superadmin')
  )
  WITH CHECK (
    LOWER(email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
    OR (auth.jwt() ->> 'tipo') IN ('admin', 'superadmin')
  );
