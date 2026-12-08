// src/renderer/src/hooks/useExpenses.ts
// Hooks de TanStack Query para el módulo de Gastos.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ExpenseRecord, ExpenseSummary } from '../../../../shared/types/ipc'
import type {
  CreateExpenseInput,
  ExpenseFiltersInput,
  UpdateExpenseInput,
} from '../../../../shared/schemas/expense.schema'

export const expenseKeys = {
  all: ['expenses'] as const,
  list: (filters: ExpenseFiltersInput) => [...expenseKeys.all, 'list', filters] as const,
  summary: (filters: ExpenseFiltersInput) => [...expenseKeys.all, 'summary', filters] as const,
}

export function useExpenses(filters: ExpenseFiltersInput = {}) {
  return useQuery({
    queryKey: expenseKeys.list(filters),
    queryFn: async (): Promise<ExpenseRecord[]> => {
      const response = await window.api.expenses.getAll(filters)
      if (!response.success) {
        throw new Error(response.error || 'Error al cargar gastos')
      }
      return response.data ?? []
    },
    staleTime: 15_000,
  })
}

export function useExpenseSummary(filters: ExpenseFiltersInput = {}) {
  return useQuery({
    queryKey: expenseKeys.summary(filters),
    queryFn: async (): Promise<ExpenseSummary> => {
      const response = await window.api.expenses.getSummary(filters)
      if (!response.success || !response.data) {
        throw new Error(response.error || 'Error al cargar resumen de gastos')
      }
      return response.data
    },
    staleTime: 15_000,
  })
}

function invalidateExpenses(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: expenseKeys.all })
  queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
  queryClient.invalidateQueries({ queryKey: ['event-stats'] })
  queryClient.invalidateQueries({ queryKey: ['events'] })
}

export function useCreateExpense() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateExpenseInput) => {
      const response = await window.api.expenses.create(input)
      if (!response.success) {
        throw new Error(response.error || 'Error al crear gasto')
      }
      return response.data
    },
    onSuccess: () => invalidateExpenses(queryClient),
  })
}

export function useUpdateExpense() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: UpdateExpenseInput) => {
      const response = await window.api.expenses.update(input)
      if (!response.success) {
        throw new Error(response.error || 'Error al actualizar gasto')
      }
      return response.data
    },
    onSuccess: () => invalidateExpenses(queryClient),
  })
}

export function useDeleteExpense() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await window.api.expenses.delete({ id })
      if (!response.success) {
        throw new Error(response.error || 'Error al eliminar gasto')
      }
      return response.data
    },
    onSuccess: () => invalidateExpenses(queryClient),
  })
}
