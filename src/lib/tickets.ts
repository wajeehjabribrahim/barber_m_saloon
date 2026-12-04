import { randomBytes, randomInt } from "crypto";
import type { Prisma } from "@prisma/client";

export const newPublicToken = () => randomBytes(24).toString("base64url");

/**
 * A random number unused on that queue day (BF-4827). Deliberately not sequential,
 * so a customer cannot work out how many others the shop served.
 */
export async function nextTicketNumber(tx: Prisma.TransactionClient, queueDate: Date) {
  const rows = await tx.queueTicket.findMany({ where: { queueDate }, select: { ticketNumber: true } });
  const taken = new Set(rows.map((r) => r.ticketNumber));
  for (;;) {
    const candidate = `BF-${randomInt(1000, 10000)}`;
    if (!taken.has(candidate)) return candidate;
  }
}
