-- Fase 1: Estrutura para app Android "cuida+ Estafetas"
-- Idempotente: seguro de executar múltiplas vezes.

-- Helper para extrair o ID numérico do claim 'sub' do JWT
CREATE OR REPLACE FUNCTION public.current_user_id() RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN current_setting('request.jwt.claim.sub', true) ~ '^[0-9]+$'
    THEN current_setting('request.jwt.claim.sub', true)::integer
    ELSE NULL
  END;
$$;

-- 1. Estado operacional e localização em tempo real do estafeta
CREATE TABLE IF NOT EXISTS estafetas_estado (
  estafeta_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  online BOOLEAN NOT NULL DEFAULT false,
  em_entrega BOOLEAN NOT NULL DEFAULT false,
  latitude NUMERIC(10, 8),
  longitude NUMERIC(11, 8),
  precisao_m REAL,
  ultima_localizacao_em TIMESTAMP,
  atualizado_em TIMESTAMP NOT NULL DEFAULT NOW()
);

ALTER TABLE estafetas_estado ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins gerem estafetas_estado" ON estafetas_estado;
CREATE POLICY "Admins gerem estafetas_estado" ON estafetas_estado
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Estafeta gere proprio estado" ON estafetas_estado;
CREATE POLICY "Estafeta gere proprio estado" ON estafetas_estado
  FOR ALL TO authenticated
  USING (estafeta_id = public.current_user_id())
  WITH CHECK (estafeta_id = public.current_user_id());

-- 2. Dispositivos FCM dos estafetas
CREATE TABLE IF NOT EXISTS estafetas_dispositivos (
  id SERIAL PRIMARY KEY,
  estafeta_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  fcm_token TEXT NOT NULL UNIQUE,
  plataforma VARCHAR(20) NOT NULL DEFAULT 'android',
  ativo BOOLEAN NOT NULL DEFAULT true,
  criado_em TIMESTAMP NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_estafetas_dispositivos_estafeta
  ON estafetas_dispositivos (estafeta_id) WHERE ativo = true;

ALTER TABLE estafetas_dispositivos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins veem dispositivos estafetas" ON estafetas_dispositivos;
CREATE POLICY "Admins veem dispositivos estafetas" ON estafetas_dispositivos
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Estafeta gere proprios dispositivos" ON estafetas_dispositivos;
CREATE POLICY "Estafeta gere proprios dispositivos" ON estafetas_dispositivos
  FOR ALL TO authenticated
  USING (estafeta_id = public.current_user_id())
  WITH CHECK (estafeta_id = public.current_user_id());

-- 3. Extensão da tabela entregas (estados, timestamps, código de confirmação e 1 entrega ativa)
ALTER TABLE entregas ADD COLUMN IF NOT EXISTS codigo_confirmacao_hash TEXT;
ALTER TABLE entregas ADD COLUMN IF NOT EXISTS aceite_em TIMESTAMP;
ALTER TABLE entregas ADD COLUMN IF NOT EXISTS recolhido_em TIMESTAMP;
ALTER TABLE entregas ADD COLUMN IF NOT EXISTS em_rota_em TIMESTAMP;
ALTER TABLE entregas ADD COLUMN IF NOT EXISTS entregue_em TIMESTAMP;
ALTER TABLE entregas ADD COLUMN IF NOT EXISTS problema_em TIMESTAMP;
ALTER TABLE entregas ADD COLUMN IF NOT EXISTS motivo_problema TEXT;
ALTER TABLE entregas ADD COLUMN IF NOT EXISTS atualizado_em TIMESTAMP NOT NULL DEFAULT NOW();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'entregas_status_check'
  ) THEN
    ALTER TABLE entregas
      ADD CONSTRAINT entregas_status_check
      CHECK (status IN ('pendente', 'atribuido', 'recolhido', 'em_rota', 'entregue', 'problema', 'cancelada'));
  END IF;
END $$;

-- Garantia atómica a nível de BD: no máximo 1 entrega ativa por estafeta
CREATE UNIQUE INDEX IF NOT EXISTS idx_entregas_estafeta_ativa_unica
  ON entregas (estafeta_id)
  WHERE status IN ('atribuido', 'recolhido', 'em_rota') AND estafeta_id IS NOT NULL;

