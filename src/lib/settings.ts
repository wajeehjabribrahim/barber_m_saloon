import { db } from "@/lib/db";

export async function getSettings() {
  return db.businessSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
}

/** Read-only variant for pages reachable without signing in. */
export async function getShopName() {
  const s = await db.businessSettings.findUnique({ where: { id: 1 }, select: { shopName: true } });
  return s?.shopName ?? "BarberFlow";
}
