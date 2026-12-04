import { categoryLabel } from "@/lib/expenses";

type Values = { title?: string; category?: string; amount?: string; expenseDate?: string; description?: string };

export default function ExpenseFields({ v }: { v: Values }) {
  return (
    <>
      <label className="field">البيان<input className="input" name="title" defaultValue={v.title} required maxLength={150} /></label>
      <label className="field">التصنيف
        <select className="input" name="category" defaultValue={v.category ?? "OTHER"}>
          {Object.entries(categoryLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </label>
      <label className="field">المبلغ (₪)<input className="input" name="amount" type="number" step="0.01" min="0.01" defaultValue={v.amount} required /></label>
      <label className="field">التاريخ<input className="input" name="expenseDate" type="date" defaultValue={v.expenseDate} required /></label>
      <label className="field md:col-span-2">ملاحظات (اختياري)<input className="input" name="description" defaultValue={v.description} maxLength={500} /></label>
    </>
  );
}
