import { Router } from "express";
import { Member, Attendance, Payment } from "../models.js";
import { protect } from "../middleware/auth.js";
const router = Router();
router.use(protect);
router.get("/", async (_req, res, next) => {
  try {
    const now = new Date(); const dayStart = new Date(now); dayStart.setHours(0,0,0,0);
    const dayEnd = new Date(now); dayEnd.setHours(23,59,59,999);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const [members, active, today, revenue, due, recent] = await Promise.all([
      Member.countDocuments(), Member.countDocuments({ status: "active", $or: [{ membershipEnd: null }, { membershipEnd: { $gte: now } }] }),
      Attendance.countDocuments({ checkIn: { $gte: dayStart, $lte: dayEnd } }),
      Payment.aggregate([{ $match: { paidAt: { $gte: monthStart } } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
      Member.countDocuments({ membershipEnd: { $lt: now }, status: "active" }),
      Attendance.find({ checkIn: { $gte: dayStart, $lte: dayEnd } }).populate("member", "name memberCode").sort({ checkIn: -1 }).limit(8)
    ]);
    res.json({ members, active, today, revenue: revenue[0]?.total || 0, due, recent });
  } catch (e) { next(e); }
});
export default router;
