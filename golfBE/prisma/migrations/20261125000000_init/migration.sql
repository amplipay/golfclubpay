-- Generates ids in MongoDB ObjectId format (24 hex characters: 8 for the
-- creation time in seconds, 16 random), so new rows look like the ids copied
-- from MongoDB and the admin dashboard can treat them the same way.
CREATE OR REPLACE FUNCTION gen_object_id() RETURNS char(24) AS $$
  SELECT lpad(to_hex(floor(extract(epoch FROM clock_timestamp()))::bigint), 8, '0')
      || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);
$$ LANGUAGE sql VOLATILE;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "users" (
    "id" CHAR(24) NOT NULL DEFAULT gen_object_id(),
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "password" TEXT NOT NULL,
    "role" TEXT,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "courses" (
    "id" CHAR(24) NOT NULL DEFAULT gen_object_id(),
    "name" TEXT NOT NULL,
    "course_number" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "holes" INTEGER NOT NULL,
    "location" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership_plans" (
    "id" CHAR(24) NOT NULL DEFAULT gen_object_id(),
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "number_of_days" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "membership_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" CHAR(24) NOT NULL DEFAULT gen_object_id(),
    "role" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "dob" TIMESTAMPTZ(3),
    "gender" TEXT,
    "gov_id" TEXT,
    "plan_id" CHAR(24),
    "start_date" TIMESTAMPTZ(3),
    "expiry_date" TIMESTAMPTZ(3),
    "profile_type" TEXT,
    "preferred_tee_time" TEXT,
    "status" TEXT NOT NULL DEFAULT 'INACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "members" (
    "id" CHAR(24) NOT NULL DEFAULT gen_object_id(),
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "dob" TIMESTAMPTZ(3) NOT NULL,
    "gender" TEXT,
    "image" TEXT,
    "plan_id" CHAR(24),
    "start_date" TIMESTAMPTZ(3),
    "end_date" TIMESTAMPTZ(3),
    "tee_time" TEXT,
    "course_id" CHAR(24),
    "profile_type" TEXT,
    "status" TEXT NOT NULL DEFAULT 'INACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employees" (
    "id" CHAR(24) NOT NULL DEFAULT gen_object_id(),
    "name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "gender" TEXT,
    "profile_img" TEXT,
    "address" TEXT,
    "job_title" TEXT,
    "department" TEXT,
    "employment_type" TEXT,
    "date_of_joining" TIMESTAMPTZ(3),
    "work_shift" TEXT,
    "salary" DOUBLE PRECISION DEFAULT 0,
    "availability_status" TEXT DEFAULT 'available',
    "role" TEXT DEFAULT 'Staff',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bookings" (
    "id" CHAR(24) NOT NULL DEFAULT gen_object_id(),
    "customer_id" CHAR(24) NOT NULL,
    "course_id" CHAR(24) NOT NULL,
    "caddy_id" CHAR(24),
    "slot_ids" TEXT[],
    "start_time" TEXT,
    "end_time" TEXT,
    "group_size" INTEGER,
    "caddy_cart" BOOLEAN DEFAULT false,
    "accept_rules" BOOLEAN,
    "acknowledge_policy" BOOLEAN,
    "special_info" TEXT,
    "booking_status" TEXT DEFAULT 'pending',
    "booking_type" TEXT DEFAULT 'daily',
    "total_amount" DOUBLE PRECISION,
    "payment_status" TEXT DEFAULT 'pending',
    "is_deleted" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "time_slots" (
    "id" CHAR(24) NOT NULL DEFAULT gen_object_id(),
    "start_date" TIMESTAMPTZ(3) NOT NULL,
    "course_id" CHAR(24) NOT NULL,
    "slot_time_hours" INTEGER NOT NULL,
    "slot_time_minutes" INTEGER NOT NULL,
    "total_slot_time" INTEGER NOT NULL,
    "buffer_time" INTEGER NOT NULL,
    "weekday_opening_time" TEXT NOT NULL,
    "weekday_closing_time" TEXT NOT NULL,
    "weekend_opening_time" TEXT NOT NULL,
    "weekend_closing_time" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "time_slots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "individual_slots" (
    "id" CHAR(24) NOT NULL DEFAULT gen_object_id(),
    "start" TEXT NOT NULL,
    "end" TEXT NOT NULL,
    "course_id" CHAR(24) NOT NULL,
    "customer_id" CHAR(24),
    "status" TEXT DEFAULT 'available',
    "is_weekend" BOOLEAN DEFAULT false,
    "time_slot_id" CHAR(24),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "individual_slots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" CHAR(24) NOT NULL DEFAULT gen_object_id(),
    "customer_id" CHAR(24) NOT NULL,
    "booking_id" CHAR(24),
    "total_amount" DOUBLE PRECISION,
    "paid_amount" DOUBLE PRECISION,
    "pending_amount" DOUBLE PRECISION,
    "discount" DOUBLE PRECISION DEFAULT 0,
    "payment_mode" TEXT NOT NULL,
    "status" TEXT DEFAULT 'success',
    "notes" TEXT,
    "is_deleted" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" CHAR(24) NOT NULL DEFAULT gen_object_id(),
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "cost_price" DOUBLE PRECISION DEFAULT 0,
    "total_stock" INTEGER NOT NULL DEFAULT 0,
    "rented_out" INTEGER DEFAULT 0,
    "stock" INTEGER NOT NULL,
    "rental_rate" DOUBLE PRECISION DEFAULT 0,
    "product_image" TEXT,
    "description" TEXT,
    "status" TEXT DEFAULT 'active',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rentals" (
    "id" CHAR(24) NOT NULL DEFAULT gen_object_id(),
    "product_id" CHAR(24) NOT NULL,
    "customer_id" CHAR(24) NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "rented_date" TIMESTAMPTZ(3) NOT NULL,
    "return_date" TIMESTAMPTZ(3),
    "total_amount" DOUBLE PRECISION DEFAULT 0,
    "status" TEXT DEFAULT 'rented',
    "notes" TEXT,
    "payment_status" TEXT DEFAULT 'pending',
    "paid_amount" DOUBLE PRECISION DEFAULT 0,
    "discount" DOUBLE PRECISION DEFAULT 0,
    "payment_mode" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "rentals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "players" (
    "id" CHAR(24) NOT NULL DEFAULT gen_object_id(),
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "age" INTEGER,
    "gender" TEXT,
    "profile_image" TEXT,
    "status" TEXT DEFAULT 'registered',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tournaments" (
    "id" CHAR(24) NOT NULL DEFAULT gen_object_id(),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "start_date" TIMESTAMPTZ(3) NOT NULL,
    "end_date" TIMESTAMPTZ(3) NOT NULL,
    "location" TEXT,
    "course_id" CHAR(24),
    "format" TEXT DEFAULT 'stroke',
    "status" TEXT DEFAULT 'planned',
    "participants" TEXT[],
    "participants_play" INTEGER,
    "participants_required" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tournaments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_enquiries" (
    "id" CHAR(24) NOT NULL DEFAULT gen_object_id(),
    "full_name" TEXT NOT NULL,
    "club_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT DEFAULT '',
    "operation_type" TEXT DEFAULT 'Golf Club',
    "message" TEXT DEFAULT '',
    "agreed_to_terms" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT DEFAULT 'landing',
    "is_deleted" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "contact_enquiries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "courses_course_number_key" ON "courses"("course_number");

-- CreateIndex
CREATE UNIQUE INDEX "customers_phone_key" ON "customers"("phone");

-- CreateIndex
CREATE INDEX "customers_plan_id_idx" ON "customers"("plan_id");

-- CreateIndex
CREATE INDEX "employees_email_idx" ON "employees"("email");

-- CreateIndex
CREATE INDEX "bookings_customer_id_idx" ON "bookings"("customer_id");

-- CreateIndex
CREATE INDEX "bookings_course_id_idx" ON "bookings"("course_id");

-- CreateIndex
CREATE INDEX "individual_slots_course_id_start_idx" ON "individual_slots"("course_id", "start");

-- CreateIndex
CREATE INDEX "individual_slots_time_slot_id_idx" ON "individual_slots"("time_slot_id");

-- CreateIndex
CREATE INDEX "payments_customer_id_idx" ON "payments"("customer_id");

-- CreateIndex
CREATE INDEX "payments_booking_id_idx" ON "payments"("booking_id");

-- CreateIndex
CREATE INDEX "rentals_product_id_idx" ON "rentals"("product_id");

-- CreateIndex
CREATE INDEX "rentals_customer_id_idx" ON "rentals"("customer_id");

-- CreateIndex
CREATE UNIQUE INDEX "players_phone_key" ON "players"("phone");

