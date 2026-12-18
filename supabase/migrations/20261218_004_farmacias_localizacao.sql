-- Migration para localização (latitude/longitude) das farmácias
ALTER TABLE farmacias ADD COLUMN IF NOT EXISTS latitude NUMERIC(10, 8);
ALTER TABLE farmacias ADD COLUMN IF NOT EXISTS longitude NUMERIC(11, 8);

-- Tabela alterada → RLS (AGENTS.md regra 7)
ALTER TABLE farmacias ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins gerem farmacias" ON farmacias;
CREATE POLICY "Admins gerem farmacias" ON farmacias
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Utilizadores veem farmacias ativas" ON farmacias;
CREATE POLICY "Utilizadores veem farmacias ativas" ON farmacias
  FOR SELECT TO authenticated USING (ativa = true);
