import Link from "next/link";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { dateKey, isMonthKey, monthRange } from "@/lib/time";
import { sum } from "@/lib/finance";
import { money } from "@/lib/format";
import { categoryLabel } from "@/lib/expenses";
import { Flash, PageHeader, Stat } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import ExpenseFields from "@/components/ExpenseFields";
import { createExpense } from "./actions";

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ month?: string; error?: string; ok?: string }> }) {
  await requireOwner();
  const s = await getSettings();
  const sp = await searchParams;
  const today = dateKey(new Date(), s.timezone);
  const month = isMonthKey(sp.month) ? sp.month : today.slice(0, 7);
  const list = await db.expense.findMany({
    where: { expenseDate: monthRange(month, s.timezone).dates },
    orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
  });
  const byCategory = Object.entries(categoryLabel)
    .map(([k, label]) => ({ label, total: sum(list.filter((e) => e.category === k).map((e) => e.amount)) }))
    .filter((c) => !c.total.isZero());

  return (
    <>
      <PageHeader title="المصروفات" />
      <Flash error={sp.error} ok={sp.ok} />
      <details className="card mb-4">
        <summary className="cursor-pointer font-bold">＋ مصروف جديد</summary>
        <form action={createExpense} className="grid gap-3 mt-3 md:grid-cols-2">
          <ExpenseFields v={{ expenseDate: today }} />
          <div><SubmitButton className="btn btn-primary">حفظ</SubmitButton></div>
        </form>
      </details>
      <form className="flex gap-2 mb-4">
        <input className="input" style={{ maxWidth: 220 }} type="month" name="month" defaultValue={month} />
        <button className="btn">عرض</button>
      </form>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4 mb-4">
        <Stat label="إجمالي الشهر" value={money(sum(list.map((e) => e.amount)), s.currency)} sub={`${list.length} بند`} />
        {byCategory.map((c) => <Stat key={c.label} label={c.label} value={money(c.total, s.currency)} />)}
      </div>
      <div className="tw">
        {list.length === 0 ? <div className="p-6 text-center" style={{ color: "var(--muted)" }}>لا مصروفات في هذا الشهر</div> : (
          <table>
            <thead><tr><th>التاريخ</th><th>البيان</th><th>التصنيف</th><th>المبلغ</th><th></th></tr></thead>
            <tbody>{list.map((e) => (
              <tr key={e.id}>
                <td data-label="التاريخ" dir="ltr" className="text-right">{e.expenseDate.toISOString().slice(0, 10)}</td>
                <td data-label="البيان">{e.title}</td>
                <td data-label="التصنيف"><span className="badge">{categoryLabel[e.category]}</span></td>
                <td data-label="المبلغ">{money(e.amount, s.currency)}</td>
                <td data-label=""><Link className="btn btn-sm" href={`/admin/expenses/${e.id}`}>تعديل</Link></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
