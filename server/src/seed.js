import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { User } from "./models.js";
dotenv.config();
if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD === "ChangeMe-Strong-Password-1!") {
  console.error("Set a unique strong ADMIN_PASSWORD in server/.env before seeding.");
  process.exit(1);
}
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error("Set JWT_SECRET to at least 32 characters in server/.env before seeding.");
  process.exit(1);
}
await mongoose.connect(process.env.MONGODB_URI);
const email = (process.env.ADMIN_EMAIL || "admin@gymflow.local").toLowerCase();
const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
await User.findOneAndUpdate({ email }, {
  name: process.env.ADMIN_NAME || "Gym Admin", email, passwordHash, role: "admin", active: true
}, { upsert: true, new: true, setDefaultsOnInsert: true });
console.log(`Admin account ready: ${email}`);
await mongoose.disconnect();
