#!/usr/bin/env node
// Moves government ID images that were uploaded before this change out of the
// public uploads/images folder into uploads/private/gov-id, gives each a random
// name, and points the customer record at the new, staff-only address.
//
//   node scripts/move-gov-id-images.js            # shows what would move
//   node scripts/move-gov-id-images.js --apply    # moves them
//
// Run from the golfBE folder, the same folder the API runs from. Safe to run
// more than once: records already moved are skipped.
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { pathToFileURL } from "node:url";
import { prisma } from "../db/client.js";
import { PUBLIC_UPLOAD_DIR, GOV_ID_DIR, govIdPath } from "../middleware/FileHandler.js";

const EXT = { ".jpg": ".jpg", ".jpeg": ".jpg", ".png": ".png" };

export async function moveGovIdImages({ apply = false } = {}) {
  const rows = await prisma.customer.findMany({
    where: { govId: { startsWith: "/images/" } },
    select: { id: true, govId: true },
  });
  const report = { found: rows.length, moved: 0, missing: [] };
  if (apply) fs.mkdirSync(GOV_ID_DIR, { recursive: true });
  for (const row of rows) {
    const oldName = path.basename(row.govId);
    const from = path.join(PUBLIC_UPLOAD_DIR, oldName);
    const ext = EXT[path.extname(oldName).toLowerCase()];
    if (!ext || !fs.existsSync(from)) {
      report.missing.push(row.id);
      continue;
    }
    if (!apply) continue;
    const newName = crypto.randomUUID() + ext;
    fs.copyFileSync(from, path.join(GOV_ID_DIR, newName));
    await prisma.customer.update({ where: { id: row.id }, data: { govId: govIdPath(newName) } });
    fs.unlinkSync(from);
    report.moved++;
  }
  return report;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const apply = process.argv.includes("--apply");
  moveGovIdImages({ apply })
    .then((r) => {
      console.log(`Customers with a public ID image: ${r.found}. Moved now: ${r.moved}.`);
      if (r.missing.length) console.log(`No usable file for customers: ${r.missing.join(", ")}`);
      if (!apply && r.found) console.log("Run again with --apply to move them.");
    })
    .catch((err) => { console.error(err.message); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
}
