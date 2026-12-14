import { Router } from "express";
import { Payment, Member } from "../models.js";
import { protect } from "../middleware/auth.js";
import { PLAN_MONTHS, addMonths } from "../utils.js";
const router = Router();
router.use(protect);

router.get("/", async (req, res, next) => {
  try {
    const rows = await Payment.find().populate("member", "name memberCode phone").sort({ paidAt: -1 }).limit(500);
    res.json(rows);
  } catch (e) { next(e); }
});
router.post("/", async (req, res, next) => {
  try {
    const { memberId, amount, method, periodStart, periodEnd, reference, notes } = req.body;
    if (!memberId || !(Number(amount) > 0)) return res.status(400).json({ message: "Member and positive amount are required" });
    const member = await Member.findById(memberId);
    if (!member) return res.status(404).json({ message: "Member not found" });
    if (periodStart && Number.isNaN(new Date(periodStart).getTime())) return res.status(400).json({ message: "Invalid membership start date" });
    if (periodEnd && Number.isNaN(new Date(periodEnd).getTime())) return res.status(400).json({ message: "Invalid membership end date" });
    if (periodStart && periodEnd && new Date(periodEnd) < new Date(periodStart)) return res.status(400).json({ message: "Membership end date must be after start date" });
    let start = periodStart ? new Date(periodStart) : undefined;
    let end = periodEnd ? new Date(periodEnd) : undefined;
    // No end date supplied: extend by the member's plan, starting from the later of today or the current expiry.
    if (!end && PLAN_MONTHS[member.plan]) {
      const now = new Date();
      start = start || (member.membershipEnd && new Date(member.membershipEnd) > now ? new Date(member.membershipEnd) : now);
      end = addMonths(start, PLAN_MONTHS[member.plan]);
    }
    const payment = await Payment.create({ member: memberId, amount: Number(amount), method, periodStart: start, periodEnd: end, reference, notes, receivedBy: req.user._id });
    if (end) await Member.findByIdAndUpdate(memberId, { membershipStart: start || new Date(), membershipEnd: end, status: "active" });
    res.status(201).json(await payment.populate("member", "name memberCode"));
  } catch (e) { next(e); }
});
router.get("/summary", async (_req, res, next) => {
  try {
    const now = new Date(); const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const [total, month] = await Promise.all([
      Payment.aggregate([{ $group: { _id: null, total: { $sum: "$amount" } } }]),
      Payment.aggregate([{ $match: { paidAt: { $gte: start } } }, { $group: { _id: null, total: { $sum: "$amount" } } }])
    ]);
    res.json({ lifetime: total[0]?.total || 0, thisMonth: month[0]?.total || 0 });
  } catch (e) { next(e); }
});
export default router;
