# GymFlow webcam and biometric integration on Windows 10/11

## What works now
The browser can request webcam access using `getUserMedia` when served from `localhost` or HTTPS. The included `WebcamCheckIn` component previews the webcam and allows staff to confirm attendance by member code.

This is deliberately **not facial recognition**. A webcam feed alone cannot identify a member. Automatic identity matching needs a face-embedding model, enrollment and matching workflow, presentation-attack/liveness checks, device authentication, and secure storage. Do not use a basic face detector or a photo comparison as an access-control system.

## Add the webcam station to the app
Import `WebcamCheckIn` in `client/src/App.jsx`, then add a navigation item and render the component for a `Webcam` section. For a quick test, temporarily import it and render `<WebcamCheckIn />` inside the Dashboard JSX.

## Windows setup
1. Connect a USB webcam and allow Windows camera access:
   Settings → Privacy & security → Camera → Camera access ON → Let desktop apps access your camera ON.
2. Start the GymFlow backend and frontend using the README instructions.
3. Open the Vite URL on the same computer. Browser camera access is allowed on `localhost`; a remote plain-HTTP IP address is not a secure context.
4. Click **Start webcam** and allow browser permission.
5. Use a member code to test staff-confirmed attendance.

## Production face recognition architecture
Recommended flow:
1. Member gives explicit informed consent and receives a clear alternative check-in method.
2. Enrollment happens at the gym desk, with staff verifying the member's identity.
3. A local Windows device agent talks to a supported face-recognition SDK/provider.
4. The provider performs matching and presentation-attack/liveness checks locally where possible.
5. The device agent sends only a signed result (`memberCode`, `deviceId`, `eventId`, `method`, timestamp, verification status) to the API.
6. The backend validates the device signature, replay protection, membership status and duplicate event ID before recording attendance.
7. Provide retention limits, deletion, access controls, audit trails, and a non-biometric alternative.

Do not send face images or biometric templates to a general-purpose API without a reviewed legal, privacy and security design. Do not rely on a single RGB webcam plus a simple image comparison to prevent spoofing.

## Fingerprint scanner purchase
No scanner has been selected yet. Before buying, check:
- Windows 10/11 driver support
- A documented SDK/API for desktop integration (not merely a USB reader driver)
- Local/on-device matching and template protection
- Liveness / spoof resistance and audit capability
- Developer access, licensing and support in India
- Whether the SDK permits commercial gym attendance use

Aadhaar/UIDAI RD devices are designed for regulated Aadhaar authentication workflows; they are not generic fingerprint readers for a gym membership database. Do not buy an RD device expecting it to expose raw fingerprint matching to GymFlow.

## Important
The starter's development biometric event endpoint is not production-secure. It is disabled in production until authentication is added. Do not expose it to the public internet or use it for real access decisions as-is.
