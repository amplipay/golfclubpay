// Tests for scripts/copy-mongo-to-postgres.js: MongoDB-shaped documents (real
// BSON ObjectIds and Dates) are converted and inserted, then read back through
// the same models the API uses.
//
//   TEST_DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/golfcrm_test npm test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ObjectId } from "mongodb";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DB = process.env.TEST_DATABASE_URL;
if (!DB || !new URL(DB).pathname.endsWith("_test")) {
  throw new Error("Set TEST_DATABASE_URL to a throwaway database whose name ends in _test.");
}
process.env.DATABASE_URL = DB;

let toRow, insertBatch, models, populate, prisma;

before(async () => {
  const pg = (await import("pg")).default;
  const admin = new pg.Client({ connectionString: DB });
  await admin.connect();
  await admin.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
  await admin.end();
  execSync("npx prisma migrate deploy", { cwd: ROOT, env: { ...process.env, DATABASE_URL: DB }, stdio: "pipe" });

  ({ toRow, insertBatch } = await import("../scripts/copy-mongo-to-postgres.js"));
  models = await import("../db/models.js");
  ({ populate } = await import("../db/populate.js"));
  ({ prisma } = await import("../db/client.js"));
});

after(async () => {
  await prisma?.$disconnect();
});

const copy = async (model, docs) => {
  const dropped = new Map();
  const skipped = [];
  const rows = [];
  for (const doc of docs) {
    try {
      rows.push(toRow(model, doc, dropped));
    } catch (err) {
      skipped.push({ id: String(doc._id), reason: err.message });
    }
  }
  const copied = rows.length ? await insertBatch(model, rows, skipped) : 0;
  return { copied, skipped, dropped };
};

const course = { _id: new ObjectId(), name: "Pine", courseNumber: "C1", capacity: 4, holes: 18, location: "NJ",
  createdAt: new Date("2026-01-02T03:04:05Z"), updatedAt: new Date("2026-01-03T00:00:00Z"), __v: 0 };
const plan = { _id: new ObjectId(), title: "Gold", description: "d", price: 599, numberOfDays: 30 };
const customer = { _id: new ObjectId(), role: "member", name: "Jane", phone: "+1", plan: plan._id,
  startDate: new Date("2026-01-01"), status: "ACTIVE", legacyNote: "old field", createdAt: new Date("2026-01-01") };

test("ids, references, dates and timestamps are kept", async () => {
  assert.equal((await copy("course", [course])).copied, 1);
  assert.equal((await copy("membershipPlan", [plan])).copied, 1);
  const res = await copy("customer", [customer]);
  assert.equal(res.copied, 1);
  assert.deepEqual([...res.dropped], [["legacyNote", 1]]);

  const c = await models.Course.findById(course._id.toHexString());
  assert.equal(c._id, course._id.toHexString());
  assert.equal(c.createdAt.toISOString(), "2026-01-02T03:04:05.000Z");
  assert.equal(c.updatedAt.toISOString(), "2026-01-03T00:00:00.000Z");

  const p = await models.MembershipPlan.findById(plan._id.toHexString());
  assert.equal(p.createdAt.getTime(), plan._id.getTimestamp().getTime(), "createdAt falls back to the id's time");

  const cu = await models.Customer.findById(customer._id.toHexString());
  await populate(cu, "plan", models.MembershipPlan, { select: "title" });
  assert.deepEqual(cu.plan, { _id: plan._id.toHexString(), title: "Gold" });
});

test("missing fields get their defaults; required ones are reported", async () => {
  const pay = { _id: new ObjectId(), customerId: customer._id, paidAmount: 10, paymentMode: "cash" };
  const noMode = { _id: new ObjectId(), customerId: customer._id, paidAmount: 10 };
  const res = await copy("payment", [pay, noMode]);
  assert.equal(res.copied, 1);
  assert.equal(res.skipped.length, 1);
  assert.match(res.skipped[0].reason, /paymentMode/);

  const saved = await models.Payment.findById(pay._id.toHexString());
  assert.equal(saved.isDeleted, false);
  assert.equal(saved.status, "success");
  assert.equal(saved.discount, 0);
});

