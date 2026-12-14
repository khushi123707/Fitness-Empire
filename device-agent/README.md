# Fitness Empire device agent

Bridge between the fingerprint terminal and the website server. Device requests are authenticated with HMAC-SHA256. Fingerprint templates stay on the terminal.

## Important: real hardware is not yet activated

The default behavior is now **fail-closed**. The old simulator no longer auto-accepts enrollments. Real scanner support requires a vendor SDK adapter. See [SF100-INTEGRATION.md](./SF100-INTEGRATION.md) for the ZKTeco SF100 target and required SDK interface.

## Explicit simulator test only

```powershell
node agent.js enroll --simulate
node agent.js scan 101 --simulate
```

Type `OK` when prompted to simulate a successful enrollment. This does not scan a finger and must not be used to control a real door.

## Real terminal setup

1. Configure `BIOMETRIC_DEVICE_ID` and `BIOMETRIC_DEVICE_SECRET` to match the server's `.env`.
2. Obtain the matching official SDK/API for the exact terminal model and firmware.
3. Implement the `enroll({deviceUserId,name})` and `startMatch(callback)` exports described in `SF100-INTEGRATION.md`.
4. Set `SCANNER_ADAPTER_MODULE=./sf100-adapter.js` in this folder's `.env`.
5. Test enrollment and denied/allowed membership cases with the lock relay disconnected first.

The SF100 is an IP-based terminal with TCP/IP, RS485 and USB Host interfaces, but this package does not include ZKTeco's proprietary SDK/protocol. No real fingerprint enrollment or door release is claimed until the matching adapter and physical terminal are installed and tested.
