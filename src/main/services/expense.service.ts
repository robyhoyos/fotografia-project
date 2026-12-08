// src/main/services/expense.service.ts
// Reglas de negocio del módulo de Gastos.
// Valida montos, descripciones y la existencia del evento vinculado.

import { ExpenseRepository } from '../repositories/expense.repository'
import type {
  CreateExpenseInput,
  ExpenseFiltersInput,
  UpdateExpenseInput,
} from '../../../shared/schemas/expense.schema'

export class ExpenseService {
  constructor(private expenseRepo: ExpenseRepository) {}

  /**
   * @description Lista gastos con filtros de período, evento y categoría.
   */
  async getAll(filters: ExpenseFiltersInput = {}) {
    return this.expenseRepo.findAll(filters)
  }

  /**
   * @description Resumen de gastos del período consultado.
   */
  async getSummary(filters: ExpenseFiltersInput = {}) {
    return this.expenseRepo.getSummary(filters)
  }

  /**
   * @description Registra un gasto validando monto y evento.
   */
  async create(input: CreateExpenseInput) {
    if (!input.description.trim()) {
      throw new Error('La descripción del gasto es obligatoria')
    }
    if (!Number.isInteger(input.amount) || input.amount <= 0) {
      throw new Error('El monto del gasto debe ser un entero mayor a 0')
    }
    if (input.eventId && !(await this.expenseRepo.eventExists(input.eventId))) {
      throw new Error('El evento asociado no existe')
    }

    return this.expenseRepo.create({
      ...input,
      description: input.description.trim(),
      method: input.method?.trim() || null,
      notes: input.notes?.trim() || null,
      eventId: input.eventId || null,
    })
  }

  /**
   * @description Actualiza un gasto validando los campos enviados.
   */
  async update(input: UpdateExpenseInput) {
    if (input.description !== undefined && !input.description.trim()) {
      throw new Error('La descripción del gasto es obligatoria')
    }
    if (input.amount !== undefined && (!Number.isInteger(input.amount) || input.amount <= 0)) {
      throw new Error('El monto del gasto debe ser un entero mayor a 0')
    }
    if (input.eventId && !(await this.expenseRepo.eventExists(input.eventId))) {
      throw new Error('El evento asociado no existe')
    }

    return this.expenseRepo.update({
      ...input,
      ...(input.description !== undefined && { description: input.description.trim() }),
      ...(input.method !== undefined && { method: input.method?.trim() || null }),
      ...(input.notes !== undefined && { notes: input.notes?.trim() || null }),
      ...(input.eventId !== undefined && { eventId: input.eventId || null }),
    })
  }

  /**
   * @description Elimina un gasto por ID.
   */
  async delete(id: string) {
    return this.expenseRepo.delete(id)
  }
}
