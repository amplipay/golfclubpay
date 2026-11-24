#!/usr/bin/env node
// Copies all GolfCRM data from MongoDB into the PostgreSQL tables.
//
//   MONGO_URI=mongodb://user:pass@127.0.0.1:27017/golfcrm?authSource=golfcrm \
//   DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/golfcrm \
//   npm run db:copy-from-mongo            # refuses if PostgreSQL already has data
//   npm run db:copy-from-mongo -- --replace   # empties the PostgreSQL tables first
//
// - Run `npm run db:migrate` first so the tables exist.
// - MongoDB is only read, never changed.
// - Every document keeps its _id (as a 24-character hex id), so links between
//   rows and any ids saved elsewhere keep working.
// - Fields the app no longer reads are dropped and listed in the report.
// - Documents that can't be stored (for example a missing required field) are
//   skipped and listed by _id, so they can be fixed and the copy re-run.
import "dotenv/config";
import { pathToFileURL } from "node:url";
import { MongoClient, ObjectId } from "mongodb";
import { prisma } from "../db/client.js";
import { specs } from "../db/models.js";

const BATCH = 1000;

// MongoDB collection -> Prisma model (and the matching field spec in db/models.js).
// Order matters only for readability; there are no foreign keys.
export const COLLECTIONS = [
  ["users", "user"],
  ["courses", "course"],
  ["membershipplans", "membershipPlan"],
  ["customers", "customer"],
  ["members", "member"],
  ["employees", "employee"],
  ["bookings", "booking"],
  ["timeslots", "timeSlot"],
  ["individualslots", "individualSlot"],
  ["payments", "payment"],
  ["products", "product"],
  ["rentals", "rental"],
  ["players", "player"],
  ["tournaments", "tournament"],
  ["contactenquiries", "contactEnquiry"],
];

// Which reference fields point at which table, for the dangling-reference check.
const REFERENCES = {
  customer: { plan: "membershipPlan" },
  member: { plan: "membershipPlan", course: "course" },
  booking: { customerId: "customer", course: "course", caddyId: "employee", slotIds: "individualSlot" },
  timeSlot: { course: "course" },
  individualSlot: { course: "course", customerId: "customer", timeSlotId: "timeSlot" },
  payment: { customerId: "customer", bookingId: "booking" },
  rental: { productId: "product", customerId: "customer" },
  tournament: { course: "course", participants: "player" },
};

const TIMESTAMPED = (model) => !["user", "individualSlot"].includes(model);

const hex = (v) => {
  if (v instanceof ObjectId) return v.toHexString();
  if (v && typeof v === "object" && v._bsontype === "ObjectId") return v.toHexString();
  if (typeof v === "string" && /^[0-9a-fA-F]{24}$/.test(v)) return v.toLowerCase();
  throw new Error(`not an ObjectId: ${JSON.stringify(v)}`);
};

const convert = (type, value, name) => {
  if (value === null || value === undefined) return value === undefined ? undefined : null;
  switch (type) {
    case "Ref":
      return hex(value);
    case "RefArray":
      return (Array.isArray(value) ? value : [value]).filter((v) => v != null).map(hex);
    case "Date": {
      const d = value instanceof Date ? value : new Date(value);
      if (Number.isNaN(d.getTime())) throw new Error(`${name}: invalid date ${JSON.stringify(value)}`);
      return d;
    }
    case "Int": {
      const n = Number(value);
      if (!Number.isInteger(n)) throw new Error(`${name}: expected a whole number, got ${JSON.stringify(value)}`);
      return n;
    }
    case "Float": {
      const n = Number(value);
      if (Number.isNaN(n)) throw new Error(`${name}: expected a number, got ${JSON.stringify(value)}`);
      return n;
    }
    case "Boolean":
      return Boolean(value);
    case "String":
      if (typeof value === "object" && !(value instanceof Date)) {
        throw new Error(`${name}: expected text, got ${JSON.stringify(value)}`);
      }
      return String(value);
    default:
      throw new Error(`unknown type ${type}`);
  }
};

/** One MongoDB document -> one row for prisma.createMany, or throws with the reason. */
export const toRow = (model, doc, dropped = new Map()) => {
  const spec = specs[model];
  const src = { ...doc };

  // Old seed data wrote some bookings with the unused tee-time model, which
  // called the customer "memberId".
  if (model === "booking" && src.customerId == null && src.memberId != null) {
    src.customerId = src.memberId;
  }

  const row = { id: hex(doc._id) };
  for (const [name, def] of Object.entries(spec)) {
    let value = convert(def.type, src[name], name);
    if (value === undefined) {
      if (typeof def.default === "function") value = def.default(row);
      else if (def.default !== undefined) value = def.default;
      else if (def.type === "RefArray") value = [];
    }
    if (def.required && (value === undefined || value === null || value === "")) {
      throw new Error(`missing required field "${name}"`);
    }
    if (value !== undefined) row[name] = value;
  }

  if (TIMESTAMPED(model)) {
    const created = doc.createdAt ? convert("Date", doc.createdAt, "createdAt") : doc._id.getTimestamp();
    row.createdAt = created;
    row.updatedAt = doc.updatedAt ? convert("Date", doc.updatedAt, "updatedAt") : created;
  } else if (model === "individualSlot") {
    row.created_at = doc.created_at ? convert("Date", doc.created_at, "created_at") : doc._id.getTimestamp();
  }

  const known = new Set([...Object.keys(spec), "_id", "__v", "createdAt", "updatedAt", "created_at"]);
  if (model === "booking") known.add("memberId");
  for (const key of Object.keys(doc)) {
    if (!known.has(key)) dropped.set(key, (dropped.get(key) || 0) + 1);
  }
  return row;
};

