import React, { useCallback, useEffect, useState } from "react";
import { Fingerprint, X, CheckCircle2, Loader2, ShieldCheck, Trash2, AlertCircle, RefreshCw } from "lucide-react";
import api from "../api";

const LABEL = { "not-enrolled": "Not enrolled", pending: "Waiting for scanner", enrolled: "Enrolled", failed: "Enrollment failed" };

export default function EnrollModal({ memberId, user, onClose }) {
  const [member, setMember] = useState(null);
  const [consent, setConsent] = useState(false);
  const [scannerId, setScannerId] = useState("");
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const load = useCallback(async () => {
    try { const { data } = await api.get(`/members/${memberId}`); setMember(data.member); }
    catch (e) { setError(e.response?.data?.message || "Could not load member"); }
  }, [memberId]);
  useEffect(() => { load(); }, [load]);

  const enrollment = member?.biometricEnrollment || {};
  const status = enrollment.status || "not-enrolled";
  // While waiting for the scanner, poll so the status flips to "Enrolled" automatically.
  useEffect(() => {
    if (status !== "pending") return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [status, load]);

  async function run(fn, done) {
    setBusy(true); setError(""); setInfo("");
    try { const data = await fn(); if (data?.member) setMember(data.member); else if (data?._id) setMember(data); setInfo(done); }
    catch (e) { setError(e.response?.data?.message || "Request failed"); }
    finally { setBusy(false); }
  }
  const request = reenroll => run(
    async () => (await api.post(`/members/${memberId}/biometric/request`, { consent, deviceUserId: scannerId.trim() || undefined, reenroll })).data,
    "Enrollment queued. Ask the member to place their finger on the scanner."
  );
  const confirmManual = () => run(
    async () => (await api.patch(`/members/${memberId}/biometric`, { status: "enrolled", deviceUserId: scannerId.trim() || enrollment.deviceUserId })).data,
    "Marked as enrolled."
  );
  const remove = () => {
    if (!window.confirm("Remove this member's fingerprint enrollment? Also delete the user from the scanner terminal.")) return;
    run(async () => (await api.delete(`/members/${memberId}/biometric`)).data, "Enrollment removed.");
  };

  return <div className="modal-backdrop" onClick={onClose}><div className="modal enroll-modal" onClick={e => e.stopPropagation()}>
    <div className="panel-head"><div><p className="eyebrow">FINGERPRINT ENROLLMENT</p><h3>{member?.name || "Loading…"}</h3><p className="muted">{member?.memberCode}</p></div><button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X/></button></div>

    <div className={`enroll-state ${status}`}>
      <div className="enroll-icon">{status === "pending" ? <Loader2 className="spin" size={26}/> : status === "enrolled" ? <CheckCircle2 size={26}/> : status === "failed" ? <AlertCircle size={26}/> : <Fingerprint size={26}/>}</div>
      <div><b>{LABEL[status]}</b>
        <small>{enrollment.deviceUserId ? `Scanner User ID: ${enrollment.deviceUserId}` : "No scanner User ID yet"}{status === "enrolled" && enrollment.enrolledAt ? ` · ${new Date(enrollment.enrolledAt).toLocaleDateString("en-IN")}` : ""}</small>
        {status === "failed" && enrollment.lastError && <small className="error">{enrollment.lastError}</small>}
      </div>
    </div>

    {status === "pending" && <ol className="enroll-steps">
      <li className="done">Consent recorded & scanner ID <b>{enrollment.deviceUserId}</b> reserved</li>
      <li className="now">Member places finger on the scanner (device agent: <code>node agent.js enroll</code>)</li>
      <li>Status turns <b>Enrolled</b> automatically</li>
    </ol>}

    {(status === "not-enrolled" || status === "failed" || status === "enrolled") && <>
      <label className="consent"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)}/>
        <span><ShieldCheck size={15}/> The member has agreed to fingerprint enrollment for gym entry. Only the scanner User ID is stored here — never the fingerprint itself.</span></label>
      <label className="field">Scanner User ID <small className="muted">(optional – leave empty to auto-assign the next free number)</small>
        <input value={scannerId} onChange={e => setScannerId(e.target.value)} placeholder={enrollment.deviceUserId || "e.g. 12"} inputMode="numeric"/></label>
    </>}

    {error && <p className="error">{error}</p>}
    {info && <p className="camera-message">{info}</p>}

    <div className="modal-actions wrap">
      {(status === "not-enrolled" || status === "failed") && <button className="primary" disabled={busy || !consent} onClick={() => request(false)}><Fingerprint size={16}/>{status === "failed" ? "Retry enrollment" : "Request enrollment"}</button>}
      {status === "enrolled" && <button className="secondary" disabled={busy || !consent} onClick={() => request(true)}><RefreshCw size={15}/>Re-enroll</button>}
      {status !== "enrolled" && <button className="secondary" disabled={busy} onClick={() => setManual(v => !v)}>Already enrolled on terminal?</button>}
      {user?.role === "admin" && status !== "not-enrolled" && <button className="secondary danger" disabled={busy} onClick={remove}><Trash2 size={15}/>Remove</button>}
      <button className="secondary" onClick={onClose}>Close</button>
    </div>
    {manual && status !== "enrolled" && <div className="manual-box"><p className="muted">If the finger was already enrolled directly on the terminal, enter its User ID and confirm.</p>
      <div className="camera-checkin"><input value={scannerId} onChange={e => setScannerId(e.target.value)} placeholder="Scanner User ID"/><button className="primary" disabled={busy || !(scannerId.trim() || enrollment.deviceUserId)} onClick={confirmManual}>Confirm enrolled</button></div></div>}
  </div></div>;
}
