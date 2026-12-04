// End-to-end API tests against a real PostgreSQL database.
//
//   TEST_DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/golfcrm_test npm test
//
// The test database is wiped and re-migrated at the start of every run. As a
// guard, its name must end in "_test".
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DB = process.env.TEST_DATABASE_URL;
if (!DB) throw new Error("Set TEST_DATABASE_URL to a throwaway PostgreSQL database.");
if (!new URL(DB).pathname.endsWith("_test")) {
  throw new Error("TEST_DATABASE_URL must point at a database whose name ends in _test.");
}

const PORT = 46000 + Math.floor(Math.random() * 1000);
const BASE = `http://127.0.0.1:${PORT}/api`;
const env = {
  ...process.env,
  DATABASE_URL: DB,
  PORT: String(PORT),
  JWT_SECRET: "test-secret-0123456789abcdef0123456789",
  DEFAULT_FIRSTNAME: "Default",
  DEFAULT_EMAIL: "admin@test.local",
  DEFAULT_PASSWORD: "admin-pass",
  CORS_ORIGINS: "https://admin.test",
};

let server;
let token;
const ids = {};

const api = async (method, url, body) => {
  const res = await fetch(BASE + url, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  return { http: res.status, ...json };
};

const isId = (v) => typeof v === "string" && /^[0-9a-f]{24}$/.test(v);

before(async () => {
  const pg = (await import("pg")).default;
  const admin = new pg.Client({ connectionString: DB });
  await admin.connect();
  await admin.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
  await admin.end();
  execSync("npx prisma migrate deploy", { cwd: ROOT, env, stdio: "pipe" });

  // A SuperAdmin to log in with (contact enquiries need that role).
  process.env.DATABASE_URL = DB;
  const { User } = await import("../db/models.js");
  const bcrypt = (await import("bcryptjs")).default;
  await User.create({
    firstName: "Super",
    lastName: "Admin",
    email: "Super@Test.local",
    password: await bcrypt.hash("super-pass", 10),
    role: "SuperAdmin",
  });

  server = spawn(process.execPath, ["app.js"], { cwd: ROOT, env, stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  server.stderr.on("data", (d) => (log += d));
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`server did not start:\n${log}`)), 20000);
    server.stdout.on("data", (d) => {
      log += d;
      if (String(d).includes("Server is running")) {
        clearTimeout(timer);
        resolve();
      }
    });
  });
});

after(async () => {
  server?.kill();
  const { prisma } = await import("../db/client.js");
  await prisma.$disconnect();
});

test("auth: login is case-insensitive and hides the password", async () => {
  const bad = await api("POST", "/auth/login", { email: "super@test.local", password: "nope" });
  assert.equal(bad.status, 401);

  const res = await api("POST", "/auth/login", { email: "super@test.LOCAL", password: "super-pass" });
  assert.equal(res.status, 201);
  assert.ok(res.additionalData, "token returned");
  assert.ok(isId(res.data._id));
  assert.equal(res.data.password, undefined);
  token = res.additionalData;
  ids.me = res.data._id;
});

test("auth: default admin was created with a hashed password and can log in", async () => {
  const saved = token;
  token = null;
  const res = await api("POST", "/auth/login", { email: "admin@test.local", password: "admin-pass" });
  token = saved;
  assert.equal(res.status, 201);
  assert.equal(res.data.role, "Admin");
});

test("auth: profile, update and change password", async () => {
  const profile = await api("GET", `/auth/profile/${ids.me}`);
  assert.equal(profile.status, 200);
  assert.equal(profile.data.email, "Super@Test.local");

  const upd = await api("PUT", `/auth/update/${ids.me}`, { phone: " 555 " });
  assert.equal(upd.data.phone, "555");

  const cp = await api("PUT", `/auth/change-password/${ids.me}`, {
    currentPassword: "super-pass",
    newPassword: "super-pass-2",
  });
  assert.equal(cp.status, 200);
  const relog = await api("POST", "/auth/login", { email: "super@test.local", password: "super-pass-2" });
  assert.equal(relog.status, 201);
  token = relog.additionalData;
});

