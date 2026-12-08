// src/main/repositories/expense.repository.ts
// Repository para el módulo de Gastos.
// Consulta Prisma/SQLite y devuelve DTOs serializables para IPC.

import type { PrismaClient, Prisma } from '@prisma/client'
import type {
  ExpenseRecord,
  ExpenseSummary,
} from '../../../shared/types/ipc'
import type {
  CreateExpenseInput,
  ExpenseFiltersInput,
  UpdateExpenseInput,
} from '../../../shared/schemas/expense.schema'
/**
 * @function buildDateRange
 * @description Construye el rango [inicio, fin) del período solicitado.
 * Si no se indica mes/año, el filtro no restringe la fecha.
 */
function buildDateRange(filters: ExpenseFiltersInput): Prisma.DateTimeFilter | undefined {
  if (!filters.year) return undefined
  if (filters.month) {
    const start = new Date(filters.year, filters.month - 1, 1)
    const end = new Date(filters.year, filters.month, 1)
    return { gte: start, lt: end }
  }
  const start = new Date(filters.year, 0, 1)
  const end = new Date(filters.year + 1, 0, 1)
  return { gte: start, lt: end }
}

export class ExpenseRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * @description Verifica que el evento vinculado exista.
   */
  async eventExists(eventId: string): Promise<boolean> {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true },
    })
    return !!event
  }

  /**
   * @description Lista gastos aplicando mes/año, evento y categoría.
   */
  async findAll(filters: ExpenseFiltersInput = {}): Promise<ExpenseRecord[]> {
    const dateRange = buildDateRange(filters)
    const rows = await this.prisma.expense.findMany({
      where: {
        ...(dateRange ? { date: dateRange } : {}),
        ...(filters.eventId ? { eventId: filters.eventId } : {}),
        ...(filters.category ? { category: filters.category } : {}),
      },
      include: { event: { select: { name: true } } },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    })
    return rows.map((row) => this.toDto(row))
  }

  /**
   * @description Totales del período: mes, gastos de eventos y operativos.
   * El filtro de evento no aplica aquí porque los KPIs son mensuales.
   */
  async getSummary(filters: ExpenseFiltersInput = {}): Promise<ExpenseSummary> {
    const dateRange = buildDateRange(filters)
    const rows = await this.prisma.expense.findMany({
      where: {
        ...(dateRange ? { date: dateRange } : {}),
        ...(filters.category ? { category: filters.category } : {}),
      },
      select: { amount: true, eventId: true },
    })

    const monthTotal = rows.reduce((sum, r) => sum + r.amount, 0)
    const eventsTotal = rows
      .filter((r) => r.eventId !== null)
      .reduce((sum, r) => sum + r.amount, 0)

    return {
      monthTotal,
      eventsTotal,
      operationalTotal: monthTotal - eventsTotal,
      count: rows.length,
    }
  }

  /**
   * @description Crea un gasto.
   */
  async create(input: CreateExpenseInput): Promise<ExpenseRecord> {
    const row = await this.prisma.expense.create({
      data: {
        description: input.description.trim(),
        amount: input.amount,
        category: input.category,
        date: input.date ? new Date(input.date) : new Date(),
        method: input.method ?? null,
        notes: input.notes ?? null,
        eventId: input.eventId ?? null,
      },
      include: { event: { select: { name: true } } },
    })
    return this.toDto(row)
  }

  /**
   * @description Actualiza un gasto existente (campos parciales).
   */
  async update(input: UpdateExpenseInput): Promise<ExpenseRecord> {
    const data: Prisma.ExpenseUncheckedUpdateInput = {}

    if (input.description !== undefined) data.description = input.description.trim()
    if (input.amount !== undefined) data.amount = input.amount
    if (input.category !== undefined) data.category = input.category
    if (input.date !== undefined) data.date = new Date(input.date)
    if (input.method !== undefined) data.method = input.method
    if (input.notes !== undefined) data.notes = input.notes
    if (input.eventId !== undefined) data.eventId = input.eventId

    const row = await this.prisma.expense.update({
      where: { id: input.id },
      data,
      include: { event: { select: { name: true } } },
    })
    return this.toDto(row)
  }

  /**
   * @description Elimina un gasto.
   */
  async delete(id: string): Promise<boolean> {
    await this.prisma.expense.delete({ where: { id } })
    return true
  }

  /**
   * @description Convierte la fila de Prisma al DTO compartido.
   */
  private toDto(row: {
    id: string
    description: string
    amount: number
    category: string
    date: Date
    method: string | null
    notes: string | null
    eventId: string | null
    createdAt: Date
    updatedAt: Date
    event?: { name: string } | null
  }): ExpenseRecord {
    return {
      id: row.id,
      description: row.description,
      amount: row.amount,
      category: row.category as ExpenseRecord['category'],
      date: row.date.toISOString(),
      method: row.method,
      notes: row.notes,
      eventId: row.eventId,
      eventName: row.event?.name ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }
  }
}
