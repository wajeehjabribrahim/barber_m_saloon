import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { Flash, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import ExpenseFields from "@/components/ExpenseFields";
import { deleteExpense, updateExpense } from "../actions";

export default async function ExpensePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  await requireOwner();
  const { id } = await params;
  const { error } = await searchParams;
  const e = await db.expense.findUnique({ where: { id } });
  if (!e) notFound();
  return (
    <>
      <PageHeader title="تعديل مصروف">
        <Link className="btn" href="/admin/expenses">رجوع</Link>
      </PageHeader>
      <Flash error={error} />
      <form action={updateExpense.bind(null, e.id)} className="card grid gap-3 md:grid-cols-2 mb-6">
        <ExpenseFields v={{ title: e.title, category: e.category, amount: e.amount.toFixed(2), expenseDate: e.expenseDate.toISOString().slice(0, 10), description: e.description ?? "" }} />
        <div><SubmitButton className="btn btn-primary">حفظ التعديلات</SubmitButton></div>
      </form>
      <form action={deleteExpense.bind(null, e.id)}>
        <SubmitButton className="btn btn-bad btn-sm" confirmText="حذف هذا المصروف نهائياً؟">حذف المصروف</SubmitButton>
      </form>
    </>
  );
}
