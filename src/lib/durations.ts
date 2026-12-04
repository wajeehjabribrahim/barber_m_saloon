// Haircut length typed by the owner, one field per service on the ticket (pure, unit tested).

export const durationField = (itemId: string) => `minutes_${itemId}`;

type Item = { id: string; durationMinutes: number; quantity: number };

/** Returns the new per-item minutes and their total, or null when a value is invalid. Missing fields keep the old value. */
export function readDurations(form: FormData, items: Item[]) {
  const changes: { id: string; durationMinutes: number }[] = [];
  let total = 0;
  for (const item of items) {
    const raw = form.get(durationField(item.id));
    const minutes = raw === null ? item.durationMinutes : Number(raw);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) return null;
    if (minutes !== item.durationMinutes) changes.push({ id: item.id, durationMinutes: minutes });
    total += minutes * item.quantity;
  }
  return { changes, total };
}
