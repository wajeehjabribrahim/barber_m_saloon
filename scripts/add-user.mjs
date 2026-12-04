// Adds a sign-in account (or resets its password). Run: npm run user:add
// The password is typed here by the person running it and is never passed on the command line.
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

let hidden = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const rl = createInterface({ input: process.stdin, output, terminal: true });

const ask = (label, secret = false) =>
  new Promise((resolve) => {
    rl.question(label, (answer) => {
      if (secret) process.stdout.write("\n");
      hidden = false;
      resolve(answer);
    });
    hidden = secret;
  });

const db = new PrismaClient();
try {
  const email = (await ask("Email: ")).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("That is not a valid email.");
  const password = await ask("Password (8+ characters, hidden while typing): ", true);
  if (password.length < 8) throw new Error("The password must be at least 8 characters.");
  if (password !== (await ask("Repeat password: ", true))) throw new Error("The two passwords do not match.");

  const existed = await db.user.findUnique({ where: { email }, select: { id: true } });
  const passwordHash = await bcrypt.hash(password, 12);
  await db.user.upsert({ where: { email }, update: { passwordHash }, create: { email, passwordHash, name: "المالك" } });
  console.log(existed ? `Password updated for ${email}` : `Account created: ${email}`);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  rl.close();
  await db.$disconnect();
}
