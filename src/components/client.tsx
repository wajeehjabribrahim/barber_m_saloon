"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import Icon from "./Icon";

/** Re-renders the server page periodically while the tab is visible. */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const tick = () => { if (document.visibilityState === "visible") router.refresh(); };
    const id = setInterval(tick, seconds * 1000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [router, seconds]);
  return null;
}

/** Submit button that blocks double clicks and can ask for confirmation. */
export function SubmitButton({ children, className = "btn", confirmText, title }: { children: React.ReactNode; className?: string; confirmText?: string; title?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      className={className}
      title={title}
      disabled={pending}
      onClick={(e) => { if (confirmText && !window.confirm(confirmText)) e.preventDefault(); }}
    >
      {pending ? "..." : children}
    </button>
  );
}

export function PrintButton() {
  return <button type="button" className="btn" onClick={() => window.print()}><Icon name="print" size={18} /> طباعة</button>;
}
