# ZKTeco SF100 integration status

This project now has a fail-closed vendor-adapter interface for the ZKTeco SF100 target. It does **not** claim that a real SF100 has been enrolled or tested: no SF100 SDK, device firmware details, terminal IP, or physical unit was supplied.

## What is already connected in Fitness Empire

- The website reserves the next unused numeric scanner User ID when the User ID field is left blank.
- The device agent reads the signed enrollment queue and reports success/failure to the website.
- Access decisions reject missing, inactive, suspended, and expired members.
- Attendance events are recorded after a successful access decision.
- Fingerprint templates are not sent to or stored by the website.

## SF100 hardware facts

ZKTeco's SF100 product information lists TCP/IP, RS485 and USB Host communications, fingerprint capacity up to 1,500, and direct electric-lock / door-sensor / exit-button interfaces. It can operate standalone or in a networked setup. These facts do not disclose a public command protocol for remote fingerprint-template enrollment. See the official product page: https://www.zkteco.com/en/SFSeries/SF100

## Required to finish the real adapter

Obtain the exact SF100 firmware/region and the matching ZKTeco SDK/API documentation or an authorized integration library from ZKTeco. Then implement a module exporting:

```js
export async function enroll({ deviceUserId, name }) {
  // Use the official SDK to put the terminal into enrollment for deviceUserId.
  // Resolve only after the terminal confirms successful capture and storage.
  // Return { ok: true } or { ok: false, error: "..." }.
}

export async function startMatch(onMatch) {
  // Subscribe to terminal verification events using the official SDK.
  // Call onMatch({ deviceUserId, occurredAt }) only after a real verified match.
}
```

Set `SCANNER_ADAPTER_MODULE=./sf100-adapter.js` in `device-agent/.env`. The adapter must use the official SDK and must never export fingerprint images/templates to the website. The current app's server endpoints are documented in the root README.

## Safe test mode

Simulation is explicit and cannot be mistaken for a real fingerprint scan:

```powershell
node agent.js enroll --simulate
node agent.js scan 101 --simulate
```

Type `OK` to simulate an enrollment success. Without `--simulate` or a configured vendor adapter, the agent stops with an error. It never silently auto-accepts an enrollment.

## Door wiring and safety

Use a qualified access-control installer for lock power, relay, exit button, door contact, fire/emergency release, and fail-safe/fail-secure configuration. Do not connect a lock directly to a PC or improvise wiring from software instructions. The SF100's listed lock interface may allow direct control, but the exact lock type and local safety requirements must be verified against the model's installation guide. Keep a working mechanical/emergency egress at all times.
