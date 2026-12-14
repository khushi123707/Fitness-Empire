import mongoose from "mongoose";

const { Schema, model } = mongoose;
const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["admin", "receptionist", "staff", "trainer", "member"], default: "staff" },
  active: { type: Boolean, default: true }
}, { timestamps: true });

const memberSchema = new Schema({
  memberCode: { type: String, unique: true },
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  email: { type: String, lowercase: true, trim: true },
  gender: { type: String, enum: ["male", "female", "other", "unspecified"], default: "unspecified" },
  dateOfBirth: Date,
  address: String,
  emergencyContact: String,
  joinedAt: { type: Date, default: Date.now },
  plan: { type: String, enum: ["monthly", "quarterly", "half-yearly", "yearly", "custom"], default: "monthly" },
  feeAmount: { type: Number, default: 0, min: 0 },
  membershipStart: { type: Date, default: Date.now },
  membershipEnd: Date,
  status: { type: String, enum: ["active", "inactive", "suspended"], default: "active" },
  notes: String,
  biometricEnrollment: {
    status: { type: String, enum: ["not-enrolled", "pending", "enrolled", "failed"], default: "not-enrolled" },
    deviceUserId: { type: String, trim: true, default: "" },
    enrolledAt: Date,
    requestedAt: Date,
    consentAt: Date,
    lastError: { type: String, default: "" }
  }
}, { timestamps: true });
// One scanner User ID can belong to only one member (empty IDs are ignored).
memberSchema.index({ "biometricEnrollment.deviceUserId": 1 }, { unique: true, partialFilterExpression: { "biometricEnrollment.deviceUserId": { $gt: "" } } });

const paymentSchema = new Schema({
  member: { type: Schema.Types.ObjectId, ref: "Member", required: true },
  amount: { type: Number, required: true, min: 0 },
  paidAt: { type: Date, default: Date.now },
  periodStart: Date,
  periodEnd: Date,
  method: { type: String, enum: ["cash", "upi", "card", "bank", "other"], default: "cash" },
  reference: String,
  receivedBy: { type: Schema.Types.ObjectId, ref: "User" },
  notes: String
}, { timestamps: true });

const attendanceSchema = new Schema({
  member: { type: Schema.Types.ObjectId, ref: "Member", required: true },
  checkIn: { type: Date, default: Date.now },
  checkOut: Date,
  method: { type: String, enum: ["manual", "fingerprint", "face", "qr"], default: "manual" },
  deviceId: String,
  eventId: { type: String, sparse: true, unique: true }
}, { timestamps: true });

export const User = model("User", userSchema);
export const Member = model("Member", memberSchema);
export const Payment = model("Payment", paymentSchema);
export const Attendance = model("Attendance", attendanceSchema);


const doorAuditSchema = new Schema({
  action: { type: String, enum: ["emergency-unlock"], required: true },
  requestedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  requestedByName: String,
  deviceId: String,
  result: { type: String, enum: ["success", "failed"], required: true },
  detail: String,
  requestedAt: { type: Date, default: Date.now }
}, { timestamps: true });
export const DoorAudit = model("DoorAudit", doorAuditSchema);
