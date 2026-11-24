import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { prisma } from "../db/client.js";
import { User } from "../db/models.js";

dotenv.config();

const connectDB = async () => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log("PostgreSQL connection successful!");

    const { DEFAULT_FIRSTNAME, DEFAULT_LASTNAME, DEFAULT_EMAIL, DEFAULT_PASSWORD, DEFAULT_PHONE, DEFAULT_ADDRESS } = process.env;
    if (!DEFAULT_EMAIL || !DEFAULT_PASSWORD) {
      console.log("DEFAULT_EMAIL/DEFAULT_PASSWORD not set, skipping default user.");
      return;
    }
    const existingUser = await User.findOne({ email: DEFAULT_EMAIL });

    if (!existingUser) {
      await User.create({
        firstName: DEFAULT_FIRSTNAME,
        lastName: DEFAULT_LASTNAME,
        email: DEFAULT_EMAIL,
        // The MongoDB version stored this in plain text; login accepts both.
        password: await bcrypt.hash(DEFAULT_PASSWORD, 10),
        phone: DEFAULT_PHONE,
        address: DEFAULT_ADDRESS,
        role: 'Admin',
      });
      console.log("Default user created!");
    } else {
      console.log("Default user already exists.");
    }
  } catch (err) {
    console.error("Failed to connect to PostgreSQL:", err.message);
  }
};

export default connectDB;
