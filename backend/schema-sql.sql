-- Schema do Sistema de Gestão de Farmácias
-- Aplicar no Supabase SQL Editor

-- Tabela: usuarios
CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  senha TEXT NOT NULL,
  tipo VARCHAR(50) NOT NULL,
  telefone VARCHAR(20),
  ativo BOOLEAN DEFAULT true,
  criado_em TIMESTAMP DEFAULT NOW()
);

-- Tabela: farmacias
-- `cnpj` guarda o NIF de Angola (10 dígitos) — nome legado mantido por compatibilidade
CREATE TABLE IF NOT EXISTS farmacias (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(255) NOT NULL,
  cnpj VARCHAR(14) NOT NULL UNIQUE,
  cidade VARCHAR(100) NOT NULL,
  bairro VARCHAR(100) NOT NULL,
  rua VARCHAR(255) NOT NULL,
  numero VARCHAR(20) NOT NULL,
  cep VARCHAR(9) NOT NULL,
  telefone VARCHAR(20),
  email VARCHAR(255),
  responsavel VARCHAR(120),
  estado VARCHAR(20) NOT NULL DEFAULT 'em_analise'
    CHECK (estado IN ('ativa', 'em_analise', 'inativa')),
  ativa BOOLEAN DEFAULT true,
  criado_em TIMESTAMP DEFAULT NOW(),
  atualizado_em TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Tabela: produtos
CREATE TABLE IF NOT EXISTS produtos (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(255) NOT NULL,
  descricao TEXT,
  preco DECIMAL(10, 2) NOT NULL,
  quantidade INTEGER NOT NULL DEFAULT 0,
  farmacia_id INTEGER REFERENCES farmacias(id) ON DELETE SET NULL,
  criado_em TIMESTAMP DEFAULT NOW()
);

-- Tabela: encomendas
CREATE TABLE IF NOT EXISTS encomendas (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  farmacia_id INTEGER REFERENCES farmacias(id) ON DELETE SET NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'pendente',
  total DECIMAL(10, 2) NOT NULL,
  criado_em TIMESTAMP DEFAULT NOW(),
  atualizado_em TIMESTAMP DEFAULT NOW()
);

-- Tabela: itens_encomenda
CREATE TABLE IF NOT EXISTS itens_encomenda (
  id SERIAL PRIMARY KEY,
  encomenda_id INTEGER REFERENCES encomendas(id) ON DELETE CASCADE,
  produto_id INTEGER REFERENCES produtos(id) ON DELETE SET NULL,
  quantidade INTEGER NOT NULL,
  preco DECIMAL(10, 2) NOT NULL
);

-- Tabela: entregas
CREATE TABLE IF NOT EXISTS entregas (
  id SERIAL PRIMARY KEY,
  encomenda_id INTEGER REFERENCES encomendas(id) ON DELETE SET NULL,
  estafeta_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'pendente',
  data_estimada DATE,
  rastreamento VARCHAR(100),
  criado_em TIMESTAMP DEFAULT NOW()
);

-- Tabela: pagamentos
CREATE TABLE IF NOT EXISTS pagamentos (
  id SERIAL PRIMARY KEY,
  encomenda_id INTEGER REFERENCES encomendas(id) ON DELETE SET NULL,
  valor DECIMAL(10, 2) NOT NULL,
  forma VARCHAR(50) NOT NULL DEFAULT 'pendente',
  status VARCHAR(50) NOT NULL DEFAULT 'pendente',
  criado_em TIMESTAMP DEFAULT NOW()
);