test("security: a user can only read and change their own account, and never their role", async () => {
  const { User } = await import("../db/models.js");
  const bcrypt = (await import("bcryptjs")).default;
  const member = await User.create({
    firstName: "Mo", email: "mo@test.local", password: await bcrypt.hash("mo-pass", 10), role: "Member",
  });
  const saved = token;
  try {
    token = (await api("POST", "/auth/login", { email: "mo@test.local", password: "mo-pass" })).additionalData;
    assert.ok(token);

    // Someone else's account: refused.
    assert.equal((await api("GET", `/auth/profile/${ids.me}`)).http, 403);
    assert.equal((await api("PUT", `/auth/update/${ids.me}`, { firstName: "Hacked" })).http, 403);
    assert.equal(
      (await api("PUT", `/auth/change-password/${ids.me}`, { currentPassword: "x", newPassword: "y" })).http,
      403
    );

    // Own account: role and password can't be set through the profile update.
    const upd = await api("PUT", `/auth/update/${member._id}`, { firstName: "Moe", role: "SuperAdmin", password: "new" });
    assert.equal(upd.status, 200);
    assert.equal(upd.data.firstName, "Moe");
    assert.equal(upd.data.password, undefined);
    const row = await User.findById(member._id);
    assert.equal(row.role, "Member");
    assert.ok(await bcrypt.compare("mo-pass", row.password), "password unchanged");

    const profile = await api("GET", `/auth/profile/${member._id}`);
    assert.equal(profile.status, 200);
    assert.equal(profile.data.password, undefined);

    // An email already used by another account is refused.
    const clash = await api("PUT", `/auth/update/${member._id}`, { email: "SUPER@test.local" });
    assert.equal(clash.status, 400);
  } finally {
    token = saved;
  }

  // Admins may still read another user's profile.
  const asAdmin = await api("GET", `/auth/profile/${member._id}`);
  assert.equal(asAdmin.status, 200);
  assert.equal(asAdmin.data.password, undefined);
});

test("security: a password stored in plain text no longer logs in until the script hashes it", async () => {
  const { User } = await import("../db/models.js");
  await User.create({ firstName: "Old", email: "old@test.local", password: "old-plain-pw", role: "Staff" });
  const saved = token;
  token = null;
  try {
    assert.equal((await api("POST", "/auth/login", { email: "old@test.local", password: "old-plain-pw" })).status, 401);
    const { hashPlaintextPasswords } = await import("../scripts/hash-plaintext-passwords.js");
    const dry = await hashPlaintextPasswords();
    assert.equal(dry.plaintext, 1);
    assert.equal(dry.changed, 0);
    assert.equal((await hashPlaintextPasswords({ apply: true })).changed, 1);
    assert.equal((await hashPlaintextPasswords({ apply: true })).changed, 0, "safe to run again");
    const res = await api("POST", "/auth/login", { email: "old@test.local", password: "old-plain-pw" });
    assert.equal(res.status, 201);
  } finally {
    token = saved;
  }
});

test("security: only the admin and landing sites may call the API from a browser", async () => {
  const ok = await fetch(BASE + "/auth/login", { method: "OPTIONS", headers: { Origin: "https://admin.test", "Access-Control-Request-Method": "POST" } });
  assert.equal(ok.headers.get("access-control-allow-origin"), "https://admin.test");
  const evil = await fetch(BASE + "/auth/login", { method: "OPTIONS", headers: { Origin: "https://evil.example", "Access-Control-Request-Method": "POST" } });
  assert.equal(evil.headers.get("access-control-allow-origin"), null);
});

test("courses: CRUD, validation and Mongo-style JSON", async () => {
  const created = await api("POST", "/courses/create", {
    name: "  Pine Valley ",
    courseNumber: "C1",
    capacity: "4",
    holes: 18,
    location: "NJ",
    unknownField: "dropped",
  });
  assert.equal(created.status, 201);
  const c = created.data;
  assert.ok(isId(c._id));
  assert.equal(c.name, "Pine Valley");
  assert.equal(c.capacity, 4);
  assert.equal(c.__v, 0);
  assert.equal(c.unknownField, undefined);
  assert.ok(c.createdAt && c.updatedAt);
  ids.course = c._id;

  const invalid = await api("POST", "/courses/create", {
    name: "X", courseNumber: "C2", capacity: 3, holes: 18, location: "Y",
  });
  assert.equal(invalid.status, 500, "capacity must be 2 or 4");

  const dup = await api("POST", "/courses/create", {
    name: "X", courseNumber: "C1", capacity: 2, holes: 9, location: "Y",
  });
  assert.equal(dup.status, 500, "courseNumber is unique");

  const upd = await api("PUT", `/courses/update/${ids.course}`, { location: "New Jersey" });
  assert.equal(upd.status, 200);
  assert.equal(upd.data.location, "New Jersey");

  const missing = await api("PUT", `/courses/update/0123456789abcdef01234567`, { location: "x" });
  assert.equal(missing.status, 404);
  const garbage = await api("PUT", `/courses/update/not-an-id`, { location: "x" });
  assert.equal(garbage.status, 404);

  const extra = await api("POST", "/courses/create", {
    name: "Temp", courseNumber: "C9", capacity: 2, holes: 9, location: "Z",
  });
  const del = await api("DELETE", `/courses/delete/${extra.data._id}`);
  assert.equal(del.status, 200);
  assert.equal(del.data._id, extra.data._id);

  const all = await api("GET", "/courses/get-all");
  assert.equal(all.data.length, 1);
});

