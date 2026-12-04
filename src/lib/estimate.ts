// Pure queue logic (no database access) so it can be unit tested.

/** Assumed minutes left once a haircut runs past its expected length. */
export const OVERRUN_MINUTES = 5;

/** `notBefore` is the booked time of an appointment; `startedAt` is set while on the chair. */
export type Queued = { id: string; durationMinutes: number; notBefore?: Date; startedAt?: Date | null };
export type Estimate = { peopleAhead: number; waitMinutes: number; remainingMinutes?: number };

/**
 * Sort key inside one day. A manual move stores `position`; until then a ticket sorts by its
 * expected time (appointment time, or arrival for walk-ins) in seconds relative to the queue date.
 */
export function orderKey(position: number, expectedAt: Date, queueDate: Date): number {
  return position !== 0 ? position : Math.floor((expectedAt.getTime() - queueDate.getTime()) / 1000);
}

/** `queue` must already be in order; the first ticket is the next one to be served. */
export function estimateQueue(queue: Queued[], bufferMinutes: number, now: Date): Map<string, Estimate> {
  const result = new Map<string, Estimate>();
  let free = 0; // minutes from now until the chair is free
  queue.forEach((t, index) => {
    if (index === 0 && t.startedAt) {
      const left = Math.ceil(t.durationMinutes - (now.getTime() - t.startedAt.getTime()) / 60_000);
      free = left > 0 ? left : OVERRUN_MINUTES;
      result.set(t.id, { peopleAhead: 0, waitMinutes: 0, remainingMinutes: free });
      return;
    }
    const booked = t.notBefore ? Math.max(0, Math.ceil((t.notBefore.getTime() - now.getTime()) / 60_000)) : 0;
    const waitMinutes = Math.max(index === 0 ? 0 : free + bufferMinutes, booked);
    result.set(t.id, { peopleAhead: index, waitMinutes });
    free = Math.max(free, booked) + t.durationMinutes;
  });
  return result;
}

/** Approximate wording; never promises an exact time. */
export function waitRange(minutes: number): string {
  if (minutes <= 0) return "دورك التالي";
  if (minutes < 10) return "أقل من 10 دقائق";
  const low = Math.floor(minutes / 5) * 5;
  return `حوالي ${low}–${low + 10} دقيقة`;
}
