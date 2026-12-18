-- Migration para marcas/logos
-- Nota: RLS com função is_admin() — o projeto usa JWT próprio (backend) e
-- usuarios.id é SERIAL (integer), por isso não se usa auth.uid() (uuid).

CREATE TABLE IF NOT EXISTS marcas (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(255) NOT NULL UNIQUE,
  logo_url TEXT,
  ativo BOOLEAN DEFAULT true,
  criado_em TIMESTAMP DEFAULT NOW(),
  atualizado_em TIMESTAMP DEFAULT NOW()
);

-- Helper: true se o claim sub do JWT pertence a um admin/superadmin
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM usuarios u
    WHERE u.id = CASE WHEN current_setting('request.jwt.claim.sub', true) ~ '^[0-9]+$'
                      THEN current_setting('request.jwt.claim.sub', true)::integer END
      AND u.tipo IN ('admin', 'superadmin')
  );
$$;

-- RLS
ALTER TABLE marcas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins podem ver todas as marcas" ON marcas;
CREATE POLICY "Admins podem ver todas as marcas" ON marcas
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins podem criar marcas" ON marcas;
CREATE POLICY "Admins podem criar marcas" ON marcas
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins podem atualizar marcas" ON marcas;
CREATE POLICY "Admins podem atualizar marcas" ON marcas
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins podem excluir marcas" ON marcas;
CREATE POLICY "Admins podem excluir marcas" ON marcas
  FOR DELETE TO authenticated USING (public.is_admin());