test("membership plans: CRUD", async () => {
  const p = await api("POST", "/plan/create", {
    title: "Gold", description: "All access", price: "599.5", numberOfDays: 30,
  });
  assert.equal(p.status, 201);
  assert.equal(p.data.price, 599.5);
  ids.plan = p.data._id;
  const got = await api("GET", `/plan/get/${ids.plan}`);
  assert.equal(got.data.title, "Gold");
  const upd = await api("PUT", `/plan/update/${ids.plan}`, { price: 650 });
  assert.equal(upd.data.price, 650);
  const all = await api("GET", "/plan/get-all");
  assert.equal(all.data.length, 1);
});

test("customers: create member with login, populate plan, update, status, delete", async () => {
  const res = await api("POST", "/customer/create", {
    role: "member",
    name: "Jane Q Doe",
    email: "Jane@Example.com",
    phone: "+15550001",
    plan: ids.plan,
    startDate: "2026-01-01",
    password: "member-pass",
    gender: "female",
  });
  assert.equal(res.status, 201);
  ids.customer = res.data._id;
  assert.equal(res.data.plan, ids.plan);
  assert.equal(res.data.status, "INACTIVE");
  assert.equal(new Date(res.data.expiryDate).toISOString().slice(0, 10), "2026-01-30");

  const dupe = await api("POST", "/customer/create", {
    role: "member", name: "Other", phone: "+15550001", plan: ids.plan, startDate: "2026-01-01",
  });
  assert.equal(dupe.status, 409);

  const all = await api("GET", "/customer/get-all");
  assert.deepEqual(all.data[0].plan, { _id: ids.plan, title: "Gold" });

  const one = await api("GET", `/customer/${ids.customer}`);
  assert.equal(one.data.plan.title, "Gold");

  const st = await api("PUT", `/customer/update-status/${ids.customer}`, { status: "active" });
  assert.equal(st.data.status, "ACTIVE");
  const badSt = await api("PUT", `/customer/update-status/${ids.customer}`, { status: "x" });
  assert.equal(badSt.status, 400);

  const upd = await api("PUT", `/customer/update/${ids.customer}`, { startDate: "2026-02-01" });
  assert.equal(new Date(upd.data.expiryDate).toISOString().slice(0, 10), "2026-03-03");

  // The member's login account works.
  const saved = token;
  token = null;
  const login = await api("POST", "/auth/login", { email: "jane@example.com", password: "member-pass" });
  token = saved;
  assert.equal(login.status, 201);
  assert.equal(login.data.role, "Member");
  assert.equal(login.data.firstName, "Jane");
  assert.equal(login.data.lastName, "Q Doe");

  const tmp = await api("POST", "/customer/create", {
    role: "member", name: "Temp", email: "temp@x.com", phone: "+15559999",
    plan: ids.plan, startDate: "2026-01-01", password: "p",
  });
  const del = await api("DELETE", `/customer/delete/${tmp.data._id}`);
  assert.equal(del.status, 200);
  token = null;
  const gone = await api("POST", "/auth/login", { email: "temp@x.com", password: "p" });
  token = saved;
  assert.equal(gone.status, 404, "member login removed with the customer");
});

test("security: ID images are private, get random names, and old public ones can be moved", async () => {
  const fs = await import("node:fs");
  const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a0e5a3a90000000049454e44ae426082", "hex");
  const form = new FormData();
  for (const [k, v] of Object.entries({ role: "member", name: "Id Owner", phone: "+15550777", plan: ids.plan, startDate: "2026-01-01" })) form.append(k, v);
  // A hostile file name: it must neither leave the upload folder nor keep its .html extension.
  form.append("govId", new Blob([png], { type: "image/png" }), "../../evil.html");
  const res = await (await fetch(BASE + "/customer/create", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form })).json();
  assert.equal(res.status, 201);
  const govId = res.data.govId;
  assert.match(govId, /^\/api\/files\/gov-id\/[0-9a-f-]{36}\.png$/);
  const name = govId.split("/").pop();
  const stored = path.join(ROOT, "uploads", "private", "gov-id", name);
  assert.ok(fs.existsSync(stored));
  assert.ok(!fs.existsSync(path.join(ROOT, "evil.html")));

  const origin = BASE.replace(/\/api$/, "");
  assert.equal((await fetch(`${origin}/images/${name}`)).status, 404, "not in the public folder");
  assert.equal((await fetch(origin + govId)).status, 401, "needs sign in");
  const seen = await fetch(origin + govId, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(seen.status, 200);
  assert.equal(seen.headers.get("content-type"), "image/png");
  assert.equal((await fetch(`${origin}/api/files/gov-id/..%2F..%2Fapp.js`, { headers: { Authorization: `Bearer ${token}` } })).status, 404);

  // An image uploaded before this change, still in the public folder.
  const { prisma } = await import("../db/client.js");
  const oldName = `old-id-${Date.now()}.jpeg`;
  const oldFile = path.join(ROOT, "uploads", "images", oldName);
  fs.writeFileSync(oldFile, png);
  await prisma.customer.update({ where: { id: res.data._id }, data: { govId: `/images/${oldName}` } });
  const { moveGovIdImages } = await import("../scripts/move-gov-id-images.js");
  assert.equal((await moveGovIdImages()).found, 1);
  assert.ok(fs.existsSync(oldFile), "a dry run moves nothing");
  assert.equal((await moveGovIdImages({ apply: true })).moved, 1);
  assert.ok(!fs.existsSync(oldFile));
  const moved = (await prisma.customer.findUnique({ where: { id: res.data._id } })).govId;
  assert.match(moved, /^\/api\/files\/gov-id\/[0-9a-f-]{36}\.jpg$/);
  assert.equal((await fetch(origin + moved, { headers: { Authorization: `Bearer ${token}` } })).status, 200);

  for (const f of [stored, path.join(ROOT, "uploads", "private", "gov-id", moved.split("/").pop())]) fs.rmSync(f, { force: true });
  assert.equal((await api("DELETE", `/customer/delete/${res.data._id}`)).status, 200);
});

