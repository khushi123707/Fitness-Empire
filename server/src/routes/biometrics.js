import { Router } from "express";
import crypto from "node:crypto";
import { Attendance, Member } from "../models.js";
import { protect } from "../middleware/auth.js";
import { isExpired } from "../utils.js";

const router = Router();
const safeEqual = (a, b) => {
  const left = Buffer.from(String(a || ""));
  const right = Buffer.from(String(b || ""));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};
const header = (req, name) => req.header(`x-fitness-${name}`) || req.header(`x-gymflow-${name}`);

// Every device call must be signed: HMAC-SHA256(secret, `${timestamp}.${rawBody}`), valid for 90 seconds.
function verifyDevice(req, res, next) {
  const secret = process.env.BIOMETRIC_DEVICE_SECRET;
  const deviceId = header(req, "device");
  const timestamp = header(req, "timestamp");
  const signature = header(req, "signature");
  if (!secret || !process.env.BIOMETRIC_DEVICE_ID) return res.status(503).json({ message: "Device ID and secret must both be configured on the server" });
  if (!deviceId || !timestamp || !signature) return res.status(401).json({ message: "Missing device authentication headers" });
  if (deviceId !== process.env.BIOMETRIC_DEVICE_ID) return res.status(403).json({ message: "Unrecognized device" });
  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds) || Math.abs(Date.now() / 1000 - seconds) > 90) return res.status(401).json({ message: "Expired device request" });
  const expected = crypto.createHmac("sha256", secret).update(`${timestamp}.${req.rawBody || ""}`).digest("hex");
  if (!safeEqual(signature.toLowerCase(), expected)) return res.status(401).json({ message: "Invalid device signature" });
  req.deviceId = deviceId;
  next();
}

// The terminal knows its own User ID; staff-side tools know the member code. Accept either.
async function findMember({ memberCode, deviceUserId }) {
  if (deviceUserId !== undefined && deviceUserId !== null && String(deviceUserId).trim())
    return Member.findOne({ "biometricEnrollment.deviceUserId": String(deviceUserId).trim(), "biometricEnrollment.status": "enrolled" });
  if (memberCode) return Member.findOne({ memberCode: String(memberCode).trim().toUpperCase() });
  return null;
}
async function memberAccess(ids) {
  const member = await findMember(ids);
  if (!member) return { allowed: false, reason: "Member not found or fingerprint not enrolled" };
  if (member.status !== "active") return { allowed: false, reason: "Membership is inactive or suspended", member };
  if (isExpired(member)) return { allowed: false, reason: "Membership expired", member };
  return { allowed: true, reason: "Active membership", member };
}
const publicMember = m => m && ({ memberCode: m.memberCode, name: m.name, phone: m.phone, plan: m.plan, membershipEnd: m.membershipEnd, status: m.status });

router.get("/status", protect, async (_req, res, next) => {
  try {
    const configured = Boolean(process.env.BIOMETRIC_DEVICE_SECRET && process.env.BIOMETRIC_DEVICE_ID);
    const grouped = await Member.aggregate([{ $group: { _id: "$biometricEnrollment.status", n: { $sum: 1 } } }]);
    const counts = { enrolled: 0, pending: 0, failed: 0, notEnrolled: 0 };
    for (const g of grouped) {
      if (g._id === "enrolled") counts.enrolled += g.n; else if (g._id === "pending") counts.pending += g.n;
      else if (g._id === "failed") counts.failed += g.n; else counts.notEnrolled += g.n;
    }
    res.json({
      configured, deviceId: process.env.BIOMETRIC_DEVICE_ID || null, counts,
      door: "external-relay-required",
      message: configured
        ? "Device authentication is configured. Connect the scanner agent (see device-agent/README.md) to enroll and verify fingerprints."
        : "Device secret not configured. Door access remains disabled."
    });
  } catch (e) { next(e); }
});

// ----- Called by the trusted local device agent (signed) -----

