import type { TicketStatus } from "@prisma/client";

/**
 * State of the public tracking page. Only "live" and "upcoming" refresh themselves, so that
 * pages left open on customers' phones don't keep the database awake.
 */
export type Tracking = "live" | "upcoming" | "started" | "completed" | "cancelled" | "expired";

export function trackingState(status: TicketStatus, queueDate: Date, today: Date): Tracking {
  if (status === "COMPLETED") return "completed";
  if (status === "CANCELLED" || status === "NO_SHOW") return "cancelled";
  if (queueDate < today) return "expired";
  if (status === "IN_SERVICE") return "started";
  return queueDate > today ? "upcoming" : "live";
}
