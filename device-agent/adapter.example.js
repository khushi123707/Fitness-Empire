// Copy to sf100-adapter.js only after obtaining the matching official ZKTeco SDK/API.
// This is an interface example, NOT a working SF100 driver.
export async function enroll({ deviceUserId, name }) {
  throw new Error(`SF100 SDK not installed/configured; cannot enroll ${name} as ${deviceUserId}`);
}

export async function startMatch(_onMatch) {
  throw new Error("SF100 SDK not installed/configured; cannot receive real fingerprint matches");
}