test("staff: create with login, case-insensitive email lookup, update, statuses, delete", async () => {
  const res = await api("POST", "/staff/create", {
    name: "Carl Caddy", email: " Carl@Club.com ", phone: "1", department: "caddy",
    password: "staff-pass", role: "Manager", salary: "3000",
  });
  assert.equal(res.status, 201);
  assert.equal(res.data.email, "carl@club.com");
  assert.equal(res.data.role, "Manager");
  assert.equal(res.data.salary, 3000);
  assert.equal(res.data.availabilityStatus, "available");
  ids.caddy = res.data._id;

  const conflict = await api("POST", "/staff/create", { name: "X", email: "CARL@club.com", password: "x" });
  assert.equal(conflict.status, 409);

  const byEmail = await api("GET", "/staff/by-email/CARL@CLUB.COM");
  assert.equal(byEmail.data._id, ids.caddy);

  const upd = await api("PUT", `/staff/update/${ids.caddy}`, { jobTitle: "Head Caddy", password: "new-staff-pass" });
  assert.equal(upd.data.jobTitle, "Head Caddy");

  const ws = await api("PUT", `/staff/update-workingshift-status/${ids.caddy}`, { workShift: "evening" });
  assert.equal(ws.data.workShift, "evening");
  const av = await api("PUT", `/staff/update-status/${ids.caddy}`, { availabilityStatus: "onleave" });
  assert.equal(av.data.availabilityStatus, "onleave");
  const avBad = await api("PUT", `/staff/update-status/${ids.caddy}`, { availabilityStatus: "nope" });
  assert.equal(avBad.message, "Invalid Availability Status"); // BAD_REQUEST is not defined in Core/constant.js, so the status falls back to 200 (pre-existing)

  const saved = token;
  token = null;
  const login = await api("POST", "/auth/login", { email: "carl@club.com", password: "new-staff-pass" });
  token = saved;
  assert.equal(login.status, 201);
  assert.equal(login.data.role, "Manager");

  const tmp = await api("POST", "/staff/create", { name: "T", email: "t@club.com", password: "x" });
  assert.equal((await api("DELETE", `/staff/delete/${tmp.data._id}`)).status, 200);
  token = null;
  const gone = await api("POST", "/auth/login", { email: "t@club.com", password: "x" });
  token = saved;
  assert.equal(gone.status, 404);
});

test("time slots: config generates a year of slots; lookups by course, date and config", async () => {
  const res = await api("POST", "/time-slot/create", {
    start_date: ["2026-03-02"],
    course: ids.course,
    slot_time_hours: 1,
    slot_time_minutes: "0",
    buffer_time: 0,
    weekday_opening_time: "08:00",
    weekday_closing_time: "10:00",
    weekend_opening_time: "09:00",
    weekend_closing_time: "10:00",
  });
  assert.equal(res.status, 201);
  // 365 days: weekdays have 2 slots, weekends 1.
  assert.ok(res.data.length > 600 && res.data.length < 700, `got ${res.data.length}`);

  const configs = await api("GET", "/time-slot/get-all");
  assert.equal(configs.data.length, 1);
  assert.deepEqual(configs.data[0].course, { _id: ids.course, name: "Pine Valley" });
  assert.equal(configs.data[0].total_slot_time, 60);
  ids.timeSlot = configs.data[0]._id;

  const byDate = await api("GET", `/time-slot/by-date/2026-03-02/${ids.course}`);
  assert.deepEqual(byDate.data.map((s) => s.start), ["2026-03-02 08:00", "2026-03-02 09:00"]);
  assert.equal(byDate.data[0].status, "available");
  assert.equal(byDate.data[0].is_weekend, false);
  assert.equal(byDate.data[0].timeSlotId, ids.timeSlot);
  ids.slotA = byDate.data[0]._id;
  ids.slotB = byDate.data[1]._id;

  const weekend = await api("GET", `/time-slot/by-date/2026-03-07/${ids.course}`);
  assert.equal(weekend.data.length, 1);
  assert.equal(weekend.data[0].is_weekend, true);

  const byCourse = await api("GET", `/time-slot/by-course/${ids.course}`);
  assert.equal(byCourse.data.length, res.data.length);
  assert.equal(byCourse.data[0].start, "2026-03-02 08:00", "slots come back in order");

  const byConfig = await api("GET", `/time-slot/by-timeslot/${ids.timeSlot}`);
  assert.equal(byConfig.data.length, res.data.length);

  const range = await api(
    "GET",
    `/time-slot/slots?startDate=2026-03-02&endDate=2026-03-03&courseId=${ids.course}`
  );
  assert.equal(range.status, 200);
  assert.equal(range.data.length, 4);
});

