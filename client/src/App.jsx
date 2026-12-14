import React, { useEffect, useMemo, useState } from "react";
import { Activity, Users, IndianRupee, CalendarCheck, LayoutDashboard, CreditCard, Fingerprint, Settings, LogOut, Search, Plus, Menu, X, Dumbbell, Clock3, AlertCircle, CheckCircle2, DoorOpen, ShieldAlert, LockKeyhole } from "lucide-react";
import api from "./api";
import WebcamCheckIn from "./components/WebcamCheckIn";
import EnrollModal from "./components/EnrollModal";

const money = n => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n || 0);
const date = d => d ? new Date(d).toLocaleDateString("en-IN") : "—";

function Login({ onLogin }) {
  const [email,setEmail]=useState("admin@fitnessempire.local"), [password,setPassword]=useState(""), [error,setError]=useState(""), [busy,setBusy]=useState(false);
  async function submit(e){e.preventDefault();setBusy(true);setError("");try{const {data}=await api.post("/auth/login",{email,password});localStorage.setItem("gymflow_token",data.token);onLogin(data.user);}catch(err){setError(err.response?.data?.message||"Could not connect to server");}finally{setBusy(false);}}
  return <div className="login-wrap"><form className="login-card" onSubmit={submit}><img className="login-logo" src="/logo.png" alt="Fitness Empire – Train, Track, Grow"/><p className="eyebrow center">GYM MANAGEMENT SYSTEM</p><h1>Welcome back</h1><p className="muted center">Sign in to manage members, attendance and payments.</p><label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Your admin password"/></label>{error&&<p className="error">{error}</p>}<button className="primary full" disabled={busy}>{busy?"Signing in…":"Sign in"}</button><small className="muted">Admin credentials are configured in server/.env</small></form></div>
}

