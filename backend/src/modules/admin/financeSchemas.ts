import { z } from 'zod';

export const marcaSchema = z.object({
  nome: z.string().min(1, 'Nome é obrigatório').max(255),
  logo_url: z.string().url('URL inválida').optional(),
  ativo: z.boolean().default(true),
});

export const marcasQuerySchema = z.object({
  ativo: z.enum(['true', 'false', 'all']).default('all'),
  busca: z.string().optional(),
});

export const transacaoSchema = z.object({
  tipo: z.enum(['receita', 'despesa']),
  descricao: z.string().min(1, 'Descrição é obrigatória').max(500),
  valor: z.number().positive('Valor deve ser positivo'),
  comissao: z.number().min(0).default(0),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default(new Date().toISOString().split('T')[0]),
  status: z.enum(['pendente', 'concluido', 'cancelado']).default('pendente'),
  farmacia_id: z.number().positive().optional(),
  estafeta_id: z.number().positive().optional(),
});

export const transacoesQuerySchema = z.object({
  tipo: z.enum(['receita', 'despesa', 'all']).default('all'),
  data_inicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  data_fim: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const estafetaLiquidacaoSchema = z.object({
  valor: z.number().positive('Valor deve ser positivo'),
});

export const confirmarSchema = z.object({
  transacao_id: z.number().int().positive().optional(),
});

export const faturamentoFarmaciasQuerySchema = z.object({
  mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês inválido (use YYYY-MM)').optional(),
});