test("bookings: guest booking, assign/move/cancel slots, caddy, status", async () => {
  const res = await api("POST", "/booking/create", {
    role: "guest", name: "Walk In", phone: "+15551234", course: ids.course,
    groupSize: "2", caddyCart: "true", acceptRules: true, acknowledgePolicy: "yes",
    amount: 120, paymentMode: "cash",
  });
  assert.equal(res.status, 201);
  const b = res.data;
  ids.booking = b._id;
  ids.guest = b.customerId;
  assert.ok(isId(b.customerId));
  assert.equal(b.groupSize, 2);
  assert.equal(b.caddyCart, true);
  assert.equal(b.totalAmount, 120);
  assert.equal(b.bookingStatus, "pending");
  assert.deepEqual(b.slotIds, []);
  assert.equal(b.paymentMode, undefined, "not a booking field (dropped, as with Mongoose)");

  const assign = await api("POST", `/booking/assign-slot/${ids.booking}`, {
    _id: ids.booking,
    customerId: { _id: ids.guest },
    slot: [{ _id: ids.slotA }],
    bookingType: "daily",
  });
  assert.equal(assign.status, 201);
  const again = await api("POST", `/booking/assign-slot/${ids.booking}`, {
    _id: ids.booking, customerId: { _id: ids.guest }, slot: { _id: ids.slotA }, bookingType: "daily",
  });
  assert.equal(again.message, "Slot is already booked"); // status falls back to 200, see staff test

  let full = await api("GET", `/booking/${ids.booking}`);
  assert.equal(full.data.bookingStatus, "confirmed");
  assert.deepEqual(full.data.course, { _id: ids.course, name: "Pine Valley" });
  assert.equal(full.data.customerId.status, "ACTIVE");
  assert.equal(full.data.customerId.plan, null);
  assert.equal(full.data.slotIds[0]._id, ids.slotA);
  assert.equal(full.data.slotIds[0].status, "booked");
  assert.equal(full.data.slotIds[0].customerId, ids.guest);

  const move = await api("PUT", `/booking/update-assign-slot/${ids.booking}`, {
    previousSlotId: ids.slotA, newSlotId: ids.slotB,
  });
  assert.equal(move.status, 200);
  assert.deepEqual(move.data.slotIds, [ids.slotB]);

  const caddy = await api("PUT", `/booking/assign-caddy/${ids.booking}`, { caddyId: ids.caddy });
  assert.equal(caddy.status, 201);
  full = await api("GET", `/booking/${ids.booking}`);
  assert.deepEqual(full.data.caddyId, { _id: ids.caddy, name: "Carl Caddy" });
  const staff = await api("GET", `/staff/${ids.caddy}`);
  assert.equal(staff.data.availabilityStatus, "assigned");

  const st = await api("PUT", `/booking/update-status/${ids.booking}`, { bookingStatus: "completed" });
  assert.equal(st.data.bookingStatus, "completed");
  const badSt = await api("PUT", `/booking/update-status/${ids.booking}`, { bookingStatus: "nope" });
  assert.equal(badSt.status, 400);

  const all = await api("GET", "/booking/get-all");
  assert.equal(all.data.length, 1);
  assert.equal(all.data[0].customerId.name, "Walk In");
  assert.equal(all.data[0].slotIds[0].start, "2026-03-02 09:00");

  // Member booking: amount comes from the plan price.
  const mb = await api("POST", "/booking/create", { customerId: ids.customer, course: ids.course, groupSize: 4 });
  assert.equal(mb.data.totalAmount, 650);
  ids.memberBooking = mb.data._id;
  const mupd = await api("PUT", `/booking/update-guest/${ids.memberBooking}`, { groupSize: "3", caddyCart: "false" });
  assert.equal(mupd.data.groupSize, 3);
  assert.equal(mupd.data.caddyCart, false);
});

