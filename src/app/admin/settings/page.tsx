import { requireOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { Flash, PageHeader } from "@/components/ui";
import { saveSettings } from "./actions";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireOwner();
  const { error, ok } = await searchParams;
  const s = await getSettings();
  return (
    <>
      <PageHeader title="إعدادات الصالون" />
      <Flash error={error} ok={ok} />
      <form action={saveSettings} className="card grid gap-3 max-w-2xl md:grid-cols-2">
        <label className="field">اسم الصالون<input className="input" name="shopName" defaultValue={s.shopName} required maxLength={100} /></label>
        <label className="field">الهاتف<input className="input" name="phone" dir="ltr" defaultValue={s.phone ?? ""} maxLength={30} /></label>
        <label className="field">رقم واتساب (بصيغة دولية بدون +، مثال 972501234567)
          <input className="input" name="whatsapp" dir="ltr" defaultValue={s.whatsapp ?? ""} maxLength={20} />
        </label>
        <label className="field">العنوان<input className="input" name="address" defaultValue={s.address ?? ""} maxLength={200} /></label>
        <label className="field">الموقع على الخريطة (اسم المكان كما يظهر على خرائط جوجل، أو رابطه)
          <input className="input" name="mapPlace" defaultValue={s.mapPlace ?? ""} maxLength={500} />
        </label>
        <label className="field">العملة<input className="input" name="currency" defaultValue={s.currency} maxLength={3} dir="ltr" /></label>
        <label className="field">المنطقة الزمنية<input className="input" name="timezone" defaultValue={s.timezone} dir="ltr" /></label>
        <label className="field">وقت إضافي للتقدير (دقائق)<input className="input" name="bufferMinutes" type="number" min="0" max="120" defaultValue={s.bufferMinutes} /></label>
        <div className="md:col-span-2"><button className="btn btn-primary">حفظ</button></div>
      </form>
    </>
  );
}
