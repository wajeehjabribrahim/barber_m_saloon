import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  const email = process.env.OWNER_EMAIL?.toLowerCase();
  const password = process.env.OWNER_PASSWORD;
  if (!email || !password) throw new Error("Set OWNER_EMAIL and OWNER_PASSWORD in .env");
  if (password.length < 8) throw new Error("OWNER_PASSWORD must be at least 8 characters");

  const passwordHash = await bcrypt.hash(password, 12);
  await db.user.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, passwordHash, name: "المالك" },
  });
  await db.businessSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  if ((await db.service.count()) === 0) {
    await db.service.createMany({
      data: [
        { name: "قص شعر", price: "30.00", durationMinutes: 30 },
        { name: "حلاقة لحية", price: "20.00", durationMinutes: 15 },
        { name: "قص شعر + لحية", price: "45.00", durationMinutes: 40 },
        { name: "غسل شعر", price: "15.00", durationMinutes: 10 },
        { name: "تسريح", price: "20.00", durationMinutes: 15 },
      ],
    });
  }
  console.log("Seed complete. Owner:", email);
}

main().finally(() => db.$disconnect());
