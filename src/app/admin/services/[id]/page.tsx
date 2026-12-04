import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { Flash, PageHeader } from "@/components/ui";
import { deleteService, updateService } from "../actions";

export default async function ServicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireOwner();
  const { id } = await params;
  const { error, ok } = await searchParams;
  const s = await db.service.findUnique({ where: { id } });
  if (!s) notFound();
  return (
    <>
      <PageHeader title={s.name}>
        <Link className="btn" href="/admin/services">رجوع</Link>
      </PageHeader>
      <Flash error={error} ok={ok} />
      <form action={updateService.bind(null, s.id)} className="card grid gap-3 md:grid-cols-2 mb-6">
        <label className="field">اسم الخدمة<input className="input" name="name" defaultValue={s.name} required maxLength={100} /></label>
        <label className="field">السعر (₪)<input className="input" name="price" type="number" step="0.01" min="0" defaultValue={Number(s.price)} required /></label>
        <label className="field">المدة (دقيقة)<input className="input" name="durationMinutes" type="number" min="1" max="600" defaultValue={s.durationMinutes} required /></label>
        <label className="field">وصف<input className="input" name="description" defaultValue={s.description ?? ""} maxLength={500} /></label>
        <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={s.active} /> خدمة فعّالة</label>
        <div><button className="btn btn-primary">حفظ التعديلات</button></div>
      </form>
      <form action={deleteService.bind(null, s.id)}>
        <button className="btn btn-bad btn-sm">حذف الخدمة</button>
      </form>
    </>
  );
}
