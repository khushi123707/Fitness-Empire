#!/usr/bin/env node
// Fitness Empire device agent (reference implementation, no dependencies, Node 20+).
//
// This agent sits between the fingerprint terminal and the website server:
//   * `enroll`  - polls the website for members queued for fingerprint enrollment, asks the scanner to enroll
//                 each one under the reserved scanner User ID, then reports success/failure (signed).
//   * `scan <id>` - asks the server for an access decision for a scanner User ID, and records the check-in.
//
// IMPORTANT: scanner I/O lives in the `scanner` object below. It is a SIMULATOR so that the whole flow can be
// tested without hardware. For a real terminal (ZKTeco, Realtime, Mantra, ...) replace `scanner.enroll()` and
// `scanner.onMatch()` with calls to the vendor SDK. Fingerprint templates must stay on the terminal.
import crypto from "node:crypto";
import fs from "node:fs";
import readline from "node:readline/promises";

function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
}
loadEnv(new URL("./.env", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
loadEnv(new URL("../server/.env", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));

const API = (process.env.FE_API_URL || `http://localhost:${process.env.PORT || 5000}/api`).replace(/\/$/, "");
const DEVICE_ID = process.env.BIOMETRIC_DEVICE_ID;
const SECRET = process.env.BIOMETRIC_DEVICE_SECRET;
if (!DEVICE_ID || !SECRET) { console.error("BIOMETRIC_DEVICE_ID and BIOMETRIC_DEVICE_SECRET must be set (server/.env or device-agent/.env)."); process.exit(1); }

async function signed(method, path, body) {
  const raw = body === undefined ? "" : JSON.stringify(body);
  const ts = String(Math.floor(Date.now() / 1000));
  const signature = crypto.createHmac("sha256", SECRET).update(`${ts}.${raw}`).digest("hex");
  try {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-fitness-device": DEVICE_ID, "x-fitness-timestamp": ts, "x-fitness-signature": signature },
      body: body === undefined ? undefined : raw
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  } catch (e) {
    return { status: 0, data: { message: `Server not reachable at ${API} (${e.cause?.code || e.message})` } };
  }
}

// ---- Scanner adapter -----------------------------------------------------------------------
// Fail closed by default. SF100 supports TCP/IP, but its vendor SDK/protocol must be supplied
// for the exact firmware. A generic TCP socket is NOT a fingerprint SDK.
const interactive = Boolean(process.stdin.isTTY);
const rl = interactive ? readline.createInterface({ input: process.stdin, output: process.stdout }) : null;

async function loadScannerAdapter() {
  if (process.argv.includes("--simulate")) {
    return {
      async enroll({ deviceUserId, name }) {
        if (!rl) return { ok: false, error: "Simulation requires an interactive terminal; no auto-accept." };
        const a = await rl.question(`\n[SIMULATOR ONLY] Enroll ${name} as User ID ${deviceUserId}. Type OK to simulate success: `);
        return a.trim().toLowerCase() === "ok" ? { ok: true } : { ok: false, error: "Simulation cancelled." };
      },
      async startMatch() { throw new Error("Simulator cannot perform real fingerprint matching."); }
    };
  }
  const modulePath = process.env.SCANNER_ADAPTER_MODULE;
  if (!modulePath) throw new Error("No real scanner adapter configured. Set SCANNER_ADAPTER_MODULE to a vendor SDK adapter. No simulated enrollment will be accepted.");
  const { pathToFileURL } = await import("node:url");
  const { resolve } = await import("node:path");
  const mod = await import(pathToFileURL(resolve(process.cwd(), modulePath)).href);
  const adapter = mod.default || mod.adapter || mod;
  if (typeof adapter.enroll !== "function" || typeof adapter.startMatch !== "function")
    throw new Error("Adapter must export enroll({deviceUserId,name}) and startMatch(callback).");
  return adapter;
}
let scanner;

async function enrollLoop(once) {
  console.log(`Watching ${API} for enrollment requests as device "${DEVICE_ID}"…`);
  do {
    const { status, data } = await signed("GET", "/biometrics/enrollment-queue");
    if (status !== 200) { console.error("Queue error:", status, data.message); }
    else for (const job of data.queue) {
      const r = await scanner.enroll({ deviceUserId: job.deviceUserId, name: `${job.name} (${job.memberCode})` });
      const out = await signed("POST", "/biometrics/enrollment-result", { memberCode: job.memberCode, success: r.ok, error: r.error });
      console.log(r.ok ? "✔ Enrolled" : "✘ Failed", job.memberCode, "→", out.data.message);
    }
    if (!once) await new Promise(r => setTimeout(r, 4000));
  } while (!once);
}

async function scan(deviceUserId) {
  if (!process.argv.includes("--simulate")) throw new Error("Manual User ID scans are disabled outside simulator mode; real matches must originate from the vendor adapter.");
  const decision = await signed("POST", "/biometrics/decision", { deviceUserId, method: "fingerprint" });
  const d = decision.data;
  console.log(d.allowed ? `ACCESS GRANTED for ${d.member?.name} (${d.member?.memberCode}) – unlock ${d.unlockMilliseconds} ms` : `ACCESS DENIED: ${d.reason || decision.data.message}`);
  if (!d.allowed) return;
  const ev = await signed("POST", "/biometrics/events", { deviceUserId, method: "fingerprint", eventId: crypto.randomUUID(), eventType: process.argv.includes("out") ? "check-out" : "check-in", occurredAt: new Date().toISOString() });
  console.log(ev.status, ev.data.message);
}

const [cmd, arg] = process.argv.slice(2);
try {
  if (cmd === "enroll") {
    scanner = await loadScannerAdapter();
    await enrollLoop(process.argv.includes("--once"));
  } else if (cmd === "scan" && arg) {
    scanner = await loadScannerAdapter();
    await scan(arg);
  } else {
    console.log("Usage:\n  node agent.js enroll [--once] [--simulate]\n  node agent.js scan <scannerUserId> --simulate (test only)");
  }
} catch (error) {
  console.error("[DEVICE AGENT]", error.message);
  process.exitCode = 1;
} finally { rl?.close(); }