export const insertBatch = async (model, rows, skipped) => {
  try {
    await prisma[model].createMany({ data: rows });
    return rows.length;
  } catch {
    // Fall back to one row at a time to find the bad ones (e.g. duplicates).
    let ok = 0;
    for (const row of rows) {
      try {
        await prisma[model].create({ data: row });
        ok++;
      } catch (err) {
        skipped.push({ id: row.id, reason: err.message.split("\n").filter(Boolean).pop() });
      }
    }
    return ok;
  }
};

const main = async () => {
  const MONGO_URI = process.env.MONGO_URI;
  const REPLACE = process.argv.includes("--replace");
  if (!MONGO_URI) {
    console.error("Set MONGO_URI to the MongoDB connection string to copy from.");
    process.exit(1);
  }
  const mongo = new MongoClient(MONGO_URI);
  await mongo.connect();
  const db = mongo.db();
  console.log(`MongoDB database: ${db.databaseName}`);

  const existing = {};
  for (const [, model] of COLLECTIONS) existing[model] = await prisma[model].count();
  const nonEmpty = Object.entries(existing).filter(([, n]) => n > 0);
  if (nonEmpty.length && !REPLACE) {
    console.error(
      "PostgreSQL already has data in: " +
        nonEmpty.map(([m, n]) => `${m} (${n})`).join(", ") +
        "\nRe-run with --replace to empty these tables and copy again."
    );
    process.exit(1);
  }
  if (REPLACE) {
    await prisma.$transaction(COLLECTIONS.map(([, m]) => prisma[m].deleteMany()));
    console.log("Emptied the PostgreSQL tables (--replace).");
  }

  const collectionNames = new Set((await db.listCollections().toArray()).map((c) => c.name));
  const extra = [...collectionNames].filter(
    (n) => !COLLECTIONS.some(([c]) => c === n) && !n.startsWith("system.")
  );

  const report = [];
  let problems = 0;

  for (const [collection, model] of COLLECTIONS) {
    const result = { collection, model, inMongo: 0, copied: 0, skipped: [], dropped: new Map() };
    report.push(result);
    if (!collectionNames.has(collection)) continue;

    result.inMongo = await db.collection(collection).countDocuments();
    let batch = [];
    for await (const doc of db.collection(collection).find()) {
      try {
        batch.push(toRow(model, doc, result.dropped));
      } catch (err) {
        result.skipped.push({ id: String(doc._id), reason: err.message });
      }
      if (batch.length >= BATCH) {
        result.copied += await insertBatch(model, batch, result.skipped);
        batch = [];
      }
    }
    if (batch.length) result.copied += await insertBatch(model, batch, result.skipped);
    problems += result.skipped.length;
    console.log(`${collection.padEnd(18)} ${String(result.copied).padStart(7)} / ${result.inMongo} copied`);
  }

  // Check that every reference points at a row that exists (MongoDB never
  // enforced this, so old data may have some).
  console.log("\nChecking references...");
  const ids = {};
  const idsOf = async (model) =>
    (ids[model] ??= new Set((await prisma[model].findMany({ select: { id: true } })).map((r) => r.id)));
  const dangling = [];
  for (const [model, refs] of Object.entries(REFERENCES)) {
    const rows = await prisma[model].findMany({
      select: { id: true, ...Object.fromEntries(Object.keys(refs).map((f) => [f, true])) },
    });
    for (const [field, target] of Object.entries(refs)) {
      const targetIds = await idsOf(target);
      let count = 0;
      for (const row of rows) {
        const values = Array.isArray(row[field]) ? row[field] : [row[field]];
        if (values.some((v) => v && !targetIds.has(v))) count++;
      }
      if (count) dangling.push(`${model}.${field} -> ${target}: ${count} row(s) point at a missing ${target}`);
    }
  }

  console.log("\n===== Copy report =====");
  for (const r of report) {
    const status = r.copied === r.inMongo ? "OK" : "CHECK";
    console.log(`${status.padEnd(6)}${r.collection}: ${r.copied} of ${r.inMongo}`);
    for (const s of r.skipped.slice(0, 20)) console.log(`        skipped ${s.id}: ${s.reason}`);
    if (r.skipped.length > 20) console.log(`        ... and ${r.skipped.length - 20} more`);
    if (r.dropped.size) {
      const list = [...r.dropped].map(([k, n]) => `${k} (${n})`).join(", ");
      console.log(`        fields not copied (no longer used by the app): ${list}`);
    }
  }
  if (extra.length) console.log(`\nMongoDB collections not copied (not used by the app): ${extra.join(", ")}`);
  if (dangling.length) {
    console.log("\nReferences to missing rows (same as in MongoDB; the app shows these as empty):");
    for (const d of dangling) console.log(`  ${d}`);
  }
  console.log(problems ? `\n${problems} document(s) were skipped. See above.` : "\nAll documents copied.");

  await mongo.close();
  await prisma.$disconnect();
  process.exit(problems ? 2 : 0);
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(async (err) => {
    console.error("Copy failed:", err);
    await prisma.$disconnect();
    process.exit(1);
  });
}
