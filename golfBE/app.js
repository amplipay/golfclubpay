// app.js
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import connectDB from "./Config/database.js";
import courseRouter from "./Routes/CourseRoute.js";
import planRouter from "./Routes/MembershipPlanRoute.js";
import memberRouter from "./Routes/MemberRoute.js";
import guestRouter from "./Routes/GuestBookingRoute.js";
import staffRouter from "./Routes/StaffRoute.js";
import timeSlotRouter from "./Routes/TimeSlotRoute.js";
import bookingRouter from "./Routes/TeeTimeBookingRoute.js";
import customerRouter from "./Routes/CustomerRoute.js";
import tournamentRouter from "./Routes/TournamentRoutes.js";
import playerRouter from "./Routes/PlayerRoute.js";
import productRouter from "./Routes/ProductRoute.js";
import rentalRouter from "./Routes/RentalRoute.js";
import authRouter from "./Routes/UserRoute.js";
import paymentRouter from "./Routes/paymentRoute.js";
import reportRouter from "./Routes/ReportRoute.js";
import contactRouter from "./Routes/ContactEnquiryRoute.js";
import fileRouter from "./Routes/FileRoute.js";

dotenv.config();

const app = express();
// nginx on the same machine passes the visitor's address, so rate limits count per visitor.
app.set("trust proxy", "loopback");
const PORT = process.env.PORT || 4456;


// Only the sites listed in CORS_ORIGINS (comma separated, for example
// https://admin.example.com,https://www.example.com) may call the API from a browser.
const allowedOrigins = String(process.env.CORS_ORIGINS || "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);
if (!allowedOrigins.length) {
  console.warn("[BOOT] CORS_ORIGINS is not set: browsers on other sites cannot call this API.");
}

// Middlewares
app.use(cors({ origin: (origin, cb) => cb(null, !!origin && allowedOrigins.includes(origin)) }));
app.use(express.json());

// Serve public images (plans, products, staff photos). Government IDs are not here: see /api/files.
app.use("/images", express.static("uploads/images", {
  setHeaders: (res) => res.set("X-Content-Type-Options", "nosniff"),
}));

app.use("/api/courses", courseRouter);
app.use("/api/plan", planRouter);
app.use("/api/member", memberRouter);
app.use("/api/guest", guestRouter);
app.use("/api/staff", staffRouter);

app.use("/api/booking", bookingRouter);
app.use("/api/time-slot", timeSlotRouter);
app.use("/api/customer", customerRouter);

app.use("/api/tournament", tournamentRouter);
app.use("/api/player", playerRouter);
app.use("/api/products", productRouter);
app.use("/api/rental", rentalRouter);
app.use("/api/auth", authRouter);

app.use("/api/payment", paymentRouter);
app.use("/api/reports", reportRouter);
app.use("/api/contact", contactRouter);
app.use("/api/files", fileRouter);

// Start Server
async function startApplication() {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`✅ Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error("[BOOT] Application did not start:", error.message);
    process.exit(1);
  }
}

startApplication();
