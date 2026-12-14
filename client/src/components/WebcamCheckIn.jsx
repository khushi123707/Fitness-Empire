import React, { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, CheckCircle2, RefreshCw } from "lucide-react";
import api from "../api";

/**
 * Webcam-assisted attendance starter.
 * This previews the camera and lets staff confirm a member check-in.
 * It does NOT identify faces or claim biometric verification.
 * Add a vetted face-matching + liveness provider before enabling automatic recognition.
 */
export default function WebcamCheckIn() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraState, setCameraState] = useState("idle");
  const [memberCode, setMemberCode] = useState("");
  const [message, setMessage] = useState("");

  async function startCamera() {
    setMessage("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage("Camera access requires HTTPS or localhost and a supported browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraState("running");
    } catch (error) {
      setCameraState("error");
      setMessage(error.name === "NotAllowedError"
        ? "Camera permission was denied. Allow camera access in your browser settings."
        : `Could not start webcam: ${error.message}`);
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraState("idle");
  }

  async function confirmCheckIn(event) {
    event.preventDefault();
    if (!memberCode.trim()) return;
    try {
      await api.post("/attendance/check-in", { memberCode: memberCode.trim(), method: "manual" });
      setMessage("Check-in recorded. This was staff-confirmed, not face-verified.");
      setMemberCode("");
    } catch (error) {
      setMessage(error.response?.data?.message || "Could not record check-in.");
    }
  }

  useEffect(() => () => streamRef.current?.getTracks().forEach(track => track.stop()), []);

  return <section className="panel webcam-panel">
    <div className="panel-head">
      <div><h3>Webcam station</h3><p className="muted">Camera preview and staff-confirmed attendance</p></div>
      <span className={`pill ${cameraState === "running" ? "active" : "warning"}`}>{cameraState === "running" ? "Camera on" : "Camera off"}</span>
    </div>
    <div className="camera-frame">
      <video ref={videoRef} autoPlay muted playsInline />
      {cameraState !== "running" && <div className="camera-placeholder"><CameraOff size={30}/><span>Camera preview will appear here</span></div>}
    </div>
    <div className="camera-actions">
      {cameraState === "running"
        ? <button className="secondary" type="button" onClick={stopCamera}><CameraOff size={16}/> Stop camera</button>
        : <button className="primary" type="button" onClick={startCamera}><Camera size={16}/> Start webcam</button>}
      <form className="camera-checkin" onSubmit={confirmCheckIn}>
        <input value={memberCode} onChange={e=>setMemberCode(e.target.value)} placeholder="Member ID (FE-…)" aria-label="Member ID" required/>
        <button className="primary" type="submit"><CheckCircle2 size={16}/> Confirm entry</button>
      </form>
    </div>
    {message && <p className="camera-message">{message}</p>}
    <p className="muted camera-disclaimer">This is not facial recognition. Do not use the preview as proof of identity or as an access-control security measure.</p>
  </section>;
}
