// Data access for every table, replacing the old Mongoose models in Modals/.
//
// Each model has a field spec (same rules the Mongoose schemas had: type,
// required, allowed values, defaults, trim/lowercase) and a small set of
// Mongoose-like helpers (create, findById, find, findOne, updateById,
// deleteById). Rows are returned in the same JSON shape the API always sent:
// `_id` instead of `id`, plus `__v: 0`.
import { prisma } from "./client.js";

// ---------------------------------------------------------------------------
// Field types and casting (mirrors how Mongoose cast request values)
// ---------------------------------------------------------------------------

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
  }
}

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;
export const isObjectId = (v) => typeof v === "string" && OBJECT_ID.test(v);

const TRUE_VALUES = [true, "true", 1, "1", "yes"];
const FALSE_VALUES = [false, "false", 0, "0", "no"];

const castRef = (value, field) => {
  if (value === null || value === undefined || value === "") return null;
  const raw = typeof value === "object" && value._id !== undefined ? value._id : value;
  const str = String(raw);
  if (!isObjectId(str)) {
    throw new ValidationError(`Cast to ObjectId failed for "${field}": ${str}`);
  }
  return str.toLowerCase();
};

const casters = {
  String(value, field, opts) {
    if (value === null || value === undefined) return value;
    if (typeof value === "object" && !(value instanceof Date)) {
      throw new ValidationError(`Cast to String failed for "${field}"`);
    }
    let s = String(value);
    if (opts.trim) s = s.trim();
    if (opts.lowercase) s = s.toLowerCase();
    return s;
  },
  Float(value, field) {
    if (value === null || value === undefined) return value;
    if (value === "") return null;
    const n = Number(value);
    if (Number.isNaN(n)) throw new ValidationError(`Cast to Number failed for "${field}"`);
    return n;
  },
  Int(value, field) {
    const n = casters.Float(value, field);
    if (n === null || n === undefined) return n;
    if (!Number.isInteger(n)) throw new ValidationError(`"${field}" must be a whole number`);
    return n;
  },
  Boolean(value, field) {
    if (value === null || value === undefined) return value;
    if (TRUE_VALUES.includes(value)) return true;
    if (FALSE_VALUES.includes(value)) return false;
    throw new ValidationError(`Cast to Boolean failed for "${field}"`);
  },
  Date(value, field) {
    if (value === null || value === undefined) return value;
    if (value === "") return null;
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) throw new ValidationError(`Cast to Date failed for "${field}"`);
    return d;
  },
  Ref(value, field) {
    if (value === undefined) return value;
    return castRef(value, field);
  },
  RefArray(value, field) {
    if (value === undefined) return value;
    if (value === null) return [];
    const list = Array.isArray(value) ? value : [value];
    return list.map((v) => castRef(v, field)).filter((v) => v !== null);
  },
};

const isEmpty = (v) => v === null || v === undefined || v === "";

const validateField = (name, def, value) => {
  if (def.required && (isEmpty(value) || (Array.isArray(value) && def.type !== "RefArray" && !value.length))) {
    throw new ValidationError(`Path \`${name}\` is required.`);
  }
  if (value === null || value === undefined) return;
  if (def.enum && !def.enum.includes(value)) {
    throw new ValidationError(`\`${value}\` is not a valid value for \`${name}\`.`);
  }
  if (def.min !== undefined && value < def.min) {
    throw new ValidationError(`\`${name}\` must be at least ${def.min}.`);
  }
};

const castFields = (spec, data) => {
  const out = {};
  if (!data || typeof data !== "object") return out;
  for (const [name, def] of Object.entries(spec)) {
    if (!(name in data) || data[name] === undefined) continue;
    out[name] = casters[def.type](data[name], name, def);
  }
  return out;
};

/** Cast + validate a full new row, applying computed defaults. Unknown fields are dropped. */
export const prepareCreate = (spec, data) => {
  const out = castFields(spec, data);
  for (const [name, def] of Object.entries(spec)) {
    if (out[name] === undefined && typeof def.default === "function") {
      out[name] = def.default(out);
    } else if (out[name] === undefined && def.default !== undefined) {
      out[name] = def.default;
    }
    if (out[name] === undefined && def.type === "RefArray") out[name] = [];
    validateField(name, def, out[name]);
  }
  return out;
};