// Members whose enrollment was requested on the website and is waiting for the finger to be scanned.
router.get("/enrollment-queue", verifyDevice, async (_req, res, next) => {
  try {
    const rows = await Member.find({ "biometricEnrollment.status": "pending" }, "memberCode name biometricEnrollment").sort({ "biometricEnrollment.requestedAt": 1 }).limit(50).lean();
    res.json({ queue: rows.map(m => ({ memberCode: m.memberCode, name: m.name, deviceUserId: m.biometricEnrollment.deviceUserId })) });
  } catch (e) { next(e); }
});

// The agent reports whether the finger was captured on the terminal. Only the result is stored, never the template.
router.post("/enrollment-result", verifyDevice, async (req, res, next) => {
  try {
    const { memberCode, success, error = "" } = req.body;
    if (!memberCode || typeof success !== "boolean") return res.status(400).json({ message: "memberCode and boolean success are required" });
    const member = await Member.findOne({ memberCode: String(memberCode).trim().toUpperCase() });
    if (!member) return res.status(404).json({ message: "Member not found" });
    if (member.biometricEnrollment?.status !== "pending") return res.status(409).json({ message: "No pending enrollment for this member" });
    member.biometricEnrollment.status = success ? "enrolled" : "failed";
    member.biometricEnrollment.enrolledAt = success ? new Date() : member.biometricEnrollment.enrolledAt;
    member.biometricEnrollment.lastError = success ? "" : String(error).slice(0, 300) || "Scanner could not capture the fingerprint";
    await member.save();
    res.json({ message: success ? "Enrollment confirmed" : "Enrollment failure recorded", status: member.biometricEnrollment.status });
  } catch (e) { next(e); }
});

// Access decision: the gateway may energize the relay only when allowed === true. Fail closed on any error.
router.post("/decision", verifyDevice, async (req, res, next) => {
  try {
    const { memberCode, deviceUserId, method } = req.body;
    if ((!memberCode && !deviceUserId) || !["fingerprint", "face"].includes(method))
      return res.status(400).json({ allowed: false, reason: "memberCode or deviceUserId, and a valid method are required" });
    const result = await memberAccess({ memberCode, deviceUserId });
    res.json({ allowed: result.allowed, reason: result.reason, member: publicMember(result.member) || null, deviceId: req.deviceId, unlockMilliseconds: result.allowed ? Number(process.env.DOOR_UNLOCK_MS || 3000) : 0 });
  } catch (e) { next(e); }
});

// Verified attendance events (check-in / check-out) coming from the scanner.
router.post("/events", verifyDevice, async (req, res, next) => {
  try {
    const { memberCode, deviceUserId, method, eventId, occurredAt, eventType = "check-in" } = req.body;
    if ((!memberCode && !deviceUserId) || !["fingerprint", "face"].includes(method) || !eventId || !["check-in", "check-out"].includes(eventType))
      return res.status(400).json({ message: "memberCode or deviceUserId, method, eventId and a valid eventType are required" });
    const when = occurredAt ? new Date(occurredAt) : new Date();
    if (Number.isNaN(when.getTime())) return res.status(400).json({ message: "Invalid occurredAt" });
    const result = await memberAccess({ memberCode, deviceUserId });
    if (!result.allowed) return res.status(403).json({ message: result.reason, allowed: false });
    if (eventType === "check-out") {
      const open = await Attendance.findOne({ member: result.member._id, checkOut: null }).sort({ checkIn: -1 });
      if (!open) return res.status(409).json({ message: "No open attendance session" });
      open.checkOut = when;
      await open.save();
      return res.json({ message: "Check-out recorded", attendance: open });
    }
    const open = await Attendance.findOne({ member: result.member._id, checkOut: null });
    if (open) return res.status(409).json({ message: "Member is already checked in", attendance: open });
    const attendance = await Attendance.create({ member: result.member._id, method, deviceId: req.deviceId, eventId, checkIn: when });
    res.status(201).json({ message: "Verified biometric check-in recorded", attendance: await attendance.populate("member", "name memberCode phone plan membershipEnd status") });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: "Duplicate device event" });
    next(e);
  }
});
export default router;
