-- Campos de catálogo para produtos da farmácia
ALTER TABLE produtos
  ADD COLUMN IF NOT EXISTS sku VARCHAR(100),
  ADD COLUMN IF NOT EXISTS marca VARCHAR(150),
  ADD COLUMN IF NOT EXISTS categoria VARCHAR(100),
  ADD COLUMN IF NOT EXISTS unidade VARCHAR(20) NOT NULL DEFAULT 'un',
  ADD COLUMN IF NOT EXISTS imagem_url TEXT,
  ADD COLUMN IF NOT EXISTS atualizado_em TIMESTAMP DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_produtos_farmacia_id ON produtos(farmacia_id);

-- Segurança ao nível da linha (AGENTS.md regra 7)
ALTER TABLE produtos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS produtos_select_public_or_owner ON produtos;
CREATE POLICY produtos_select_public_or_owner
  ON produtos
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM farmacias f
      WHERE f.id = produtos.farmacia_id
        AND (
          f.ativa = true
          OR LOWER(f.email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
        )
    )
    OR (auth.jwt() ->> 'tipo') IN ('admin', 'superadmin')
  );

DROP POLICY IF EXISTS produtos_write_owner_or_admin ON produtos;
CREATE POLICY produtos_write_owner_or_admin
  ON produtos
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM farmacias f
      WHERE f.id = produtos.farmacia_id
        AND LOWER(f.email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
    )
    OR (auth.jwt() ->> 'tipo') IN ('admin', 'superadmin')
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM farmacias f
      WHERE f.id = produtos.farmacia_id
        AND LOWER(f.email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
    )
    OR (auth.jwt() ->> 'tipo') IN ('admin', 'superadmin')
  );
