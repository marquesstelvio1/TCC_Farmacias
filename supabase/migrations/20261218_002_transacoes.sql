-- Migration para transações financeiras
-- Nota: RLS com função is_admin() (definida em 20261218_001_marcas.sql) —
-- usuarios.id é SERIAL (integer), por isso não se usa auth.uid() (uuid).

CREATE TABLE IF NOT EXISTS transacoes (
  id SERIAL PRIMARY KEY,
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('receita', 'despesa')),
  descricao VARCHAR(500) NOT NULL,
  valor NUMERIC(12, 2) NOT NULL,
  comissao NUMERIC(12, 2) DEFAULT 0,
  liquido NUMERIC(12, 2) GENERATED ALWAYS AS (valor - comissao) STORED,
  data DATE NOT NULL DEFAULT CURRENT_DATE,
  status VARCHAR(20) NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'concluido', 'cancelado')),
  farmacia_id INTEGER REFERENCES farmacias(id),
  estafeta_id INTEGER REFERENCES usuarios(id),
  criado_em TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transacoes_data ON transacoes (data DESC);
CREATE INDEX IF NOT EXISTS idx_transacoes_estafeta ON transacoes (estafeta_id, status);

-- RLS
ALTER TABLE transacoes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins podem ver todas as transacoes" ON transacoes;
CREATE POLICY "Admins podem ver todas as transacoes" ON transacoes
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins podem criar transacoes" ON transacoes;
CREATE POLICY "Admins podem criar transacoes" ON transacoes
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins podem atualizar transacoes" ON transacoes;
CREATE POLICY "Admins podem atualizar transacoes" ON transacoes
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins podem excluir transacoes" ON transacoes;
CREATE POLICY "Admins podem excluir transacoes" ON transacoes
  FOR DELETE TO authenticated USING (public.is_admin());
