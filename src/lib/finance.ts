import { Prisma } from "@prisma/client";

// Cash-only shop: a completed order counts as paid in full. Money is summed as Decimal.

const zero = () => new Prisma.Decimal(0);

export function orderTotal(items: { price: Prisma.Decimal; quantity: number }[]): Prisma.Decimal {
  return items.reduce((s, i) => s.plus(i.price.times(i.quantity)), zero());
}

export function sum(values: Prisma.Decimal[]): Prisma.Decimal {
  return values.reduce((s, v) => s.plus(v), zero());
}

export type DayRow = { day: string; count: number; sales: Prisma.Decimal; expenses: Prisma.Decimal; net: Prisma.Decimal };

/** Groups sales and expenses by "YYYY-MM-DD"; newest day first. */
export function summarize(
  sales: { day: string; total: Prisma.Decimal }[],
  expenses: { day: string; amount: Prisma.Decimal }[],
) {
  const days = new Map<string, DayRow>();
  const row = (day: string) => {
    let r = days.get(day);
    if (!r) days.set(day, (r = { day, count: 0, sales: zero(), expenses: zero(), net: zero() }));
    return r;
  };
  for (const s of sales) {
    const r = row(s.day);
    r.count++;
    r.sales = r.sales.plus(s.total);
  }
  for (const e of expenses) {
    const r = row(e.day);
    r.expenses = r.expenses.plus(e.amount);
  }
  const rows = [...days.values()].sort((a, b) => b.day.localeCompare(a.day));
  for (const r of rows) r.net = r.sales.minus(r.expenses);
  const salesTotal = sum(rows.map((r) => r.sales));
  const expensesTotal = sum(rows.map((r) => r.expenses));
  return { rows, count: sales.length, sales: salesTotal, expenses: expensesTotal, net: salesTotal.minus(expensesTotal) };
}
