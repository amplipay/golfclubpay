#!/usr/bin/env node
// Replaces any password still stored in plain text with a bcrypt hash of the same
// password, so those users keep logging in with what they use today.
//
//   node scripts/hash-plaintext-passwords.js            # shows how many would change
//   node scripts/hash-plaintext-passwords.js --apply    # changes them
//
// Login only accepts bcrypt hashes, so run this with --apply before deploying
// that change. It is safe to run more than once: hashed passwords are skipped.
import "dotenv/config";
import { pathToFileURL } from "node:url";
import bcrypt from "bcryptjs";
import { prisma } from "../db/client.js";

export async function hashPlaintextPasswords({ apply = false } = {}) {
  const users = await prisma.user.findMany({ select: { id: true, password: true } });
  const plain = users.filter((u) => typeof u.password === "string" && !u.password.startsWith("$2"));
  if (apply) {
    for (const u of plain) {
      await prisma.user.update({ where: { id: u.id }, data: { password: await bcrypt.hash(u.password, 10) } });
    }
  }
  return { checked: users.length, plaintext: plain.length, changed: apply ? plain.length : 0 };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const apply = process.argv.includes("--apply");
  hashPlaintextPasswords({ apply })
    .then((r) => {
      console.log(`Users checked: ${r.checked}. Plain text passwords: ${r.plaintext}. Hashed now: ${r.changed}.`);
      if (!apply && r.plaintext) console.log("Run again with --apply to hash them.");
    })
    .catch((err) => { console.error(err.message); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
}
