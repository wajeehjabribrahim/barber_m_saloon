import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { ticketItems, ticketLabel } from "@/lib/queue";
import { Flash, PageHeader } from "@/components/ui";
import { PrintButton } from "@/components/client";

async function publicBaseUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, "");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

export default async function TicketQrPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  await requireOwner();
  const { id } = await params;
  const { ok } = await searchParams;
  const t = await db.queueTicket.findUnique({
    where: { id },
    include: { customer: true, order: { include: { items: true } }, appointment: { include: { items: true } } },
  });
  if (!t) notFound();
  const url = `${await publicBaseUrl()}/q/${t.publicToken}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 2, width: 260 });
  const isLocal = /\/\/(localhost|127\.|\[::1\])/.test(url);

  return (
    <>
      <PageHeader title="تذكرة الزبون">
        <PrintButton />
        <Link className="btn" href="/admin/queue">الطابور</Link>
      </PageHeader>
      <Flash ok={ok} />
      {isLocal && <div className="alert">هذا رابط محلي (localhost) ولن يفتح على جوال الزبون. اضبط APP_URL على عنوان الموقع بعد نشره.</div>}
      <div className="card max-w-sm mx-auto text-center">
        <div className="text-3xl font-bold" dir="ltr">{t.ticketNumber}</div>
        <div className="mb-2">{t.customer?.name ?? "زبون بدون تسجيل"} · <span className="badge">{ticketLabel[t.status]}</span></div>
        <div className="text-sm mb-3" style={{ color: "var(--muted)" }}>{ticketItems(t).map((i) => i.serviceName).join("، ")}</div>
        <div className="flex justify-center rounded-xl overflow-hidden" style={{ background: "#fff" }} dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="text-sm mt-3">امسح الرمز لمتابعة دورك</p>
        <a className="text-xs break-all underline" href={url} target="_blank" rel="noreferrer" dir="ltr">{url}</a>
        <div className="mt-3">
          <a className="btn btn-sm" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`رابط متابعة دورك (${t.ticketNumber}): ${url}`)}`}>إرسال الرابط عبر واتساب</a>
        </div>
      </div>
    </>
  );
}
