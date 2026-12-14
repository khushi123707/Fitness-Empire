import { Router } from "express";
import crypto from "node:crypto";
import mongoose from "mongoose";
import { Member, Payment, Attendance } from "../models.js";
import { protect, allow } from "../middleware/auth.js";
import { PLAN_MONTHS, addMonths } from "../utils.js";

const router = Router();
router.use(protect);

const EDITABLE = ["name", "phone", "email", "gender", "dateOfBirth", "address", "emergencyContact", "plan", "feeAmount", "membershipStart", "membershipEnd", "status", "notes"];
const pick = body => Object.fromEntries(EDITABLE.filter(k => body[k] !== undefined && body[k] !== "").map(k => [k, body[k]]));
const validId = (req, res, next) => mongoose.isValidObjectId(req.params.id) ? next() : res.status(400).json({ message: "Invalid member id" });
const newCode = () => `FE-${crypto.randomInt(100000, 999999)}`;

router.get("/", async (req, res, next) => {
  try {
    const q = String(req.query.q || "").trim();
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const filter = q ? { $or: [{ name: new RegExp(escaped, "i") }, { phone: new RegExp(escaped, "i") }, { memberCode: new RegExp(escaped, "i") }] } : {};
    res.json(await Member.find(filter).sort({ createdAt: -1 }).limit(500));
  } catch (e) { next(e); }
});

router.post("/", async (req, res, next) => {
  try {
    const data = pick(req.body);
    if (!data.name || !data.phone) return res.status(400).json({ message: "Name and phone are required" });
    for (const k of ["membershipStart", "membershipEnd"]) {
      if (data[k] && Number.isNaN(new Date(data[k]).getTime())) return res.status(400).json({ message: "Invalid membership date" });
    }
    const start = data.membershipStart ? new Date(data.membershipStart) : new Date();
    data.membershipStart = start;
    if (!data.membershipEnd && PLAN_MONTHS[data.plan || "monthly"]) data.membershipEnd = addMonths(start, PLAN_MONTHS[data.plan || "monthly"]);
    for (let attempt = 0; attempt < 5; attempt++) {
      try { return res.status(201).json(await Member.create({ ...data, memberCode: newCode() })); }
      catch (e) { if (!(e.code === 11000 && e.keyPattern?.memberCode)) throw e; }
    }
    res.status(500).json({ message: "Could not generate a unique member ID. Try again." });
  } catch (e) { next(e); }
});

router.get("/:id", validId, async (req, res, next) => {
  try {
    const member = await Member.findById(req.params.id);
    if (!member) return res.status(404).json({ message: "Member not found" });
    res.json({ member, payments: await Payment.find({ member: member._id }).sort({ paidAt: -1 }) });
  } catch (e) { next(e); }
});

router.patch("/:id", validId, async (req, res, next) => {
  try {
    const member = await Member.findByIdAndUpdate(req.params.id, pick(req.body), { new: true, runValidators: true });
    if (!member) return res.status(404).json({ message: "Member not found" });
    res.json(member);
  } catch (e) { next(e); }
});

// ---------- Fingerprint enrollment ----------
// Step 1 (website): staff records member consent and queues the enrollment. A scanner User ID is
// reserved automatically (or staff may type the ID already used on the terminal).
// Step 2 (device agent / terminal): the member places their finger on the scanner; the agent reports the result
// through the signed /api/biometrics/enrollment-result endpoint. Fingerprint templates never reach this server.
async function nextScannerId() {
  const rows = await Member.find({ "biometricEnrollment.deviceUserId": { $gt: "" } }, "biometricEnrollment.deviceUserId").lean();
  const max = rows.reduce((m, r) => { const n = Number(r.biometricEnrollment.deviceUserId); return Number.isInteger(n) && n > m ? n : m; }, 0);
  return String(max + 1);
}

router.post("/:id/biometric/request", validId, async (req, res, next) => {
  try {
    if (req.body.consent !== true) return res.status(400).json({ message: "Member consent is required before fingerprint enrollment" });
    const member = await Member.findById(req.params.id);
    if (!member) return res.status(404).json({ message: "Member not found" });
    if (member.status !== "active") return res.status(400).json({ message: "Only active members can be enrolled" });
    const typed = String(req.body.deviceUserId || "").trim();
    const prev = member.biometricEnrollment || {};
    let reuseId = prev.deviceUserId || "";
    if (prev.status === "enrolled" && !req.body.reenroll) return res.status(409).json({ message: "Member is already enrolled. Choose re-enroll to replace it." });
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        member.biometricEnrollment = {
          status: "pending", deviceUserId: typed || reuseId || await nextScannerId(),
          requestedAt: new Date(), consentAt: new Date(), lastError: ""
        };
        await member.save();
        return res.json(member);
      } catch (e) {
        if (e.code !== 11000) throw e;
        if (typed) return res.status(409).json({ message: `Scanner User ID ${typed} is already assigned to another member` });
        reuseId = "";
      }
    }
    res.status(500).json({ message: "Could not reserve a scanner User ID. Try again." });
  } catch (e) { next(e); }
});

// Manual confirmation: use when the member was already enrolled directly on the terminal.
router.patch("/:id/biometric", validId, async (req, res, next) => {
  try {
    const { status, deviceUserId = "", lastError = "" } = req.body;
    if (!["not-enrolled", "pending", "enrolled", "failed"].includes(status)) return res.status(400).json({ message: "Invalid biometric enrollment status" });
    if (status === "enrolled" && !String(deviceUserId).trim()) return res.status(400).json({ message: "Scanner User ID is required for enrolled members" });
    const member = await Member.findById(req.params.id);
    if (!member) return res.status(404).json({ message: "Member not found" });
    const old = member.biometricEnrollment || {};
    member.biometricEnrollment = {
      status, deviceUserId: String(deviceUserId).trim(),
      enrolledAt: status === "enrolled" ? new Date() : old.enrolledAt,
      requestedAt: old.requestedAt, consentAt: old.consentAt || (status === "enrolled" ? new Date() : undefined),
      lastError: String(lastError).slice(0, 300)
    };
    await member.save();
    res.json(member);
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: "That scanner User ID is already assigned to another member" });
    next(e);
  }
});

router.delete("/:id/biometric", validId, allow("admin"), async (req, res, next) => {
  try {
    const member = await Member.findById(req.params.id);
    if (!member) return res.status(404).json({ message: "Member not found" });
    member.biometricEnrollment = { status: "not-enrolled", deviceUserId: "", lastError: "" };
    await member.save();
    res.json({ message: "Enrollment removed. Also delete the user from the fingerprint terminal.", member });
  } catch (e) { next(e); }
});

// Permanent removal: admin-only. Related gym records are removed together.
// Device-side fingerprint data must also be deleted from the physical terminal using its vendor tools.
router.delete("/:id", validId, allow("admin"), async (req, res, next) => {
  try {
    const member = await Member.findById(req.params.id);
    if (!member) return res.status(404).json({ message: "Member not found" });
    const [paymentsDeleted, attendanceDeleted] = await Promise.all([
      Payment.deleteMany({ member: member._id }),
      Attendance.deleteMany({ member: member._id })
    ]);
    await Member.deleteOne({ _id: member._id });
    res.json({
      message: "Member permanently deleted with related payment and attendance records.",
      deviceUserId: member.biometricEnrollment?.deviceUserId || null,
      deviceCleanupRequired: Boolean(member.biometricEnrollment?.deviceUserId),
      deleted: { payments: paymentsDeleted.deletedCount || 0, attendance: attendanceDeleted.deletedCount || 0 }
    });
  } catch (e) { next(e); }
});
export default router;
