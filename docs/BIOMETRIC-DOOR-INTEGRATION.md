# GymFlow biometric door integration (electric lock)

> **Note:** the site is now branded Fitness Empire. Device requests may use either `x-fitness-*` or the older `x-gymflow-*` headers (device, timestamp, signature). Member codes now look like `FE-123456`. Enrollment is requested from the website and confirmed by the device agent – see the main README and `device-agent/README.md`.

## Member fingerprint enrollment in the website

The Members directory now includes an **Enroll fingerprint** action for each member. Enroll the member on the compatible terminal first, then enter the exact scanner-assigned User ID in the website. The member record stores the scanner User ID, enrollment status and enrollment timestamp; it does not store fingerprint images or templates. The status is an administrative mapping and is not proof that the terminal completed enrollment unless the vendor workflow confirms it.

The signed access-decision response includes basic member details (name, member code, phone, plan, membership end and status) for the trusted door gateway to display after a successful match. The signed event API links verified check-in/check-out events to the member's attendance history.

## What this release does

- Adds a signed device-gateway API for access decisions (`POST /api/biometrics/decision`).
- Adds a signed attendance event API (`POST /api/biometrics/events`).
- Rejects unknown, inactive, suspended and expired members.
- Rejects stale requests (90-second timestamp window), invalid HMAC signatures and unapproved device IDs.
- Records verified fingerprint/face check-in events and supports check-out events.
- Keeps raw biometric images/templates out of GymFlow.

## What is not yet connected

This project does not contain a vendor-specific fingerprint driver/SDK. It cannot directly read a fingerprint terminal until the exact model, firmware, SDK and communication method are confirmed. It also does not energize a physical relay itself. The access terminal or its supported local SDK/gateway must use the `allowed` result to control the relay. Do not wire an untested relay to a live door.

## Server configuration

Copy `server/.env.example` to `server/.env` and set:

- `BIOMETRIC_DEVICE_ID`: exact trusted device identifier.
- `BIOMETRIC_DEVICE_SECRET`: a long random secret (at least 32 random bytes). Use a different secret per device in a multi-device deployment; this starter supports one shared secret/device ID.
- `DOOR_UNLOCK_MS`: requested unlock duration, default 3000 ms. The actual relay timer is configured on the terminal/controller.

Keep the secret out of the frontend, source control, logs and device UI. Use HTTPS even on a LAN where possible; firewall the API so only the local gateway can reach it.

## Signed request format

The gateway sends JSON with these headers:

- `x-gymflow-device: front-door-01`
- `x-gymflow-timestamp: <Unix seconds>`
- `x-gymflow-signature: <lowercase hex HMAC-SHA256>`

Signature input is exactly:

`<timestamp>.<raw HTTP JSON body>`

HMAC key is `BIOMETRIC_DEVICE_SECRET`. The JSON body must be serialized once and the exact same bytes signed and sent. Requests older than 90 seconds are rejected.

### Access decision

`POST /api/biometrics/decision`

```json
{"memberCode":"GF-000123","method":"fingerprint"}
```

The gateway may operate the lock only when the response contains `allowed: true`. Any timeout, malformed response, network failure or server error must fail closed (keep the door locked) while preserving a separate safe emergency-exit path.

### Attendance event

`POST /api/biometrics/events`

```json
{"memberCode":"GF-000123","method":"fingerprint","eventId":"vendor-unique-event-id","eventType":"check-in","occurredAt":"2026-12-13T06:30:00.000Z"}
```

For exit events set `eventType` to `check-out`. Use a unique vendor event ID for each check-in event. Vendor-side identity verification must happen before calling this API.

## Example Node signing helper (not a scanner driver)

```js
import crypto from "node:crypto";

export async function signedGymFlowRequest(url, body, { deviceId, secret }) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const rawBody = JSON.stringify(body);
  const signature = crypto.createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`).digest("hex");
  return fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-gymflow-device": deviceId,
      "x-gymflow-timestamp": timestamp,
      "x-gymflow-signature": signature
    },
    body: rawBody
  });
}
```

The vendor SDK callback should supply the verified `memberCode` and method to this helper. Never trust a member code typed by an untrusted client as proof of fingerprint identity.

## Electric lock safety

Have a qualified access-control installer select the lock and power supply based on door type, fire/egress rules and the lock's voltage/current requirements. Include an accessible exit button and emergency release. Confirm whether the door requires fail-safe or fail-secure behavior under power loss. Do not put people behind a lock that cannot be opened safely from inside. Test fire alarm release where applicable.

## Before purchasing a terminal under ₹10,000

Get written confirmation from the seller for all of the following:

1. Exact model and firmware support fingerprint access control (not attendance-only mode).
2. Documented SDK/API and sample code for Windows or LAN integration.
3. External relay output compatible with your lock/controller.
4. Event callback or access-decision integration that can deny expired memberships in real time.
5. Local/on-device biometric matching; no raw fingerprint export required.
6. Commercial-use licensing and local support/warranty.

A USB fingerprint reader, attendance-only terminal or Aadhaar RD device is not a substitute for a supported access-control SDK.