export default function App(){
 const [user,setUser]=useState(null),[section,setSection]=useState("Dashboard"),[menu,setMenu]=useState(false),[stats,setStats]=useState(null),[members,setMembers]=useState([]),[payments,setPayments]=useState([]),[attendance,setAttendance]=useState([]),[query,setQuery]=useState(""),[modal,setModal]=useState(false),[enrollId,setEnrollId]=useState(null),[notice,setNotice]=useState("");
 const [form,setForm]=useState({name:"",phone:"",email:"",plan:"monthly",feeAmount:"",membershipEnd:""});
 const [payForm,setPayForm]=useState({memberId:"",amount:"",method:"cash",periodEnd:""});
 const [checkCode,setCheckCode]=useState("");
 const [loading,setLoading]=useState(false);
 const [lightMode,setLightMode]=useState(()=>localStorage.getItem("fitness_empire_theme")==="light");
 useEffect(()=>{document.documentElement.classList.toggle("light-mode",lightMode);localStorage.setItem("fitness_empire_theme",lightMode?"light":"dark");},[lightMode]);
 const nav=[["Dashboard",LayoutDashboard],["Members",Users],["Plans",Dumbbell],["Attendance",CalendarCheck],["Payments",CreditCard],["Reports",Activity],["Biometrics",Fingerprint],["Door Security",DoorOpen],["Webcam",Activity],["Settings",Settings]];
 useEffect(()=>{if(localStorage.getItem("gymflow_token")) api.get("/auth/me").then(r=>setUser(r.data.user)).catch(()=>localStorage.removeItem("gymflow_token"));},[]);
 useEffect(()=>{if(user)refresh();},[user,section]);
 async function refresh(){
  setLoading(true);
  try{
   const [s,m,p,a]=await Promise.all([api.get("/dashboard"),api.get("/members"),api.get("/payments"),api.get("/attendance")]);
   setStats(s.data);setMembers(m.data);setPayments(p.data);setAttendance(a.data);
  }catch(e){setNotice(e.response?.data?.message||"Unable to load data");}finally{setLoading(false);}
 }
 function logout(){localStorage.removeItem("gymflow_token");setUser(null);}
 async function addMember(e){e.preventDefault();try{await api.post("/members",{...form,feeAmount:Number(form.feeAmount||0),membershipEnd:form.membershipEnd||undefined});setModal(false);setForm({name:"",phone:"",email:"",plan:"monthly",feeAmount:"",membershipEnd:""});setNotice("Member added successfully");refresh();}catch(e){setNotice(e.response?.data?.message||"Could not add member");}}
 async function checkIn(e){e.preventDefault();try{await api.post("/attendance/check-in",{memberCode:checkCode});setCheckCode("");setNotice("Attendance recorded");refresh();}catch(e){setNotice(e.response?.data?.message||"Check-in failed");}}
 async function checkOut(row){try{await api.post(`/attendance/${row._id}/check-out`);setNotice(`${row.member?.name||"Member"} checked out`);refresh();}catch(e){setNotice(e.response?.data?.message||"Check-out failed");}}
 async function addPayment(e){e.preventDefault();try{await api.post("/payments",{...payForm,amount:Number(payForm.amount),periodEnd:payForm.periodEnd||undefined});setPayForm({memberId:"",amount:"",method:"cash",periodEnd:""});setNotice("Payment recorded");refresh();}catch(e){setNotice(e.response?.data?.message||"Payment failed");}}
 async function removeBiometric(m){
  if(user?.role!=="admin")return;
  if(!window.confirm(`Remove fingerprint enrollment for ${m.name}? This clears the website mapping. You must also remove the fingerprint user from the physical terminal.`))return;
  try{await api.delete(`/members/${m._id}/biometric`);setNotice(`Fingerprint mapping removed for ${m.name}. Remove User ID ${m.biometricEnrollment?.deviceUserId||""} from the terminal too.`);refresh();}
  catch(e){setNotice(e.response?.data?.message||"Could not remove fingerprint enrollment");}
 }
 async function deleteMember(m){
  if(user?.role!=="admin")return;
  const ok=window.confirm(`PERMANENTLY DELETE ${m.name} (${m.memberCode})? This also deletes their payment history and attendance records. This cannot be undone. If enrolled, the fingerprint must separately be deleted from the physical scanner.`);
  if(!ok)return;
  try{const {data}=await api.delete(`/members/${m._id}`);setNotice(data.deviceCleanupRequired?`${data.message} Also delete scanner User ID ${data.deviceUserId} from the physical terminal.`:data.message);refresh();}
  catch(e){setNotice(e.response?.data?.message||"Could not delete member");}
 }
 const filtered=useMemo(()=>members.filter(m=>(m.name+" "+m.phone+" "+m.memberCode).toLowerCase().includes(query.toLowerCase())),[members,query]);
 if(!user)return <Login onLogin={setUser}/>;
 return <div className={`app-shell ${lightMode?"light-shell":""}`}>
  <aside className={`sidebar ${menu?"open":""}`}><div className="logo"><img className="side-logo" src="/logo.png" alt="Fitness Empire logo"/><span>Fitness <span className="accent">Empire</span></span><button className="mobile-close" onClick={()=>setMenu(false)}><X/></button></div><div className="side-label">WORKSPACE</div>{nav.map(([name,Icon])=><button key={name} className={`nav-item ${section===name?"active":""}`} onClick={()=>{setSection(name);setMenu(false);}}><Icon size={18}/>{name}</button>)}<div className="side-bottom"><div className="user-chip"><div className="avatar">{user.name?.[0]||"A"}</div><div><b>{user.name}</b><small>{user.role}</small></div></div><button className="nav-item" onClick={logout}><LogOut size={18}/>Sign out</button></div></aside>
  {menu&&<div className="scrim" onClick={()=>setMenu(false)}/>}
  <main className="main"><header className="topbar"><button className="mobile-menu" onClick={()=>setMenu(true)}><Menu/></button><div><p className="eyebrow">FITNESS EMPIRE / {section.toUpperCase()}</p><h2>{section}</h2></div><div className="top-user"><span className="status-dot"/>System online <div className="avatar">{user.name?.[0]||"A"}</div></div></header>
  {notice&&<div className="notice" onClick={()=>setNotice("")}>{notice}<X size={15}/></div>}
  {loading&&<div className="muted loading">Refreshing records…</div>}
  {section==="Dashboard"&&<>
   <section className="empire-hero">
    <div className="hero-copy"><p className="eyebrow">PREMIUM GYM MANAGEMENT</p><h1>Welcome to<br/><span>Fitness Empire</span></h1><p>Stronger You. Healthier Tomorrow.</p><button className="hero-cta" onClick={()=>setModal(true)}>Get Started <span>→</span></button></div>
    <img className="hero-logo" src="/logo.png" alt="Fitness Empire logo"/>
    <div className="hero-slogan">NO PAIN<br/><b>NO GAIN</b></div>
   </section>
   <div className="welcome"><div><p className="eyebrow">YOUR GYM AT A GLANCE</p><h2>Dashboard Overview</h2><p className="muted">Manage members, attendance, plans and payments in one place.</p></div><button className="primary" onClick={()=>setModal(true)}><Plus size={17}/> Add member</button></div>
   <div className="stat-grid"><Stat icon={Users} label="Total Members" value={stats?.members??"—"} tone="violet"/><Stat icon={CalendarCheck} label="Today's Check-ins" value={stats?.today??"—"} tone="green"/><Stat icon={Dumbbell} label="Active Plans" value={stats?.active??"—"} tone="blue"/><Stat icon={IndianRupee} label="Revenue (This Month)" value={money(stats?.revenue)} tone="orange"/></div>
   <div className="content-grid"><section className="panel"><div className="panel-head"><div><h3>Attendance Overview</h3><p className="muted">Latest check-ins and gym activity</p></div><button className="text-btn" onClick={()=>setSection("Attendance")}>View all →</button></div><AttendanceTable rows={stats?.recent||[]}/></section><section className="panel quick-panel"><div className="panel-head"><div><h3>Membership Status</h3><p className="muted">Current member activity</p></div></div><div className="membership-ring"><strong>{stats?.members?Math.round((stats.active/stats.members)*100):0}%</strong></div><div className="status-legend"><span><i className="green-dot"/> Active <b>{stats?.active??0}</b></span><span><i className="red-dot"/> Expired / inactive <b>{stats?.due??0}</b></span></div></section></div>
   <section className="empire-promo"><div><p className="eyebrow">TRAIN • TRACK • GROW</p><h2>Build a Stronger<br/><span>Healthier You!</span></h2><p>Join Fitness Empire and take the first step towards a fitter, healthier lifestyle.</p><button className="hero-cta" onClick={()=>setSection("Members")}>Join Now <span>→</span></button></div><img className="promo-logo" src="/logo.png" alt="" aria-hidden="true"/></section>
  </>}
  {section==="Members"&&<section className="panel"><div className="panel-head"><div><h3>Member directory</h3><p className="muted">{members.length} registered members</p></div><button className="primary" onClick={()=>setModal(true)}><Plus size={16}/> Add member</button></div><div className="search"><Search size={17}/><input placeholder="Search name, phone or member ID…" value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="table-wrap"><table><thead><tr><th>Member</th><th>Phone</th><th>Plan</th><th>Fee</th><th>Membership ends</th><th>Status</th><th>Fingerprint</th>{user.role==="admin"&&<th>Actions</th>}</tr></thead><tbody>{filtered.map(m=><tr key={m._id}><td><b>{m.name}</b><small>{m.memberCode}</small></td><td>{m.phone}</td><td>{m.plan}</td><td>{money(m.feeAmount)}</td><td>{date(m.membershipEnd)}</td><td><span className={`pill ${m.status}`}>{m.status}</span></td><td><div className="fingerprint-cell"><span className={`pill ${m.biometricEnrollment?.status === "enrolled" ? "active" : m.biometricEnrollment?.status === "failed" ? "inactive" : "warning"}`}>{m.biometricEnrollment?.status || "not-enrolled"}</span><small>{m.biometricEnrollment?.deviceUserId ? `Scanner ID: ${m.biometricEnrollment.deviceUserId}` : "No scanner ID"}</small><button className="secondary compact" onClick={()=>setEnrollId(m._id)}><Fingerprint size={14}/>{m.biometricEnrollment?.status === "enrolled" ? "Manage" : m.biometricEnrollment?.status === "pending" ? "View status" : "Enroll fingerprint"}</button></div></td>{user.role==="admin"&&<td><div className="fingerprint-cell"><button className="secondary compact" onClick={()=>removeBiometric(m)} disabled={!m.biometricEnrollment?.deviceUserId&&m.biometricEnrollment?.status==="not-enrolled"}>Remove fingerprint</button><button className="secondary compact danger" onClick={()=>deleteMember(m)}>Delete member</button></div></td>}</tr>)}{!filtered.length&&<Empty col={user.role==="admin"?8:7} text="No members found. Add your first member."/>}</tbody></table></div></section>}
  {section==="Attendance"&&<><section className="panel check-panel"><div><h3>Quick check-in</h3><p className="muted">Enter a member ID to record manual attendance.</p></div><form onSubmit={checkIn}><input value={checkCode} onChange={e=>setCheckCode(e.target.value)} placeholder="e.g. FE-123456" required/><button className="primary">Check in</button></form></section><section className="panel"><div className="panel-head"><div><h3>Attendance log</h3><p className="muted">Latest attendance records</p></div></div><AttendanceTable rows={attendance} onCheckOut={checkOut}/></section></>}
  {section==="Payments"&&<><section className="panel"><div className="panel-head"><div><h3>Record a payment</h3><p className="muted">Leave the date empty to extend the membership automatically by the member's plan.</p></div></div><form className="inline-form" onSubmit={addPayment}><select required value={payForm.memberId} onChange={e=>setPayForm({...payForm,memberId:e.target.value})}><option value="">Select member</option>{members.map(m=><option value={m._id} key={m._id}>{m.name} ({m.memberCode})</option>)}</select><input type="number" min="1" placeholder="Amount (₹)" value={payForm.amount} onChange={e=>setPayForm({...payForm,amount:e.target.value})} required/><select value={payForm.method} onChange={e=>setPayForm({...payForm,method:e.target.value})}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank">Bank transfer</option></select><input type="date" value={payForm.periodEnd} onChange={e=>setPayForm({...payForm,periodEnd:e.target.value})} title="Membership expiry date (leave empty to extend by the member's plan)"/><button className="primary">Save payment</button></form></section><section className="panel"><div className="panel-head"><div><h3>Payment history</h3><p className="muted">{payments.length} records</p></div></div><div className="table-wrap"><table><thead><tr><th>Member</th><th>Amount</th><th>Method</th><th>Paid on</th><th>Period ends</th></tr></thead><tbody>{payments.map(p=><tr key={p._id}><td><b>{p.member?.name||"Member"}</b><small>{p.member?.memberCode}</small></td><td>{money(p.amount)}</td><td>{p.method}</td><td>{date(p.paidAt)}</td><td>{date(p.periodEnd)}</td></tr>)}{!payments.length&&<Empty col={5} text="No payments recorded yet."/>}</tbody></table></div></section></>}
  {section==="Plans"&&<section className="panel"><div className="panel-head"><div><h3>Membership Plans</h3><p className="muted">Available membership durations and fees</p></div></div><div className="plan-grid">{[["Monthly","1 month","Flexible monthly membership"],["Quarterly","3 months","Three-month training plan"],["Half-yearly","6 months","Long-term fitness commitment"],["Yearly","12 months","Best for consistent training"]].map(([name,duration,desc])=><article className="plan-card" key={name}><Dumbbell/><h3>{name}</h3><b>{duration}</b><p className="muted">{desc}</p><button className="secondary" onClick={()=>{setForm({...form,plan:name.toLowerCase().replace("-","-")});setModal(true);}}>Register member</button></article>)}</div></section>}
  {section==="Reports"&&<section className="panel"><div className="panel-head"><div><h3>Reports & Analytics</h3><p className="muted">Live summary from your gym records</p></div></div><div className="report-grid"><div className="report-tile"><small>Total registered members</small><strong>{stats?.members??0}</strong></div><div className="report-tile"><small>Active memberships</small><strong>{stats?.active??0}</strong></div><div className="report-tile"><small>Today's check-ins</small><strong>{stats?.today??0}</strong></div><div className="report-tile"><small>Revenue this month</small><strong>{money(stats?.revenue)}</strong></div></div><h3>Recent payment records</h3><div className="table-wrap"><table><thead><tr><th>Member</th><th>Amount</th><th>Method</th><th>Paid on</th></tr></thead><tbody>{payments.slice(0,20).map(p=><tr key={p._id}><td>{p.member?.name||"Member"}</td><td>{money(p.amount)}</td><td>{p.method}</td><td>{date(p.paidAt)}</td></tr>)}{!payments.length&&<Empty col={4} text="No payment records available yet."/>}</tbody></table></div></section>}
  {section==="Settings"&&<section className="panel"><div className="panel-head"><div><h3>Settings</h3><p className="muted">Fitness Empire workspace preferences</p></div></div><div className="setting-row"><div><b>Appearance</b><p className="muted">Switch between dark and light dashboard themes.</p></div><button className="secondary" onClick={()=>setLightMode(v=>!v)}>{lightMode?"Switch to dark mode":"Switch to light mode"}</button></div><div className="setting-row"><div><b>Security & backups</b><p className="muted">Use MongoDB backups, strong secrets and restricted admin access. See the installation guide.</p></div><span className="pill warning">Server configuration</span></div><div className="setting-row"><div><b>Notifications & reminders</b><p className="muted">Reminder delivery needs an email, SMS or WhatsApp provider and a scheduled service.</p></div><span className="pill warning">Provider required</span></div></section>}
  {section==="Biometrics"&&<BiometricPanel members={members} onOpen={setEnrollId}/>}
  {section==="Door Security"&&<DoorSecurityPanel user={user} onNotice={setNotice}/>}
  {section==="Webcam"&&<WebcamCheckIn/>}
  <footer>© {new Date().getFullYear()} Fitness Empire <span>TRAIN • TRACK • GROW</span></footer>
 </main>
 {enrollId&&<EnrollModal memberId={enrollId} user={user} onClose={()=>{setEnrollId(null);refresh();}}/>}
 {modal&&<div className="modal-backdrop" onClick={()=>setModal(false)}><form className="modal" onClick={e=>e.stopPropagation()} onSubmit={addMember}><div className="panel-head"><div><h3>Register new member</h3><p className="muted">Enter member details to create a profile.</p></div><button type="button" className="icon-btn" onClick={()=>setModal(false)}><X/></button></div><div className="form-grid"><label>Full name *<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required/></label><label>Phone number *<input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} required/></label><label>Email<input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label><label>Membership plan<select value={form.plan} onChange={e=>setForm({...form,plan:e.target.value})}><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="half-yearly">Half-yearly</option><option value="yearly">Yearly</option><option value="custom">Custom</option></select></label><label>Fee amount (₹)<input type="number" min="0" value={form.feeAmount} onChange={e=>setForm({...form,feeAmount:e.target.value})}/></label><label>Membership end date<input type="date" value={form.membershipEnd} onChange={e=>setForm({...form,membershipEnd:e.target.value})}/></label></div><div className="modal-actions"><button type="button" className="secondary" onClick={()=>setModal(false)}>Cancel</button><button className="primary">Save member</button></div></form></div>}
 </div>
}
function Stat({icon:Icon,label,value,tone}){return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={20}/></div><p>{label}</p><strong>{value}</strong><small><span className="status-dot"/> Live overview</small></div>}
function Empty({col,text}){return <tr><td colSpan={col} className="empty">{text}</td></tr>}
function AttendanceTable({rows=[],onCheckOut}){return <div className="table-wrap"><table><thead><tr><th>Member</th><th>Entry time</th><th>Method</th><th>Exit time</th><th>Status</th>{onCheckOut&&<th>Action</th>}</tr></thead><tbody>{rows.map(r=><tr key={r._id}><td><b>{r.member?.name||"Member"}</b><small>{r.member?.memberCode}</small></td><td>{new Date(r.checkIn).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"})}</td><td><span className="method"><Fingerprint size={14}/>{r.method}</span></td><td>{r.checkOut?new Date(r.checkOut).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}):"—"}</td><td><span className={`pill ${r.checkOut?"inactive":"active"}`}>{r.checkOut?"Checked out":"Present"}</span></td>{onCheckOut&&<td>{!r.checkOut&&<button className="secondary compact" onClick={()=>onCheckOut(r)}>Check out</button>}</td>}</tr>)}{!rows.length&&<Empty col={onCheckOut?6:5} text="No attendance records yet."/>}</tbody></table></div>}
function BiometricPanel({members=[],onOpen}){
 const [status,setStatus]=useState(null),[error,setError]=useState("");
 useEffect(()=>{api.get("/biometrics/status").then(r=>setStatus(r.data)).catch(e=>setError(e.response?.data?.message||"Could not read device status"));},[members]);
 const configured=Boolean(status?.configured);
 const c=status?.counts||{enrolled:0,pending:0,failed:0,notEnrolled:0};
 const queue=members.filter(m=>["pending","failed"].includes(m.biometricEnrollment?.status));
 return <div className="bio-grid">
  <div className="panel bio-hero"><div className="bio-symbol"><Fingerprint size={34}/></div><p className="eyebrow">SMART DOOR ACCESS</p><h2>Fingerprint enrollment & entry control</h2><p className="muted">Enroll members from the <b>Members</b> page. Fitness Empire validates the membership every time a finger is scanned, so expired or inactive members are denied at the door.</p><div className="bio-status"><span className={`status-dot ${configured?"":"warn"}`}/>{status?.message||error||"Checking integration status…"}</div></div>
  <div className="panel bio-counts"><div className="report-tile"><small>Enrolled</small><strong>{c.enrolled}</strong></div><div className="report-tile"><small>Waiting for scanner</small><strong>{c.pending}</strong></div><div className="report-tile"><small>Failed</small><strong>{c.failed}</strong></div><div className="report-tile"><small>Not enrolled</small><strong>{c.notEnrolled}</strong></div></div>
  <div className="panel note-card info"><CheckCircle2/><div><b>How enrollment works</b><ol className="how-list"><li>Members → <b>Enroll fingerprint</b> → confirm consent → <b>Request enrollment</b>.</li><li>The member places a finger on the scanner (the device agent picks up the request).</li><li>Status changes to <b>Enrolled</b> and door entry is checked against the membership.</li></ol></div></div>
  <section className="panel bio-queue"><div className="panel-head"><div><h3>Pending & failed enrollments</h3><p className="muted">Members who still need a finger scan</p></div></div><div className="table-wrap"><table><thead><tr><th>Member</th><th>Scanner ID</th><th>Status</th><th></th></tr></thead><tbody>{queue.map(m=><tr key={m._id}><td><b>{m.name}</b><small>{m.memberCode}</small></td><td>{m.biometricEnrollment?.deviceUserId||"—"}</td><td><span className={`pill ${m.biometricEnrollment?.status==="failed"?"inactive":"warning"}`}>{m.biometricEnrollment?.status}</span></td><td><button className="secondary compact" onClick={()=>onOpen(m._id)}>Open</button></td></tr>)}{!queue.length&&<Empty col={4} text="No pending enrollments."/>}</tbody></table></div></section>
  <div className="panel device-card"><Fingerprint size={26}/><h3>Fingerprint terminal</h3><span className={`pill ${configured?"active":"warning"}`}>{configured?"Server secret configured":"Setup required"}</span><p className="muted">{status?.deviceId?`Device ID: ${status.deviceId}. `:""}Use a networked access-control terminal with a documented SDK and relay output. Run <code>device-agent/agent.js</code> to link it.</p></div>
  <div className="panel device-card"><Activity size={26}/><h3>Electric door lock</h3><span className="pill warning">Installer configuration required</span><p className="muted">Use a correctly rated access-control power supply, exit button and emergency egress. Have a qualified installer test fail-safe/fail-secure behaviour.</p></div>
 </div>
}


function DoorSecurityPanel({user,onNotice}){
 const [status,setStatus]=useState(null), [logs,setLogs]=useState([]), [busy,setBusy]=useState(false), [error,setError]=useState("");
 async function load(){
  try{
   const [s,l]=await Promise.all([api.get("/door/status"),api.get("/door/audit")]);
   setStatus(s.data);setLogs(l.data);
  }catch(e){setError(e.response?.data?.message||"Could not load door security status.");}
 }
 useEffect(()=>{load();},[]);
 async function emergencyUnlock(){
  const confirmed=window.confirm("EMERGENCY DOOR RELEASE\n\nThis sends a command to release the main entrance lock for up to the configured duration. Use only when necessary. Confirm that people can exit safely.\n\nSend unlock command?");
  if(!confirmed)return;
  setBusy(true);setError("");
  try{
   const {data}=await api.post("/door/emergency-unlock");
   onNotice(data.message||"Door controller confirmed release.");
   await load();
  }catch(e){setError(e.response?.data?.message||"Unlock command failed.");await load();}
  finally{setBusy(false);}
 }
 return <div className="door-security">
  <section className="panel door-hero">
   <div className="door-heading"><div className="door-icon"><ShieldAlert size={25}/></div><div><p className="eyebrow">ADMIN EMERGENCY CONTROL</p><h2>Emergency door release</h2><p className="muted">Send a remote release command to the configured main-door controller.</p></div></div>
   <div className={`door-connection ${status?.configured?"connected":"disconnected"}`}><span className="status-dot"/>{status?.configured?"Controller configuration present":"Controller not configured"}</div>
   <p className="door-info">{status?.message||"Checking controller configuration…"}</p>
   <button className="emergency-unlock" onClick={emergencyUnlock} disabled={busy||!status?.configured||user?.role!=="admin"}>
    <DoorOpen size={21}/>{busy?"Sending command…":"EMERGENCY UNLOCK MAIN DOOR"}
   </button>
   <p className="door-warning"><b>Safety:</b> This is a remote convenience control, not a substitute for a physical emergency exit button, fire-alarm release or manual override. Keep a safe, code-compliant exit available at all times.</p>
   {error&&<p className="error">{error}</p>}
  </section>
  <section className="panel">
   <div className="panel-head"><div><h3>Emergency release history</h3><p className="muted">Security audit history (retained for accountability; deletion is intentionally disabled)</p></div><button className="secondary" onClick={load}>Refresh</button></div>
   <div className="table-wrap"><table><thead><tr><th>Time</th><th>Requested by</th><th>Device</th><th>Result</th><th>Details</th></tr></thead><tbody>
    {logs.map(row=><tr key={row._id}><td>{new Date(row.createdAt).toLocaleString("en-IN")}</td><td>{row.requestedByName||"Admin"}</td><td>{row.deviceId}</td><td><span className={`pill ${row.result==="success"?"active":"inactive"}`}>{row.result}</span></td><td>{row.detail}</td></tr>)}
    {!logs.length&&<tr><td colSpan="5" className="empty">No emergency release attempts recorded.</td></tr>}
   </tbody></table></div>
  </section>
 </div>
}
