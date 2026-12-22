-- 1. Backfill de marcas a partir dos produtos já cadastrados pelas farmácias
INSERT INTO marcas (nome, ativo)
SELECT DISTINCT TRIM(p.marca), true
FROM produtos p
WHERE p.marca IS NOT NULL
  AND TRIM(p.marca) <> ''
  AND NOT EXISTS (
    SELECT 1 FROM marcas m
    WHERE LOWER(TRIM(m.nome)) = LOWER(TRIM(p.marca))
  );

-- 2. Remover eventuais duplicados case-insensitive mantendo o menor id
DELETE FROM marcas a
USING marcas b
WHERE a.id > b.id
  AND LOWER(TRIM(a.nome)) = LOWER(TRIM(b.nome));

-- 3. Índice único case-insensitive para garantir nomes idênticos reutilizáveis
CREATE UNIQUE INDEX IF NOT EXISTS idx_marcas_nome_normalizado
  ON marcas (LOWER(TRIM(nome)));

-- 4. Permitir leitura pública de marcas ativas (RLS já estava ativa na tabela)
DROP POLICY IF EXISTS "Leitura pública de marcas ativas" ON marcas;
CREATE POLICY "Leitura pública de marcas ativas" ON marcas
  FOR SELECT
  USING (ativo = true OR public.is_admin());