/**
 * Cast a partial update. Like Mongoose's findByIdAndUpdate, values are cast but
 * not validated unless `validate` is true (Mongoose's runValidators).
 */
export const prepareUpdate = (spec, data, { validate = false } = {}) => {
  const out = castFields(spec, data);
  if (validate) {
    for (const [name, value] of Object.entries(out)) validateField(name, spec[name], value);
  }
  return out;
};

/** Database row -> API JSON shape (`_id`, `__v`). */
export const toApi = (row) => {
  if (!row) return row;
  const { id, ...rest } = row;
  return { _id: id, ...rest, __v: 0 };
};

// ---------------------------------------------------------------------------
// Field specs (one per old Mongoose model)
// ---------------------------------------------------------------------------

const GENDERS = ["male", "female", "other"];
const PROFILE_TYPES = ["regular", "vip", "junior", "senior"];
const TEE_TIMES = ["morning", "afternoon", "evening"];
const PAYMENT_MODES = ["cash", "card", "online", "upi"];

export const specs = {
  user: {
    firstName: { type: "String", required: true, trim: true },
    lastName: { type: "String", trim: true, default: "" },
    email: { type: "String", required: true },
    phone: { type: "String", trim: true },
    address: { type: "String", trim: true },
    password: { type: "String", required: true },
    role: { type: "String" },
  },
  course: {
    name: { type: "String", required: true, trim: true },
    courseNumber: { type: "String", required: true, trim: true },
    capacity: { type: "Int", required: true, enum: [2, 4] },
    holes: { type: "Int", required: true, enum: [9, 18] },
    location: { type: "String", required: true, trim: true },
  },
  membershipPlan: {
    title: { type: "String", required: true },
    description: { type: "String", required: true },
    price: { type: "Float", required: true },
    numberOfDays: { type: "Int", required: true },
  },
  customer: {
    role: { type: "String", required: true, enum: ["member", "guest"] },
    name: { type: "String", required: true },
    email: { type: "String" },
    phone: { type: "String" },
    dob: { type: "Date" },
    gender: { type: "String", enum: GENDERS },
    govId: { type: "String" },
    plan: { type: "Ref" },
    startDate: { type: "Date" },
    expiryDate: { type: "Date" },
    profileType: { type: "String", enum: PROFILE_TYPES },
    preferredTeeTime: { type: "String", enum: TEE_TIMES },
    status: { type: "String", enum: ["ACTIVE", "INACTIVE"], default: "INACTIVE" },
  },
  member: {
    name: { type: "String", required: true },
    email: { type: "String", required: true },
    phone: { type: "String", required: true },
    dob: { type: "Date", required: true },
    gender: { type: "String", enum: GENDERS },
    image: { type: "String" },
    plan: { type: "Ref" },
    startDate: { type: "Date" },
    endDate: { type: "Date" },
    teeTime: { type: "String", enum: TEE_TIMES },
    course: { type: "Ref" },
    profileType: { type: "String", enum: PROFILE_TYPES },
    status: { type: "String", required: true, enum: ["ACTIVE", "INACTIVE"], default: "INACTIVE" },
  },
  // Note: the old schema said `require` (a typo) instead of `required`, so none
  // of these were ever enforced. Kept optional to match.
  employee: {
    name: { type: "String" },
    email: { type: "String" },
    phone: { type: "String" },
    gender: { type: "String", enum: GENDERS },
    profileImg: { type: "String" },
    address: { type: "String" },
    jobTitle: { type: "String" },
    department: { type: "String", enum: ["caddy", "management", "cleaning", "security", "reception"] },
    employmentType: { type: "String", enum: ["full-time", "part-time"] },
    dateOfJoining: { type: "Date" },
    workShift: { type: "String", enum: TEE_TIMES },
    salary: { type: "Float", default: 0 },
    availabilityStatus: {
      type: "String",
      enum: ["available", "assigned", "onleave", "inactive"],
      default: "available",
    },
    role: { type: "String", enum: ["Staff", "Manager"], default: "Staff" },
  },
  booking: {
    customerId: { type: "Ref", required: true },
    course: { type: "Ref", required: true },
    caddyId: { type: "Ref" },
    slotIds: { type: "RefArray" },
    startTime: { type: "String" },
    endTime: { type: "String" },
    groupSize: { type: "Int" },
    caddyCart: { type: "Boolean", default: false },
    acceptRules: { type: "Boolean" },
    acknowledgePolicy: { type: "Boolean" },
    specialInfo: { type: "String" },
    bookingStatus: {
      type: "String",
      enum: ["pending", "confirmed", "completed", "canceled"],
      default: "pending",
    },
    bookingType: { type: "String", enum: ["daily", "weekly", "membership"], default: "daily" },
    totalAmount: { type: "Float" },
    paymentStatus: { type: "String", enum: ["pending", "partial", "paid"], default: "pending" },
    isDeleted: { type: "Boolean", default: false },
  },
  timeSlot: {
    start_date: { type: "Date", required: true },
    course: { type: "Ref", required: true },
    slot_time_hours: { type: "Int", required: true },
    slot_time_minutes: { type: "Int", required: true },
    total_slot_time: { type: "Int", required: true },
    buffer_time: { type: "Int", required: true },
    weekday_opening_time: { type: "String", required: true },
    weekday_closing_time: { type: "String", required: true },
    weekend_opening_time: { type: "String", required: true },
    weekend_closing_time: { type: "String", required: true },
  },
  individualSlot: {
    start: { type: "String", required: true },
    end: { type: "String", required: true },
    course: { type: "Ref", required: true },
    customerId: { type: "Ref" },
    status: { type: "String", enum: ["available", "booked"], default: "available" },
    is_weekend: { type: "Boolean", default: false },
    timeSlotId: { type: "Ref" },
    created_at: { type: "Date" },
  },
  payment: {
    customerId: { type: "Ref", required: true },
    bookingId: { type: "Ref" },
    totalAmount: { type: "Float" },
    paidAmount: { type: "Float" },
    pendingAmount: { type: "Float" },
    discount: { type: "Float", default: 0 },
    paymentMode: { type: "String", required: true, enum: PAYMENT_MODES },
    status: { type: "String", enum: ["success", "pending", "failed"], default: "success" },
    notes: { type: "String" },
    isDeleted: { type: "Boolean", default: false },
  },
  product: {
    name: { type: "String", required: true, trim: true },
    category: { type: "String", required: true },
    price: { type: "Float", required: true, min: 0 },
    costPrice: { type: "Float", default: 0 },
    totalStock: { type: "Int", required: true, default: 0 },
    rentedOut: { type: "Int", default: 0 },
    stock: { type: "Int", required: true, default: (row) => row.totalStock },
    rentalRate: { type: "Float", default: 0 },
    productImage: { type: "String" },
    description: { type: "String" },
    status: { type: "String", enum: ["active", "inactive"], default: "active" },
  },
  rental: {
    productId: { type: "Ref", required: true },
    customerId: { type: "Ref", required: true },
    quantity: { type: "Int", required: true, default: 1 },
    rentedDate: { type: "Date", required: true },
    returnDate: { type: "Date" },
    totalAmount: { type: "Float", default: 0 },
    status: { type: "String", enum: ["rented", "returned", "cancelled"], default: "rented" },
    notes: { type: "String", trim: true },
    paymentStatus: { type: "String", enum: ["pending", "paid", "overdue"], default: "pending" },
    paidAmount: { type: "Float", default: 0 },
    discount: { type: "Float", default: 0 },
    paymentMode: { type: "String", enum: PAYMENT_MODES },
  },
  player: {
    name: { type: "String", required: true, trim: true },
    email: { type: "String", required: true },
    phone: { type: "String" },
    age: { type: "Int" },
    gender: { type: "String", enum: GENDERS },
    profileImage: { type: "String" },
    status: {
      type: "String",
      enum: ["registered", "enrolled", "active", "inactive"],
      default: "registered",
    },
  },
  tournament: {
    name: { type: "String", required: true },
    description: { type: "String" },
    startDate: { type: "Date", required: true },
    endDate: { type: "Date", required: true },
    location: { type: "String" },
    course: { type: "Ref" },
    format: { type: "String", enum: ["stroke", "match", "stableford"], default: "stroke" },
    status: { type: "String", enum: ["planned", "ongoing", "completed"], default: "planned" },
    participants: { type: "RefArray" },
    participantsPlay: { type: "Int", default: null },
    participantsRequired: { type: "Int", default: (row) => row.participantsPlay ?? null },
  },
  contactEnquiry: {
    fullName: { type: "String", required: true, trim: true },
    clubName: { type: "String", required: true, trim: true },
    email: { type: "String", required: true, trim: true, lowercase: true },
    phone: { type: "String", trim: true, default: "" },
    operationType: { type: "String", trim: true, default: "Golf Club" },
    message: { type: "String", trim: true, default: "" },
    agreedToTerms: { type: "Boolean", required: true, default: false },
    source: { type: "String", default: "landing" },
    isDeleted: { type: "Boolean", default: false },
  },
};

