import { z } from 'zod';

const obrigatorio = (campo: string) =>
  z.string().trim().min(1, `${campo} é obrigatório`);

/** NIF Angola — pessoa coletiva: 10 dígitos (AGT, começa por 5) */
const nif = z
  .string()
  .trim()
  .transform((v) => v.replace(/\D/g, ''))
  .refine((v) => v.length === 10, { message: 'NIF deve ter 10 dígitos' });

/** Código postal — opcional em Angola (4 a 8 dígitos quando preenchido) */
const cep = z
  .string()
  .trim()
  .transform((v) => v.replace(/\D/g, ''))
  .refine((v) => v === '' || (v.length >= 4 && v.length <= 8), {
    message: 'Código postal deve ter 4 a 8 dígitos',
  });

const email = z
  .string()
  .trim()
  .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
    message: 'Email inválido',
  });

/** Telemóvel Angola — +244 opcional, 9 dígitos começando por 9 */
const telefone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s()-]/g, ''))
  .refine((v) => v === '' || /^(\+?244)?9\d{8}$/.test(v), {
    message: 'Telemóvel inválido (ex.: +244 923 000 000)',
  });

const estado = z.enum(['ativa', 'inativa'], {
  message: 'Estado inválido (ativa ou inativa)',
});

const latitude = z.number().min(-90, 'Latitude inválida').max(90, 'Latitude inválida');
const longitude = z.number().min(-180, 'Longitude inválida').max(180, 'Longitude inválida');

/** POST /api/admin/farmacias */
export const createFarmaciaSchema = z.object({
  nome: obrigatorio('Nome'),
  cnpj: nif, // coluna legada `cnpj` — validada como NIF de Angola
  cidade: obrigatorio('Localidade'),
  bairro: obrigatorio('Bairro'),
  rua: obrigatorio('Rua'),
  numero: obrigatorio('Número'),
  cep: cep.optional().default(''),
  responsavel: z.string().trim().max(120, 'Responsável demasiado longo').optional(),
  estado: estado.optional(),
  telefone: telefone.optional(),
  email: email.optional(),
  latitude: latitude.nullable().optional(),
  longitude: longitude.nullable().optional(),
});

/** PUT /api/admin/farmacias/:id */
export const updateFarmaciaSchema = createFarmaciaSchema.extend({
  estado,
  ativa: z.boolean().optional(),
});

/** Params com :id numérico */
export const idParamSchema = z.object({
  id: z.string().regex(/^\d+$/, { message: 'id inválido' }),
});

/** POST /api/admin/farmacias/:id/credenciais */
export const verCredenciaisSchema = z.object({
  senhaAdmin: z.string().min(1, 'Palavra-passe de verificação é obrigatória').max(128),
  regenerarSenha: z.boolean().optional().default(false),
});
