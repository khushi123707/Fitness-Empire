import { Router } from "express";
import mongoose from "mongoose";
import { Attendance, Member } from "../models.js";
import { protect } from "../middleware/auth.js";
import { isExpired } from "../utils.js";
const router = Router();
router.use(protect);

router.get("/", async (req, res, next) => {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date(new Date().setHours(0, 0, 0, 0));
    const to = req.query.to ? new Date(req.query.to) : new Date(new Date().setHours(23, 59, 59, 999));
    res.json(await Attendance.find({ checkIn: { $gte: from, $lte: to } }).populate("member", "name memberCode phone").sort({ checkIn: -1 }).limit(500));
  } catch (e) { next(e); }
});

router.post("/check-in", async (req, res, next) => {
  try {
    const { memberId, memberCode, method, deviceId } = req.body;
    const or = [];
    if (memberId && mongoose.isValidObjectId(memberId)) or.push({ _id: memberId });
    if (memberCode) or.push({ memberCode: String(memberCode).trim().toUpperCase() });
    const member = or.length ? await Member.findOne({ $or: or }) : null;
    if (!member) return res.status(404).json({ message: "Member not found" });
    if (member.status !== "active") return res.status(400).json({ message: "Member is not active" });
    if (isExpired(member)) return res.status(403).json({ message: "Membership has expired. Renew before check-in." });
    const open = await Attendance.findOne({ member: member._id, checkOut: null });
    if (open) return res.status(409).json({ message: "Member is already checked in", attendance: open });
    const safeMethod = ["manual", "qr"].includes(method) ? method : "manual"; // fingerprint/face only via the signed device API
    const attendance = await Attendance.create({ member: member._id, method: safeMethod, deviceId });
    res.status(201).json(await attendance.populate("member", "name memberCode"));
  } catch (e) { next(e); }
});

router.post("/check-out", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.body.memberId)) return res.status(400).json({ message: "Valid memberId is required" });
    const open = await Attendance.findOne({ member: req.body.memberId, checkOut: null }).sort({ checkIn: -1 });
    if (!open) return res.status(404).json({ message: "No open attendance session found" });
    open.checkOut = new Date(); await open.save();
    res.json(open);
  } catch (e) { next(e); }
});

router.post("/:id/check-out", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid attendance id" });
    const row = await Attendance.findById(req.params.id);
    if (!row) return res.status(404).json({ message: "Attendance record not found" });
    if (row.checkOut) return res.status(409).json({ message: "Already checked out" });
    row.checkOut = new Date(); await row.save();
    res.json(row);
  } catch (e) { next(e); }
});
export default router;
