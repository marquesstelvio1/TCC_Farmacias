-- Migration para localização de estafetas
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS latitude NUMERIC(10, 8);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS longitude NUMERIC(11, 8);

-- Tabela alterada → RLS (AGENTS.md regra 7). Nota: usuarios não tinha RLS
-- (schema inicial); o backend liga como dono da tabela (postgres) e por isso
-- continua a funcionar — as policies aplicam-se a roles não-donos.
-- is_admin() é definida em 20261218_001_marcas.sql.
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins gerem utilizadores" ON usuarios;
CREATE POLICY "Admins gerem utilizadores" ON usuarios
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Utilizador acede ao proprio registo" ON usuarios;
CREATE POLICY "Utilizador acede ao proprio registo" ON usuarios
  FOR SELECT TO authenticated
  USING (
    id = CASE WHEN current_setting('request.jwt.claim.sub', true) ~ '^[0-9]+$'
              THEN current_setting('request.jwt.claim.sub', true)::integer END
  );