test("payments: create marks booking paid, populated lists, soft delete, reports", async () => {
  const res = await api("POST", "/payment/create", {
    customerId: ids.guest, bookingId: ids.booking, totalAmount: 120, paidAmount: 100,
    pendingAmount: 20, discount: 20, paymentMode: "card",
  });
  assert.equal(res.status, 201);
  ids.payment = res.data.payment._id;
  assert.equal(res.data.payment.status, "success");

  const booking = await api("GET", `/booking/${ids.booking}`);
  assert.equal(booking.data.paymentStatus, "paid");

  const bad = await api("POST", "/payment/create", { customerId: ids.guest, paymentMode: "cheque" });
  assert.equal(bad.status, 500, "invalid payment mode");

  const all = await api("GET", "/payment/get-all");
  assert.equal(all.data.length, 1);
  assert.equal(all.data[0].customerId.name, "Walk In");
  assert.equal(all.data[0].bookingId._id, ids.booking);
  assert.equal(all.data[0].bookingId.course, ids.course, "nested refs not populated on the list");

  const one = await api("GET", `/payment/${ids.payment}`);
  assert.equal(one.data.bookingId.course.name, "Pine Valley");
  assert.equal(one.data.bookingId.caddyId.name, "Carl Caddy");
  assert.equal(one.data.bookingId.slotIds[0]._id, ids.slotB);

  const upd = await api("PUT", `/payment/update/${ids.payment}`, { notes: "ok" });
  assert.equal(upd.data.payment.notes, "ok");

  await api("POST", "/payment/create", { customerId: ids.customer, paidAmount: 50, paymentMode: "cash" });

  const monthly = await api("GET", "/reports/monthly-sales");
  assert.equal(monthly.data.length, 12);
  const thisMonth = monthly.data[new Date().getUTCMonth()];
  assert.equal(thisMonth.totalSales, 150);

  const daily = await api("GET", "/reports/daily-sales");
  assert.equal(daily.data.length, 1);
  assert.equal(daily.data[0].totalSales, 150);
  assert.equal(daily.data[0].totalDiscount, 20);
  assert.equal(daily.data[0].totalTransactions, 2);
  assert.match(daily.data[0].date, /^\d{2}-\d{2}-\d{4}$/);

  const past = await api("GET", "/reports/daily-sales?startDate=2000-01-01&endDate=2000-12-31");
  assert.deepEqual(past.data, []);

  const del = await api("DELETE", `/payment/delete/${ids.payment}`);
  assert.equal(del.status, 200);
  assert.equal((await api("GET", `/payment/${ids.payment}`)).status, 404);
  assert.equal((await api("DELETE", `/payment/delete/${ids.payment}`)).status, 404);
});

test("cancel slot / cancel guest booking free the slot and deactivate the guest", async () => {
  const cancel = await api("PUT", `/booking/cancel-booking-guest/${ids.booking}`, { slotId: ids.slotB });
  assert.equal(cancel.status, 200);
  const b = await api("GET", `/booking/${ids.booking}`);
  assert.deepEqual(b.data.slotIds, []);
  assert.equal(b.data.isDeleted, true);
  assert.equal(b.data.bookingStatus, "canceled");
  assert.equal(b.data.customerId.status, "INACTIVE");
  const slots = await api("GET", `/time-slot/by-date/2026-03-02/${ids.course}`);
  assert.ok(slots.data.every((s) => s.status === "available"));

  const del = await api("DELETE", `/booking/cancel-guest/${ids.booking}`);
  assert.equal(del.status, 200);
  assert.equal((await api("GET", `/booking/${ids.booking}`)).status, 404);
});

