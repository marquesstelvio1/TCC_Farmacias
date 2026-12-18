-- Farmácias: contexto angolano — responsável pela adesão, estado do ciclo de vida e data de atualização.
-- Idempotente: seguro de correr mais do que uma vez.

-- 1. Colunas novas
ALTER TABLE farmacias ADD COLUMN IF NOT EXISTS responsavel VARCHAR(120);
ALTER TABLE farmacias ADD COLUMN IF NOT EXISTS estado VARCHAR(20);
ALTER TABLE farmacias ADD COLUMN IF NOT EXISTS atualizado_em TIMESTAMP NOT NULL DEFAULT NOW();

-- 2. Backfill: ativa → 'ativa'; inativa (pendente de ativação) → 'em_analise'
UPDATE farmacias
SET estado = CASE WHEN ativa THEN 'ativa' ELSE 'em_analise' END
WHERE estado IS NULL;

-- 3. Defaults + constraint
ALTER TABLE farmacias ALTER COLUMN estado SET DEFAULT 'em_analise';
ALTER TABLE farmacias ALTER COLUMN estado SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'farmacias_estado_check'
  ) THEN
    ALTER TABLE farmacias
      ADD CONSTRAINT farmacias_estado_check
      CHECK (estado IN ('ativa', 'em_analise', 'inativa'));
  END IF;
END $$;