// ---------------------------------------------------------------------------
// Repository helpers
// ---------------------------------------------------------------------------

const NOT_FOUND = "P2025";

// Mongo returned documents in insertion order when no sort was given. The
// closest match here is creation time, then id (ids start with a timestamp).
const defaultOrder = (name) => {
  if (name === "individualSlot") return [{ created_at: "asc" }, { start: "asc" }, { id: "asc" }];
  if (name === "user") return [{ id: "asc" }];
  return [{ createdAt: "asc" }, { id: "asc" }];
};

const makeModel = (name) => {
  const spec = specs[name];
  const table = prisma[name];

  return {
    name,
    spec,
    table,

    async create(data) {
      return toApi(await table.create({ data: prepareCreate(spec, data) }));
    },

    async createMany(list) {
      const rows = list.map((d) => prepareCreate(spec, d));
      if (!rows.length) return 0;
      const res = await table.createMany({ data: rows });
      return res.count;
    },

    async findById(id) {
      if (!isObjectId(String(id ?? ""))) return null;
      return toApi(await table.findUnique({ where: { id: String(id).toLowerCase() } }));
    },

    async findOne(where = {}) {
      return toApi(await table.findFirst({ where, orderBy: defaultOrder(name) }));
    },

    async find(where = {}, { orderBy } = {}) {
      const rows = await table.findMany({ where, orderBy: orderBy || defaultOrder(name) });
      return rows.map(toApi);
    },

    /** Partial update. Returns the updated row, or null if the id doesn't exist. */
    async updateById(id, data, { validate = false } = {}) {
      if (!isObjectId(String(id ?? ""))) return null;
      const update = prepareUpdate(spec, data, { validate });
      try {
        return toApi(
          await table.update({ where: { id: String(id).toLowerCase() }, data: update })
        );
      } catch (err) {
        if (err.code === NOT_FOUND) return null;
        throw err;
      }
    },

    /** Deletes and returns the row, or null if the id doesn't exist. */
    async deleteById(id) {
      if (!isObjectId(String(id ?? ""))) return null;
      try {
        return toApi(await table.delete({ where: { id: String(id).toLowerCase() } }));
      } catch (err) {
        if (err.code === NOT_FOUND) return null;
        throw err;
      }
    },
  };
};

export const User = makeModel("user");
export const Course = makeModel("course");
export const MembershipPlan = makeModel("membershipPlan");
export const Customer = makeModel("customer");
export const Member = makeModel("member");
export const Employee = makeModel("employee");
export const Booking = makeModel("booking");
export const TimeSlot = makeModel("timeSlot");
export const IndividualSlot = makeModel("individualSlot");
export const Payment = makeModel("payment");
export const Product = makeModel("product");
export const Rental = makeModel("rental");
export const Player = makeModel("player");
export const Tournament = makeModel("tournament");
export const ContactEnquiry = makeModel("contactEnquiry");

export const models = {
  User,
  Course,
  MembershipPlan,
  Customer,
  Member,
  Employee,
  Booking,
  TimeSlot,
  IndividualSlot,
  Payment,
  Product,
  Rental,
  Player,
  Tournament,
  ContactEnquiry,
};

/** Case-insensitive exact match, used for email lookups. */
export const iEquals = (value) => ({ equals: String(value ?? ""), mode: "insensitive" });
