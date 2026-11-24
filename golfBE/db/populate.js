// Replacement for Mongoose's .populate(): swaps an id (or list of ids) on each
// row for the referenced row, in the same JSON shape Mongoose produced.
//
//   await populate(bookings, "course", Course, { select: "name" });
//   await populate(booking, "customerId", Customer, {
//     populate: [{ path: "plan", model: MembershipPlan }],
//   });
//
// Like Mongoose: a missing single reference becomes null, missing entries in a
// list are dropped, and `select` keeps only `_id` plus the listed fields.
import { isObjectId } from "./models.js";

const pick = (doc, fields) => {
  const out = { _id: doc._id };
  for (const f of fields) if (f in doc) out[f] = doc[f];
  return out;
};

export const populate = async (docs, path, model, { select, populate: nested } = {}) => {
  if (!docs) return docs;
  const list = Array.isArray(docs) ? docs : [docs];

  const ids = new Set();
  for (const doc of list) {
    if (!doc) continue;
    const value = doc[path];
    for (const v of Array.isArray(value) ? value : [value]) {
      if (typeof v === "string" && isObjectId(v)) ids.add(v.toLowerCase());
    }
  }

  let found = ids.size ? await model.find({ id: { in: [...ids] } }) : [];
  if (nested) {
    for (const n of nested) {
      found = await populate(found, n.path, n.model, n);
    }
  }
  const fields = select ? select.split(/\s+/).filter(Boolean) : null;
  const byId = new Map(found.map((d) => [d._id, fields ? pick(d, fields) : d]));

  for (const doc of list) {
    if (!doc || !(path in doc)) continue;
    const value = doc[path];
    if (Array.isArray(value)) {
      doc[path] = value.map((v) => byId.get(String(v).toLowerCase())).filter(Boolean);
    } else if (value !== null && value !== undefined) {
      doc[path] = byId.get(String(value).toLowerCase()) ?? null;
    }
  }
  return docs;
};