test("products and rentals: stock moves with rent, return, cancel, status, update", async () => {
  const p = await api("POST", "/products/create", {
    name: "Driver", category: "clubs", price: 100, totalStock: 5, rentalRate: 10,
  });
  assert.equal(p.status, 201);
  assert.equal(p.data.stock, 5, "stock defaults to totalStock");
  ids.product = p.data._id;
  const p2 = await api("POST", "/products/create", { name: "Putter", category: "clubs", price: 50, totalStock: 2 });
  ids.product2 = p2.data._id;

  const product = async (id = ids.product) => (await api("GET", `/products/${id}`)).data;

  const r = await api("POST", "/rental/create", {
    productId: ids.product, customerId: ids.customer, quantity: 2,
    rentedDate: "2026-05-10", totalAmount: 40, discount: 5,
  });
  assert.equal(r.status, 201);
  ids.rental = r.data._id;
  let pr = await product();
  assert.equal(pr.rentedOut, 2);
  assert.equal(pr.stock, 3);

  const tooMany = await api("POST", "/rental/create", {
    productId: ids.product, customerId: ids.customer, quantity: 9, rentedDate: "2026-05-10",
  });
  assert.equal(tooMany.message, "Insufficient stock for rental");

  const list = await api("GET", "/rental/get-all");
  assert.deepEqual(list.data[0].productId, {
    _id: ids.product, name: "Driver", category: "clubs", rentalRate: 10,
  });
  assert.deepEqual(Object.keys(list.data[0].customerId).sort(), ["_id", "email", "name", "phone"]);

  const upd = await api("PUT", `/rental/update/${ids.rental}`, {
    productId: ids.product, customerId: ids.customer, quantity: 3, rentedDate: "2026-05-10", totalAmount: 60,
  });
  assert.equal(upd.status, 200);
  pr = await product();
  assert.equal(pr.rentedOut, 3);

  const swap = await api("PUT", `/rental/update/${ids.rental}`, {
    productId: ids.product2, customerId: ids.customer, quantity: 1, rentedDate: "2026-05-10", totalAmount: 20,
  });
  assert.equal(swap.status, 200);
  assert.equal((await product()).rentedOut, 0);
  assert.equal((await product(ids.product2)).rentedOut, 1);

  const pay = await api("PUT", `/rental/make-payment/${ids.rental}`, { paidAmount: 20, paymentMode: "upi" });
  assert.equal(pay.data.paymentStatus, "paid");
  assert.equal(pay.data.paymentMode, "upi");

  const st = await api("PUT", `/rental/update-status/${ids.rental}`, { status: "returned" });
  assert.equal(st.data.status, "returned");
  assert.equal((await product(ids.product2)).rentedOut, 0);
  const back = await api("PUT", `/rental/update-status/${ids.rental}`, { status: "rented" });
  assert.equal(back.data.status, "rented");
  assert.equal((await product(ids.product2)).rentedOut, 1);

  const ret = await api("PUT", `/rental/return/${ids.rental}`, { notes: " done " });
  assert.equal(ret.data.status, "returned");
  assert.equal(ret.data.notes, "done");

  const byStatus = await api("GET", "/rental/status/returned");
  assert.equal(byStatus.data.length, 1);

  const r2 = await api("POST", "/rental/create", {
    productId: ids.product, customerId: ids.customer, quantity: 1, rentedDate: "2026-06-01", totalAmount: 10,
  });
  const cancel = await api("PUT", `/rental/cancel/${r2.data._id}`);
  assert.equal(cancel.data.status, "cancelled");
  assert.equal((await api("PUT", `/rental/cancel/${r2.data._id}`)).message, "Rental is already cancelled");

  const daily = await api("GET", "/reports/daily-sales-rental");
  assert.equal(daily.data.details.length, 1);
  assert.equal(daily.data.details[0]._id, ids.product2);
  assert.equal(daily.data.details[0].productName, "Putter");
  assert.equal(daily.data.summary.totalRevenue, 20);

  const monthly = await api("GET", "/reports/monthly-sales-rental");
  assert.deepEqual(monthly.data, [
    { totalQuantity: 1, totalRevenue: 20, totalDiscount: 5, netRevenue: 15, year: 2026, month: 5 },
  ]);

  const stock = await api("PUT", `/products/update-stock/${ids.product}`, { stock: 7 });
  assert.equal(stock.data.stock, 7);
  assert.equal((await api("GET", "/products/")).data.length, 2);
});

test("players and tournaments: assign by phone, status rules", async () => {
  const pl = await api("POST", "/player/create", { name: "Tiger", email: "t@w.com", phone: "777", age: "40" });
  assert.equal(pl.status, 201);
  assert.equal(pl.data.status, "registered");
  ids.player = pl.data._id;
  assert.equal((await api("POST", "/player/create", { name: "X", email: "x", phone: "777" })).status, 409);

  const t = await api("POST", "/tournament/create", {
    name: "Open", startDate: "2026-07-01", endDate: "2026-07-03", course: ids.course, participantsPlay: 2,
  });
  assert.equal(t.status, 201);
  assert.equal(t.data.participantsRequired, 2);
  assert.deepEqual(t.data.participants, []);
  ids.tournament = t.data._id;

  const add = await api("POST", `/tournament/addPlayerOnTournament/${ids.tournament}`, { phone: "777" });
  assert.equal(add.status, 201);
  assert.deepEqual(add.data.participants, [ids.player]);
  assert.equal(add.data.participantsRequired, 1);
  assert.equal(
    (await api("POST", `/tournament/addPlayerOnTournament/${ids.tournament}`, { phone: "777" })).status,
    409
  );

  const got = await api("GET", `/tournament/get/${ids.tournament}`);
  assert.equal(got.data.course.name, "Pine Valley");
  assert.equal(got.data.participants[0].status, "enrolled");

  const st = await api("PUT", `/tournament/update-status/${ids.tournament}`, { status: "ongoing" });
  assert.equal(st.data.status, "ongoing");

  const ps = await api("PUT", `/player/update/${ids.player}`, { gender: "bogus" });
  assert.equal(ps.status, 500, "player update runs validators");
});

