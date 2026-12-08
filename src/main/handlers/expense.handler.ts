// src/main/handlers/expense.handler.ts
// Handler IPC del módulo de Gastos. Todos los canales exigen ADMIN:
// los gastos afectan la utilidad del negocio y son información sensible.

import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/types/ipc'
import type { ApiResponse, ExpenseRecord, ExpenseSummary } from '../../../shared/types/ipc'
import {
  CreateExpenseSchema,
  DeleteExpenseSchema,
  ExpenseFiltersSchema,
  UpdateExpenseSchema,
} from '../../../shared/schemas/expense.schema'
import { ExpenseService } from '../services/expense.service'
import { requireAdmin } from '../auth/permissions'

const channels = IPC_CHANNELS.EXPENSES

/**
 * @function registerExpenseHandlers
 * @description Registra los canales IPC de Gastos:
 * - expenses:getAll → listado con filtros
 * - expenses:getSummary → totales mes/eventos/operativos
 * - expenses:create / update / delete → mutaciones
 */
export function registerExpenseHandlers(expenseService: ExpenseService) {
  ipcMain.handle(
    channels.GET_ALL,
    requireAdmin(async (_, payload): Promise<ApiResponse<ExpenseRecord[]>> => {
      try {
        const filters = ExpenseFiltersSchema.parse(payload ?? {})
        const data = await expenseService.getAll(filters)
        return { success: true, data }
      } catch (err) {
        return { success: false, error: (err as Error).message }
      }
    })
  )

  ipcMain.handle(
    channels.GET_SUMMARY,
    requireAdmin(async (_, payload): Promise<ApiResponse<ExpenseSummary>> => {
      try {
        const filters = ExpenseFiltersSchema.parse(payload ?? {})
        const data = await expenseService.getSummary(filters)
        return { success: true, data }
      } catch (err) {
        return { success: false, error: (err as Error).message }
      }
    })
  )

  ipcMain.handle(
    channels.CREATE,
    requireAdmin(async (_, payload): Promise<ApiResponse<ExpenseRecord>> => {
      try {
        const input = CreateExpenseSchema.parse(payload)
        const data = await expenseService.create(input)
        return { success: true, data, message: 'Gasto registrado exitosamente' }
      } catch (err) {
        return { success: false, error: (err as Error).message }
      }
    })
  )

  ipcMain.handle(
    channels.UPDATE,
    requireAdmin(async (_, payload): Promise<ApiResponse<ExpenseRecord>> => {
      try {
        const input = UpdateExpenseSchema.parse(payload)
        const data = await expenseService.update(input)
        return { success: true, data, message: 'Gasto actualizado exitosamente' }
      } catch (err) {
        return { success: false, error: (err as Error).message }
      }
    })
  )

  ipcMain.handle(
    channels.DELETE,
    requireAdmin(async (_, payload): Promise<ApiResponse<boolean>> => {
      try {
        const { id } = DeleteExpenseSchema.parse(payload)
        const data = await expenseService.delete(id)
        return { success: true, data, message: 'Gasto eliminado' }
      } catch (err) {
        return { success: false, error: (err as Error).message }
      }
    })
  )
}