test("duplicates of a unique field are skipped, the rest of the batch is kept", async () => {
  const a = { _id: new ObjectId(), role: "guest", name: "A", phone: "+9" };
  const b = { _id: new ObjectId(), role: "guest", name: "B", phone: "+9" };
  const c = { _id: new ObjectId(), role: "guest", name: "C", phone: "+8" };
  const res = await copy("customer", [a, b, c]);
  assert.equal(res.copied, 2);
  assert.equal(res.skipped.length, 1);
  assert.equal(res.skipped[0].id, b._id.toHexString());
});

test("bookings: slot lists, and old tee-time documents that used memberId", async () => {
  const slot = { _id: new ObjectId(), start: "2026-03-02 08:00", end: "2026-03-02 09:00", course: course._id,
    status: "booked", created_at: new Date("2026-02-01") };
  assert.equal((await copy("individualSlot", [slot])).copied, 1);

  const guest = { _id: new ObjectId(), customerId: customer._id, course: course._id, slotIds: [slot._id],
    groupSize: 2, paymentMode: "cash", amount: 50 };
  const teeTime = { _id: new ObjectId(), memberId: customer._id, course: course._id, groupSize: 4,
    startDateTime: new Date(), endDateTime: new Date(), isCaddy: true, status: "ACTIVE", totalAmount: 99 };
  const res = await copy("booking", [guest, teeTime]);
  assert.equal(res.copied, 2);
  assert.deepEqual(Object.fromEntries(res.dropped), {
    paymentMode: 1, amount: 1, startDateTime: 1, endDateTime: 1, isCaddy: 1, status: 1,
  });

  const g = await models.Booking.findById(guest._id.toHexString());
  assert.deepEqual(g.slotIds, [slot._id.toHexString()]);
  assert.equal(g.bookingStatus, "pending");
  await populate(g, "slotIds", models.IndividualSlot);
  assert.equal(g.slotIds[0].start, "2026-03-02 08:00");

  const t = await models.Booking.findById(teeTime._id.toHexString());
  assert.equal(t.customerId, customer._id.toHexString());
  assert.equal(t.totalAmount, 99);
});

test("bad values are reported, not silently changed", async () => {
  const half = { _id: new ObjectId(), productId: new ObjectId(), customerId: customer._id, quantity: 1.5,
    rentedDate: new Date() };
  const badRef = { _id: new ObjectId(), productId: "not-an-id", customerId: customer._id, rentedDate: new Date() };
  const res = await copy("rental", [half, badRef]);
  assert.equal(res.copied, 0);
  assert.match(res.skipped[0].reason, /whole number/);
  assert.match(res.skipped[1].reason, /ObjectId/);
});

test("users without timestamps and tournaments with participant lists", async () => {
  const user = { _id: new ObjectId(), firstName: "Old", email: "old@x.com", password: "$2a$10$abc", role: "Admin" };
  assert.equal((await copy("user", [user])).copied, 1);
  const u = await models.User.findById(user._id.toHexString());
  assert.equal(u.lastName, "");

  const player = { _id: new ObjectId(), name: "P", email: "p@x", phone: "1" };
  await copy("player", [player]);
  const t = { _id: new ObjectId(), name: "Open", startDate: new Date(), endDate: new Date(),
    participants: [player._id, new ObjectId()], participantsPlay: 4 };
  assert.equal((await copy("tournament", [t])).copied, 1);
  const saved = await models.Tournament.findById(t._id.toHexString());
  assert.equal(saved.participantsRequired, 4);
  await populate(saved, "participants", models.Player);
  assert.equal(saved.participants.length, 1, "missing players are dropped, like Mongoose populate");
});

test("new rows created after the copy get fresh ids in the same format", async () => {
  const created = await models.Course.create({ name: "New", courseNumber: "C2", capacity: 2, holes: 9, location: "X" });
  assert.match(created._id, /^[0-9a-f]{24}$/);
  assert.notEqual(created._id, course._id.toHexString());
});