ALTER TABLE entregas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins gerem entregas" ON entregas;
CREATE POLICY "Admins gerem entregas" ON entregas
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Estafeta ve proprias entregas ou pendentes" ON entregas;
CREATE POLICY "Estafeta ve proprias entregas ou pendentes" ON entregas
  FOR SELECT TO authenticated
  USING (
    estafeta_id = public.current_user_id()
    OR (status = 'pendente' AND estafeta_id IS NULL)
  );

DROP POLICY IF EXISTS "Cliente ve entregas das suas encomendas" ON entregas;
CREATE POLICY "Cliente ve entregas das suas encomendas" ON entregas
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM encomendas e
      WHERE e.id = entregas.encomenda_id
        AND e.usuario_id = public.current_user_id()
    )
  );

-- 4. Eventos de entrega (auditoria + idempotência na sincronização offline)
CREATE TABLE IF NOT EXISTS entregas_eventos (
  id SERIAL PRIMARY KEY,
  entrega_id INTEGER NOT NULL REFERENCES entregas(id) ON DELETE CASCADE,
  estafeta_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  client_event_id UUID NOT NULL UNIQUE,
  estado_anterior VARCHAR(30),
  estado_novo VARCHAR(30) NOT NULL,
  latitude NUMERIC(10, 8),
  longitude NUMERIC(11, 8),
  nota TEXT,
  criado_em TIMESTAMP NOT NULL,
  sincronizado_em TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_entregas_eventos_entrega
  ON entregas_eventos (entrega_id, criado_em DESC);

ALTER TABLE entregas_eventos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins veem eventos entregas" ON entregas_eventos;
CREATE POLICY "Admins veem eventos entregas" ON entregas_eventos
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Estafeta gere proprios eventos entrega" ON entregas_eventos;
CREATE POLICY "Estafeta gere proprios eventos entrega" ON entregas_eventos
  FOR ALL TO authenticated
  USING (estafeta_id = public.current_user_id())
  WITH CHECK (estafeta_id = public.current_user_id());

-- 5. Registo de cada tentativa de despacho
CREATE TABLE IF NOT EXISTS despachos_log (
  id SERIAL PRIMARY KEY,
  entrega_id INTEGER NOT NULL REFERENCES entregas(id) ON DELETE CASCADE,
  estafeta_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  tentativa_num INTEGER NOT NULL DEFAULT 1,
  resultado VARCHAR(30) NOT NULL CHECK (resultado IN ('enviado', 'aceite', 'recusado', 'expirado', 'erro')),
  detalhe TEXT,
  criado_em TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_despachos_log_entrega
  ON despachos_log (entrega_id, criado_em DESC);

ALTER TABLE despachos_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins veem despachos_log" ON despachos_log;
CREATE POLICY "Admins veem despachos_log" ON despachos_log
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Estafeta ve proprios despachos_log" ON despachos_log;
CREATE POLICY "Estafeta ve proprios despachos_log" ON despachos_log
  FOR SELECT TO authenticated
  USING (estafeta_id = public.current_user_id());

-- 6. Registo de cada tentativa de push FCM
CREATE TABLE IF NOT EXISTS push_notificacoes_log (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  dispositivo_id INTEGER REFERENCES estafetas_dispositivos(id) ON DELETE SET NULL,
  entrega_id INTEGER REFERENCES entregas(id) ON DELETE SET NULL,
  tipo VARCHAR(40) NOT NULL,
  prioridade VARCHAR(20) NOT NULL DEFAULT 'high',
  status VARCHAR(20) NOT NULL CHECK (status IN ('enviado', 'falhou', 'sem_token')),
  fcm_message_id TEXT,
  erro TEXT,
  criado_em TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_log_usuario
  ON push_notificacoes_log (usuario_id, criado_em DESC);

ALTER TABLE push_notificacoes_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins veem push_notificacoes_log" ON push_notificacoes_log;
CREATE POLICY "Admins veem push_notificacoes_log" ON push_notificacoes_log
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Utilizador ve proprios pushes" ON push_notificacoes_log;
CREATE POLICY "Utilizador ve proprios pushes" ON push_notificacoes_log
  FOR SELECT TO authenticated
  USING (usuario_id = public.current_user_id());