test("legacy members and guest bookings routes", async () => {
  const m = await api("POST", "/member/create", {
    name: "Old", email: "o@x.com", phone: "1", dob: "1970-01-01", plan: ids.plan,
    course: ids.course, startDate: "2026-01-01",
  });
  assert.equal(m.status, 201);
  assert.equal(new Date(m.data.endDate).toISOString().slice(0, 10), "2026-01-31");
  const all = await api("GET", "/member/get-all");
  assert.deepEqual(all.data[0].plan, { _id: ids.plan, title: "Gold" });
  assert.deepEqual(all.data[0].course, { _id: ids.course, name: "Pine Valley" });

  const guests = await api("GET", "/guest/get-all");
  assert.equal(guests.status, 200);
  assert.ok(Array.isArray(guests.data));
});

test("contact enquiries: public create, SuperAdmin list newest first", async () => {
  const saved = token;
  token = null;
  const a = await api("POST", "/contact/create", { fname: "A", club: "C", email: "A@B.CO", agreedToTerms: true });
  assert.equal(a.status, 201);
  assert.equal(a.data.email, "a@b.co");
  assert.equal(a.data.source, "landing");
  await new Promise((r) => setTimeout(r, 10));
  await api("POST", "/contact/create", { fullName: "B", clubName: "C", email: "b@b.co", agreedToTerms: true });
  token = saved;

  const list = await api("GET", "/contact/get-all");
  assert.deepEqual(list.data.map((e) => e.fullName), ["B", "A"]);
});

test("deleting a referenced row leaves a null, like MongoDB populate", async () => {
  const del = await api("DELETE", `/plan/delete/${ids.plan}`);
  assert.equal(del.http, 200);
  const c = await api("GET", `/customer/${ids.customer}`);
  assert.equal(c.data.plan, null);
});

test("bookings: two staff booking the same free slot at once give exactly one booking", async () => {
  const { prisma } = await import("../db/client.js");
  const free = await prisma.individualSlot.findMany({ where: { course: ids.course, status: "available" }, take: 3, orderBy: { start: "asc" } });
  assert.equal(free.length, 3);
  const [slot, other, third] = free.map((f) => f.id);
  const mk = async (phone) => (await api("POST", "/booking/create", {
    role: "guest", name: `Race ${phone}`, phone, course: ids.course, groupSize: "2", amount: 50,
  })).data;
  const [a, b] = await Promise.all([mk("+15559001"), mk("+15559002")]);
  const assign = (bk) => api("POST", `/booking/assign-slot/${bk._id}`, {
    _id: bk._id, customerId: { _id: bk.customerId }, slot: [{ _id: slot }], bookingType: "daily",
  });
  // Ten tries at the same moment, five per booking.
  const results = await Promise.all(Array.from({ length: 10 }, (_, i) => assign(i % 2 ? a : b)));
  assert.equal(results.filter((r) => r.status === 201).length, 1, "exactly one booking wins");
  assert.ok(results.filter((r) => r.status !== 201).every((r) => r.status === 409 && r.message === "Slot is already booked"));
  const row = await prisma.individualSlot.findUnique({ where: { id: slot } });
  assert.equal(row.status, "booked");
  const winner = [a, b].find((bk) => bk.customerId === row.customerId);
  const loser = winner === a ? b : a;
  assert.ok(winner, "the slot belongs to the winning booking's golfer");

  // Moving the loser onto the taken slot is refused, and its own slot stays as it was.
  assert.equal((await api("POST", `/booking/assign-slot/${loser._id}`, {
    _id: loser._id, customerId: { _id: loser.customerId }, slot: [{ _id: other }], bookingType: "daily",
  })).status, 201);
  const clash = await api("PUT", `/booking/update-assign-slot/${loser._id}`, { previousSlotId: other, newSlotId: slot });
  assert.equal(clash.status, 409);
  assert.equal((await prisma.individualSlot.findUnique({ where: { id: other } })).status, "booked", "previous slot kept");
  assert.equal((await prisma.individualSlot.findUnique({ where: { id: slot } })).customerId, winner.customerId);

  // Several slots at once: all or none.
  const multi = await api("POST", `/booking/assign-slot/${loser._id}`, {
    _id: loser._id, customerId: { _id: loser.customerId }, slot: [{ _id: third }, { _id: slot }], bookingType: "daily",
  });
  assert.equal(multi.status, 409);
  assert.equal((await prisma.individualSlot.findUnique({ where: { id: third } })).status, "available", "nothing booked");

  // A move to a free slot frees the old one.
  const move = await api("PUT", `/booking/update-assign-slot/${loser._id}`, { previousSlotId: other, newSlotId: third });
  assert.equal(move.status, 200);
  const old = await prisma.individualSlot.findUnique({ where: { id: other } });
  assert.equal(old.status, "available");
  assert.equal(old.customerId, null);
});

// Keep this last: it uses up the failed-login allowance for 127.0.0.1.
test("security: repeated failed logins are slowed down", async () => {
  let last;
  for (let i = 0; i < 25; i++) {
    last = await api("POST", "/auth/login", { email: "super@test.local", password: `wrong-${i}` });
    if (last.http === 429) break;
  }
  assert.equal(last.http, 429);
  assert.match(last.message, /Too many failed logins/);
});
