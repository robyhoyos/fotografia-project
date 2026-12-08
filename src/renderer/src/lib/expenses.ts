// src/renderer/src/lib/expenses.ts
// Etiquetas y utilidades compartidas del módulo de Gastos.

import type { ExpenseCategory } from '../../../../shared/types/ipc'
import { EXPENSE_CATEGORIES } from '../../../../shared/schemas/expense.schema'

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  IMPRESION_LABORATORIO: 'Impresión / Laboratorio',
  INSUMOS_PRODUCTOS: 'Insumos / Productos',
  TRANSPORTE_VIATICOS: 'Transporte / Viáticos',
  EQUIPO_ACCESORIOS: 'Equipo / Accesorios',
  PUBLICIDAD_MARKETING: 'Publicidad / Marketing',
  OTROS: 'Otros',
}

export const EXPENSE_CATEGORY_OPTIONS = EXPENSE_CATEGORIES.map((value) => ({
  value,
  label: EXPENSE_CATEGORY_LABELS[value],
}))

export const MONTH_OPTIONS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]
