// shared/schemas/expense.schema.ts
// Schemas Zod para el módulo de Gastos (operativos y de eventos).
// Toda entrada IPC se valida aquí antes de llegar al service/repository.

import { z } from 'zod'

export const EXPENSE_CATEGORIES = [
  'IMPRESION_LABORATORIO',
  'INSUMOS_PRODUCTOS',
  'TRANSPORTE_VIATICOS',
  'EQUIPO_ACCESORIOS',
  'PUBLICIDAD_MARKETING',
  'OTROS',
] as const

export const ExpenseCategorySchema = z.enum(EXPENSE_CATEGORIES)

export type ExpenseCategoryValue = (typeof EXPENSE_CATEGORIES)[number]

/** Filtros de consulta de gastos (listado y resumen). */
export const ExpenseFiltersSchema = z.object({
  month: z.number().int().min(1).max(12).optional(),
  year: z.number().int().min(2000).max(2100).optional(),
  eventId: z.string().min(1).optional(),
  category: ExpenseCategorySchema.optional(),
})

export type ExpenseFiltersInput = z.infer<typeof ExpenseFiltersSchema>

/** Payload de creación de un gasto. */
export const CreateExpenseSchema = z.object({
  description: z.string().min(1, 'La descripción es obligatoria').max(200),
  amount: z
    .number()
    .int('El monto debe ser un entero en pesos')
    .positive('El monto debe ser mayor a 0'),
  category: ExpenseCategorySchema,
  date: z.string().min(1).optional(),
  method: z.string().max(50).nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
  eventId: z.string().min(1).nullable().optional(),
})

export type CreateExpenseInput = z.infer<typeof CreateExpenseSchema>

/** Payload de actualización (ID + campos parciales). */
export const UpdateExpenseSchema = CreateExpenseSchema.partial().extend({
  id: z.string().min(1, 'El ID del gasto es obligatorio'),
})

export type UpdateExpenseInput = z.infer<typeof UpdateExpenseSchema>

/** Payload para eliminar un gasto. */
export const DeleteExpenseSchema = z.object({
  id: z.string().min(1, 'El ID del gasto es obligatorio'),
})
