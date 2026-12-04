import { durationField } from "@/lib/durations";

export default function DurationFields({ items }: { items: { id: string; serviceName: string; durationMinutes: number }[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map((i) => (
        <label key={i.id} className="field">مدة {i.serviceName} (دقيقة)
          <input className="input" type="number" inputMode="numeric" min="1" max="600" name={durationField(i.id)} defaultValue={i.durationMinutes} required />
        </label>
      ))}
    </div>
  );
}
