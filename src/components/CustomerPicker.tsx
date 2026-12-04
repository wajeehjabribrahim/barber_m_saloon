"use client";
import { useEffect, useRef, useState } from "react";
import { isPhoneQuery, matchCustomers, normalizeText, type PickCustomer } from "@/lib/search";

const muted = { color: "var(--muted)" };

/**
 * Search an existing customer by name or phone, or add a new one.
 * Submits `customerId`, or `newName` / `newPhone`.
 */
export default function CustomerPicker({ customers, required }: { customers: PickCustomer[]; required?: boolean }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<PickCustomer | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const matches = matchCustomers(customers, query);

  // A typed search that was never picked must not be silently dropped on submit.
  useEffect(() => {
    search.current?.setCustomValidity(query.trim() ? "اختر الزبون من القائمة أو أضفه كزبون جديد" : "");
  }, [query, selected, adding]);

  const pick = (c: PickCustomer) => { setSelected(c); setQuery(""); };
  const startNew = () => {
    const typed = query.trim();
    const asPhone = typed !== "" && isPhoneQuery(typed);
    setName(asPhone ? "" : typed);
    setPhone(asPhone ? normalizeText(typed) : "");
    setAdding(true);
    setQuery("");
  };

  if (selected) {
    return (
      <div className="field">
        الزبون
        <input type="hidden" name="customerId" value={selected.id} />
        <div className="card card-focus flex items-center gap-3" style={{ padding: 12, color: "var(--ink)" }}>
          <div className="flex-1 min-w-0">
            <div className="font-bold text-base">{selected.name}</div>
            {selected.phone && <div dir="ltr" className="text-right" style={muted}>{selected.phone}</div>}
          </div>
          <button type="button" className="btn btn-sm" onClick={() => setSelected(null)}>تغيير</button>
        </div>
      </div>
    );
  }

  if (adding) {
    return (
      <div className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="field">اسم الزبون الجديد
            <input className="input" name="newName" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required autoFocus />
          </label>
          <label className="field">جواله (اختياري)
            <input className="input" name="newPhone" type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
          </label>
        </div>
        <div><button type="button" className="btn btn-sm" onClick={() => setAdding(false)}>رجوع للبحث</button></div>
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      <label className="field">{required ? "الزبون" : "الزبون (اختياري)"}
        <input
          ref={search}
          className="input"
          type="search"
          value={query}
          placeholder="ابحث بالاسم أو رقم التلفون..."
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            if (matches.length === 1) pick(matches[0]);
          }}
        />
      </label>
      {query.trim() && (
        <div className="grid gap-1.5">
          {matches.map((c) => (
            <button key={c.id} type="button" className="btn !justify-between" onClick={() => pick(c)}>
              <span>{c.name}</span>
              <span dir="ltr" className="text-sm" style={muted}>{c.phone ?? ""}</span>
            </button>
          ))}
          {matches.length === 0 && <div className="text-sm" style={muted}>لا يوجد زبون بهذا البحث</div>}
        </div>
      )}
      <div><button type="button" className="btn btn-sm" onClick={startNew}>＋ زبون جديد</button></div>
    </div>
  );
}
