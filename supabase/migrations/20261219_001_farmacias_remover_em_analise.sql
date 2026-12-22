-- Remover estado 'em_analise' de farmacias: apenas 'ativa' e 'inativa' (suspensa)
UPDATE farmacias
SET estado = CASE WHEN ativa THEN 'ativa' ELSE 'inativa' END
WHERE estado = 'em_analise';

ALTER TABLE farmacias ALTER COLUMN estado SET DEFAULT 'ativa';

ALTER TABLE farmacias DROP CONSTRAINT IF EXISTS farmacias_estado_check;
ALTER TABLE farmacias
  ADD CONSTRAINT farmacias_estado_check
  CHECK (estado IN ('ativa', 'inativa'));
