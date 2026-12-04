import Link from "next/link";

export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl md:text-3xl font-bold">{title}</h1>
        <div className="rule" />
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function Flash({ error, ok }: { error?: string; ok?: string }) {
  return (
    <>
      {error && <div className="alert">{error}</div>}
      {ok && <div className="ok-alert">{ok}</div>}
    </>
  );
}

export function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="card">
      <div className="text-sm" style={{ color: "var(--muted)" }}>{label}</div>
      <div className="display text-xl md:text-3xl font-bold my-1 break-words">{value}</div>
      {sub && <div className="text-xs" style={{ color: "var(--muted)" }}>{sub}</div>}
    </div>
  );
}

export function ComingSoon({ title, phase }: { title: string; phase: string }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="card text-center py-10" style={{ color: "var(--muted)" }}>
        هذه الصفحة ضمن {phase} من خطة التطوير، وستُبنى لاحقاً.
        <div className="mt-3">
          <Link className="btn" href="/admin/dashboard">العودة للوحة التحكم</Link>
        </div>
      </div>
    </>
  );
}
