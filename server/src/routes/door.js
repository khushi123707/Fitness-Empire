import { Router } from "express";
import crypto from "node:crypto";
import { protect, allow } from "../middleware/auth.js";
import { DoorAudit } from "../models.js";

const router = Router();

router.get("/status", protect, allow("admin"), (_req, res) => {
  res.json({
    configured: Boolean(process.env.DOOR_CONTROLLER_URL && process.env.DOOR_CONTROLLER_SECRET),
    deviceId: process.env.DOOR_CONTROLLER_ID || "front-door",
    message: process.env.DOOR_CONTROLLER_URL && process.env.DOOR_CONTROLLER_SECRET
      ? "Door controller connection is configured. Live physical status requires a controller status endpoint."
      : "Door controller is not configured. Website unlock is disabled."
  });
});

router.post("/emergency-unlock", protect, allow("admin"), async (req, res) => {
  const controllerUrl = process.env.DOOR_CONTROLLER_URL;
  const secret = process.env.DOOR_CONTROLLER_SECRET;
  const deviceId = process.env.DOOR_CONTROLLER_ID || "front-door";
  if (!controllerUrl || !secret) {
    return res.status(503).json({ message: "Door controller is not configured. No unlock command was sent." });
  }
  // Only permit a configured local-network controller URL; never accept a URL from the browser.
  let parsed;
  try { parsed = new URL(controllerUrl); } catch { return res.status(500).json({ message: "Invalid controller URL configuration." }); }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    return res.status(500).json({ message: "Controller URL must use HTTP or HTTPS." });
  }

  const body = JSON.stringify({
    command: "emergency-unlock",
    deviceId,
    requestedAt: new Date().toISOString(),
    durationMs: Math.min(Math.max(Number(process.env.DOOR_EMERGENCY_UNLOCK_MS || 5000), 1000), 15000),
    requestId: crypto.randomUUID()
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = crypto.createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");

  const controllerAbort = new AbortController();
  const timeout = setTimeout(() => controllerAbort.abort(), 5000);
  try {
    const response = await fetch(new URL("/api/door/unlock", controllerUrl), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-gymflow-device": deviceId,
        "x-gymflow-timestamp": timestamp,
        "x-gymflow-signature": signature
      },
      body,
      signal: controllerAbort.signal
    });
    const resultText = await response.text();
    let result = {};
    try { result = resultText ? JSON.parse(resultText) : {}; } catch {}
    if (!response.ok || result.unlocked !== true) {
      await DoorAudit.create({
        action: "emergency-unlock", requestedBy: req.user._id, requestedByName: req.user.name,
        deviceId, result: "failed", detail: `Controller rejected command (HTTP ${response.status}).`
      });
      return res.status(502).json({ message: "Controller did not confirm door release. Check the controller and door manually." });
    }
    await DoorAudit.create({
      action: "emergency-unlock", requestedBy: req.user._id, requestedByName: req.user.name,
      deviceId, result: "success", detail: "Controller confirmed emergency release."
    });
    return res.json({ message: "Emergency unlock command confirmed by door controller.", unlocked: true, durationMs: body && JSON.parse(body).durationMs });
  } catch (error) {
    await DoorAudit.create({
      action: "emergency-unlock", requestedBy: req.user._id, requestedByName: req.user.name,
      deviceId, result: "failed", detail: "Controller unavailable or request timed out."
    });
    return res.status(502).json({ message: "Door controller unavailable. No successful unlock was confirmed." });
  } finally {
    clearTimeout(timeout);
  }
});

router.get("/audit", protect, allow("admin"), async (_req, res, next) => {
  try {
    const rows = await DoorAudit.find().sort({ createdAt: -1 }).limit(50).lean();
    res.json(rows);
  } catch (error) { next(error); }
});

export default router;
