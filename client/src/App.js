import { useState, useEffect, useRef, useCallback } from "react";
import { io } from "socket.io-client";

// ── Config ────────────────────────────────────────────
// Set this to your Railway backend URL after deploying
const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || "http://localhost:4000";

let _socket = null;
function getSocket() {
  if (!_socket) _socket = io(BACKEND_URL, { autoConnect: false, transports: ["websocket", "polling"] });
  return _socket;
}

// ── Helpers ───────────────────────────────────────────
function uid() { return Math.random().toString(36).slice(2, 8); }
function fmtTime(ts) { return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }
function avatarColor(name) { return `hsl(${(name.charCodeAt(0) * 23 + name.charCodeAt(name.length - 1) * 7) % 360},55%,38%)`; }

const REACTIONS = ["👍", "❤️", "😂", "😮", "👏", "🔥", "🎉", "💯"];

// ── Global CSS ────────────────────────────────────────
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@300;400;500&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
:root{
  --bg:#080b12;--surface:#0d1219;--panel:#111827;--card:#141e2d;--card2:#172032;
  --border:#1a2640;--border2:#1f2e47;
  --accent:#2563eb;--accent-soft:#2563eb30;
  --cyan:#22d3ee;--cyan-soft:#22d3ee20;
  --green:#22c55e;--green-soft:#22c55e20;
  --red:#ef4444;--red-soft:#ef444420;
  --amber:#f59e0b;--amber-soft:#f59e0b20;
  --purple:#a855f7;--purple-soft:#a855f720;
  --text:#f1f5f9;--sub:#94a3b8;--muted:#475569;
  --mono:'JetBrains Mono',monospace;
  --sans:'Plus Jakarta Sans',sans-serif;
  --r:12px;
}
html,body,#root{height:100%;}
body{background:var(--bg);color:var(--text);font-family:var(--sans);-webkit-font-smoothing:antialiased;}
button{font-family:var(--sans);cursor:pointer;border:none;outline:none;}
button:active{transform:scale(0.96);}
input,textarea{font-family:var(--mono);outline:none;}
::-webkit-scrollbar{width:3px;}::-webkit-scrollbar-track{background:transparent;}::-webkit-scrollbar-thumb{background:var(--border2);border-radius:2px;}
@keyframes fadeUp{from{opacity:0;transform:translateY(10px);}to{opacity:1;transform:translateY(0);}}
@keyframes fadeIn{from{opacity:0;}to{opacity:1;}}
@keyframes pulse{0%,100%{opacity:1;}50%{opacity:.3;}}
@keyframes bounce{0%,100%{transform:translateY(0);}50%{transform:translateY(-6px);}}
@keyframes popIn{0%{transform:scale(0.5);opacity:0;}70%{transform:scale(1.15);}100%{transform:scale(1);opacity:1;}}
@keyframes floatUp{0%{transform:translateY(0);opacity:1;}100%{transform:translateY(-80px);opacity:0;}}
@keyframes ripple{0%{transform:scale(1);opacity:.6;}100%{transform:scale(2.5);opacity:0;}}
@keyframes handWave{0%,100%{transform:rotate(0deg);}25%{transform:rotate(-20deg);}75%{transform:rotate(20deg);}}
.fade-up{animation:fadeUp .3s ease both;}
.pop{animation:popIn .25s ease both;}
`;

// ══════════════════════════════════════════════════════
// UI ATOMS
// ══════════════════════════════════════════════════════
function Btn({ children, onClick, variant = "primary", sm, xs, disabled, full, style = {}, title }) {
  const sz = xs ? { fontSize: 11, padding: "4px 10px" } : sm ? { fontSize: 12, padding: "7px 15px" } : { fontSize: 14, padding: "11px 22px" };
  const v = {
    primary: { background: "var(--accent)", color: "#fff" },
    secondary: { background: "var(--card)", color: "var(--text)", border: "1px solid var(--border2)" },
    danger: { background: "var(--red)", color: "#fff" },
    success: { background: "var(--green)", color: "#fff" },
    ghost: { background: "transparent", color: "var(--sub)", border: "1px solid var(--border)" },
    amber: { background: "var(--amber)", color: "#000" },
    purple: { background: "var(--purple)", color: "#fff" },
    cyan: { background: "var(--cyan)", color: "#000" },
    icon: { background: "var(--card)", color: "var(--sub)", border: "1px solid var(--border)", padding: sm ? "7px 10px" : "10px 13px" },
  };
  return (
    <button title={title} disabled={disabled} onClick={onClick}
      style={{ ...sz, ...v[variant], borderRadius: 9, fontWeight: 600, letterSpacing: 0.2, width: full ? "100%" : undefined, opacity: disabled ? 0.45 : 1, cursor: disabled ? "not-allowed" : "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, transition: "opacity .15s, filter .15s", ...style }}
      onMouseEnter={e => { if (!disabled) e.currentTarget.style.filter = "brightness(1.1)"; }}
      onMouseLeave={e => { e.currentTarget.style.filter = ""; }}
    >{children}</button>
  );
}

function Field({ label, value, onChange, type = "text", placeholder, onEnter, mono = true }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {label && <label style={{ fontSize: 11, color: "var(--muted)", letterSpacing: 1.5, textTransform: "uppercase", fontFamily: "var(--mono)" }}>{label}</label>}
      <input type={type} value={value} placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => e.key === "Enter" && onEnter?.()}
        style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 9, padding: "10px 14px", color: "var(--text)", fontSize: 14, fontFamily: mono ? "var(--mono)" : "var(--sans)", width: "100%", transition: "border-color .15s" }}
        onFocus={e => e.target.style.borderColor = "var(--accent)"}
        onBlur={e => e.target.style.borderColor = "var(--border)"}
      />
    </div>
  );
}

function Badge({ children, color = "var(--accent)" }) {
  return <span style={{ background: color + "22", color, border: `1px solid ${color}44`, borderRadius: 5, padding: "2px 8px", fontSize: 10, fontFamily: "var(--mono)", letterSpacing: 0.8, whiteSpace: "nowrap" }}>{children}</span>;
}

function Avatar({ name, size = 44, style = {} }) {
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", background: avatarColor(name), display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: size * 0.38, color: "#fff", flexShrink: 0, ...style }}>
      {name[0].toUpperCase()}
    </div>
  );
}

// ══════════════════════════════════════════════════════
// FLOATING REACTIONS OVERLAY
// ══════════════════════════════════════════════════════
function ReactionsOverlay({ reactions }) {
  return (
    <div style={{ position: "fixed", bottom: 100, left: 0, right: 0, pointerEvents: "none", zIndex: 999 }}>
      {reactions.map(r => (
        <div key={r.id} style={{ position: "absolute", bottom: 0, left: `${r.x}%`, animation: "floatUp 2.5s ease forwards", display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
          <span style={{ fontSize: 32 }}>{r.emoji}</span>
          <span style={{ fontSize: 10, color: "var(--sub)", fontFamily: "var(--mono)", background: "#0009", borderRadius: 4, padding: "1px 5px" }}>{r.name}</span>
        </div>
      ))}
    </div>
  );
}

// ══════════════════════════════════════════════════════
// HOME
// ══════════════════════════════════════════════════════
function Home({ onAdmin, onJoin, joinId }) {
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 32, textAlign: "center", position: "relative", overflow: "hidden" }}>
      <div style={{ position: "fixed", inset: 0, backgroundImage: "radial-gradient(ellipse at 30% 20%,#1e3a6028 0%,transparent 50%),radial-gradient(ellipse at 70% 80%,#06314a22 0%,transparent 50%)", pointerEvents: "none" }} />
      <div style={{ position: "fixed", inset: 0, backgroundImage: "linear-gradient(var(--border) 1px,transparent 1px),linear-gradient(90deg,var(--border) 1px,transparent 1px)", backgroundSize: "52px 52px", opacity: .12, pointerEvents: "none" }} />
      <div className="fade-up" style={{ position: "relative", maxWidth: 600 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "var(--cyan-soft)", border: "1px solid var(--cyan)44", borderRadius: 20, padding: "6px 16px", marginBottom: 24 }}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--cyan)", animation: "pulse 2s infinite", display: "inline-block" }} />
          <span style={{ fontFamily: "var(--mono)", color: "var(--cyan)", fontSize: 11, letterSpacing: 3, textTransform: "uppercase" }}>Full-Featured Conference</span>
        </div>
        <h1 style={{ fontWeight: 800, fontSize: "clamp(2.8rem,7vw,5rem)", lineHeight: 1.0, letterSpacing: -2.5, marginBottom: 20 }}>
          Meet.<br />
          <span style={{ background: "linear-gradient(135deg,var(--accent),var(--cyan))", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Present.</span><br />
          Connect.
        </h1>
        <p style={{ color: "var(--sub)", fontSize: 16, lineHeight: 1.8, marginBottom: 40, fontWeight: 300 }}>
          Password-protected rooms for 200+ people. Screen share, reactions, hand raise, admin controls — everything Google Meet has.
        </p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <Btn onClick={onAdmin} style={{ fontSize: 15, padding: "13px 34px" }}>🎛️ Host a Meeting</Btn>
          <Btn onClick={onJoin} variant="ghost" style={{ fontSize: 15, padding: "13px 34px" }}>
            {joinId ? "🔗 Join via Link →" : "Join Meeting →"}
          </Btn>
        </div>
        <div style={{ marginTop: 56, display: "flex", gap: 32, justifyContent: "center", flexWrap: "wrap" }}>
          {[["✋", "Hand Raise"], ["🖥️", "Screen Share"], ["😄", "Reactions"], ["🔒", "Password Rooms"], ["🎤", "Mic Control"], ["💬", "Live Chat"]].map(([ic, lb]) => (
            <div key={lb} style={{ textAlign: "center" }}>
              <div style={{ fontSize: 22, marginBottom: 4 }}>{ic}</div>
              <div style={{ fontSize: 11, color: "var(--muted)", fontFamily: "var(--mono)" }}>{lb}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════
// ADMIN DASHBOARD
// ══════════════════════════════════════════════════════
function AdminDashboard({ onBack, onEnterRoom }) {
  const [sessions, setSessions] = useState([]);
  const [form, setForm] = useState({ title: "", password: "", maxPeople: 200 });
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(null);
  const [err, setErr] = useState("");

  const load = async () => {
    try { const r = await fetch(`${BACKEND_URL}/api/sessions`); setSessions(await r.json()); }
    catch { setErr("Cannot reach server. Is Railway deployed?"); }
  };
  useEffect(() => { load(); const t = setInterval(load, 4000); return () => clearInterval(t); }, []);

  const create = async () => {
    if (!form.title.trim() || !form.password.trim()) return;
    try {
      await fetch(`${BACKEND_URL}/api/sessions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      setForm({ title: "", password: "", maxPeople: 200 });
      setCreating(false); load();
    } catch { setErr("Failed to create session."); }
  };

  const del = async (id) => { await fetch(`${BACKEND_URL}/api/sessions/${id}`, { method: "DELETE" }); load(); };

  const copyLink = (id) => {
    navigator.clipboard.writeText(`${window.location.origin}?join=${id}`).catch(() => {});
    setCopied(id); setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div style={{ minHeight: "100vh", padding: "28px 20px" }}>
      <div style={{ maxWidth: 940, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 28, flexWrap: "wrap", gap: 12 }}>
          <div>
            <button onClick={onBack} style={{ background: "none", color: "var(--muted)", fontSize: 12, fontFamily: "var(--mono)", cursor: "pointer", marginBottom: 6 }}>← home</button>
            <h2 style={{ fontWeight: 800, fontSize: 26, letterSpacing: -.5 }}>Admin Dashboard</h2>
            <p style={{ color: "var(--muted)", fontSize: 12, fontFamily: "var(--mono)", marginTop: 2 }}>{sessions.length} active session{sessions.length !== 1 ? "s" : ""}</p>
          </div>
          <Btn onClick={() => setCreating(true)}>+ New Session</Btn>
        </div>

        {err && <div style={{ padding: "10px 16px", background: "var(--red-soft)", border: "1px solid var(--red)44", borderRadius: 9, color: "var(--red)", fontSize: 12, fontFamily: "var(--mono)", marginBottom: 20 }}>{err}</div>}

        {creating && (
          <div className="fade-up" style={{ background: "var(--panel)", border: "1px solid var(--border2)", borderRadius: 16, padding: 28, marginBottom: 22 }}>
            <h3 style={{ fontWeight: 700, marginBottom: 20, fontSize: 15 }}>Create New Session</h3>
            <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }}>
              <Field label="Session Title" value={form.title} onChange={v => setForm(f => ({ ...f, title: v }))} mono={false} placeholder="e.g. Team All-Hands" />
              <Field label="Password" type="password" value={form.password} onChange={v => setForm(f => ({ ...f, password: v }))} placeholder="Set room password" />
              <Field label="Max Participants" type="number" value={form.maxPeople} onChange={v => setForm(f => ({ ...f, maxPeople: parseInt(v) || 200 }))} />
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
              <Btn onClick={create} disabled={!form.title.trim() || !form.password.trim()}>Create Session</Btn>
              <Btn onClick={() => setCreating(false)} variant="ghost">Cancel</Btn>
            </div>
          </div>
        )}

        {sessions.length === 0 && !creating ? (
          <div style={{ textAlign: "center", padding: 80, color: "var(--muted)", fontFamily: "var(--mono)", fontSize: 13 }}>No sessions. Create one above ↑</div>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {sessions.map(s => (
              <div key={s.id} className="fade-up" style={{ background: "var(--panel)", border: "1px solid var(--border2)", borderRadius: 14, padding: "18px 22px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, flexWrap: "wrap" }}>
                    <span style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--green)", animation: "pulse 2s infinite", display: "inline-block" }} />
                    <span style={{ fontWeight: 700, fontSize: 16 }}>{s.title}</span>
                    <Badge color="var(--cyan)">LIVE</Badge>
                  </div>
                  <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                    <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--muted)" }}>👥 {s.participantCount}/{s.maxPeople}</span>
                    <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--muted)" }}>🆔 {s.id}</span>
                    <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--muted)" }}>🕐 {fmtTime(s.createdAt)}</span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Btn sm variant="secondary" onClick={() => copyLink(s.id)}>{copied === s.id ? "✓ Copied!" : "📋 Copy Link"}</Btn>
                  <Btn sm onClick={() => onEnterRoom({ ...s, isAdmin: true })}>Enter as Admin</Btn>
                  <Btn sm variant="danger" onClick={() => del(s.id)}>Delete</Btn>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════
// JOIN PAGE
// ══════════════════════════════════════════════════════
function JoinPage({ onBack, defaultId, onEnterRoom }) {
  const [sid, setSid] = useState(defaultId || "");
  const [name, setName] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const join = () => {
    setErr(""); setLoading(true);
    const s = getSocket(); s.connect();
    s.emit("join", { sessionId: sid.trim(), name: name.trim(), password: pass });
    s.once("join_success", data => { setLoading(false); onEnterRoom({ ...data, myPid: data.pid, myName: name.trim(), isAdmin: false }); });
    s.once("join_error", msg => { setErr(msg); setLoading(false); });
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div className="fade-up" style={{ background: "var(--panel)", border: "1px solid var(--border2)", borderRadius: 20, padding: 40, width: "100%", maxWidth: 420 }}>
        <button onClick={onBack} style={{ background: "none", color: "var(--muted)", fontSize: 12, fontFamily: "var(--mono)", cursor: "pointer", marginBottom: 22 }}>← back</button>
        <h2 style={{ fontWeight: 800, fontSize: 24, letterSpacing: -.5, marginBottom: 4 }}>Join Meeting</h2>
        <p style={{ color: "var(--muted)", fontSize: 12, fontFamily: "var(--mono)", marginBottom: 28 }}>Enter your details to join</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Field label="Session ID" value={sid} onChange={setSid} placeholder="From invite link" />
          <Field label="Your Name" value={name} onChange={setName} placeholder="Display name" mono={false} />
          <Field label="Password" type="password" value={pass} onChange={setPass} placeholder="Room password" onEnter={join} />
        </div>
        {err && <div style={{ marginTop: 14, padding: "10px 14px", background: "var(--red-soft)", border: "1px solid var(--red)44", borderRadius: 8, color: "var(--red)", fontSize: 12, fontFamily: "var(--mono)" }}>{err}</div>}
        <Btn full onClick={join} disabled={loading || !name.trim() || !pass || !sid.trim()} style={{ marginTop: 22, padding: 13 }}>
          {loading ? "Joining…" : "Join Now →"}
        </Btn>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════
// CONFERENCE ROOM
// ══════════════════════════════════════════════════════
function Room({ sessionId, title, myPid, myName, isAdmin, onLeave }) {
  const [participants, setParticipants] = useState([]);
  const [chat, setChat] = useState([]);
  const [handQueue, setHandQueue] = useState([]);
  const [myMic, setMyMic] = useState(true);
  const [myHandRaised, setMyHandRaised] = useState(false);
  const [msg, setMsg] = useState("");
  const [tab, setSideTab] = useState("people"); // people | chat | hands
  const [showReactions, setShowReactions] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState([]);
  const [kicked, setKicked] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [screenStream, setScreenStream] = useState(null);
  const [remoteScreens, setRemoteScreens] = useState({}); // pid -> MediaStream
  const [notification, setNotification] = useState(null);
  const [unreadChat, setUnreadChat] = useState(0);
  const [copied, setCopied] = useState(false);

  const chatEndRef = useRef(null);
  const screenVideoRef = useRef(null);
  const peerConnections = useRef({});
  const s = getSocket();

  // ── Notification helper ──
  const notify = useCallback((text, color = "var(--accent)") => {
    setNotification({ text, color, id: uid() });
    setTimeout(() => setNotification(null), 3000);
  }, []);

  // ── Socket setup ──
  useEffect(() => {
    s.connect();
    if (isAdmin) s.emit("admin_join", { sessionId });

    s.on("session_state", state => {
      if (!state) return;
      setParticipants(state.participants || []);
      setChat(state.chat || []);
      setHandQueue(state.handQueue || []);
    });
    s.on("mic_update", ({ pid, micOn }) => setParticipants(prev => prev.map(p => p.id === pid ? { ...p, micOn } : p)));
    s.on("chat_message", m => {
      setChat(prev => [...prev, m]);
      if (tab !== "chat") setUnreadChat(n => n + 1);
    });
    s.on("your_mic", ({ micOn }) => { setMyMic(micOn); if (!micOn) notify("🔇 You were muted by the host", "var(--amber)"); });
    s.on("hand_update", ({ pid: hpid, handRaised, handQueue: hq }) => {
      setHandQueue(hq);
      setParticipants(prev => prev.map(p => p.id === hpid ? { ...p, handRaised } : p));
      if (hpid === myPid) setMyHandRaised(handRaised);
    });
    s.on("hand_lowered_by_admin", () => { setMyHandRaised(false); notify("✋ Hand lowered by host", "var(--amber)"); });
    s.on("reaction", ({ name, emoji }) => {
      const id = uid();
      setFloatingReactions(prev => [...prev, { id, emoji, name, x: 10 + Math.random() * 80 }]);
      setTimeout(() => setFloatingReactions(prev => prev.filter(r => r.id !== id)), 2600);
    });
    s.on("screen_share_started", ({ pid: spid, name }) => { if (spid !== myPid) notify(`🖥️ ${name} started screen share`, "var(--cyan)"); });
    s.on("screen_share_stopped", ({ pid: spid }) => {
      setRemoteScreens(prev => { const n = { ...prev }; delete n[spid]; return n; });
      if (spid !== myPid) notify("🖥️ Screen share ended");
    });
    s.on("kicked", () => setKicked(true));
    s.on("session_closed", () => onLeave());

    // WebRTC for screen share receive
    s.on("webrtc_offer", async ({ fromPid, offer }) => {
      const pc = createPeerConnection(fromPid);
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      s.emit("webrtc_answer", { targetPid: fromPid, answer });
    });
    s.on("webrtc_answer", async ({ fromPid, answer }) => {
      const pc = peerConnections.current[fromPid];
      if (pc) await pc.setRemoteDescription(new RTCSessionDescription(answer));
    });
    s.on("webrtc_ice", async ({ fromPid, candidate }) => {
      const pc = peerConnections.current[fromPid];
      if (pc && candidate) await pc.addIceCandidate(new RTCIceCandidate(candidate));
    });

    return () => {
      s.off("session_state"); s.off("mic_update"); s.off("chat_message");
      s.off("your_mic"); s.off("hand_update"); s.off("hand_lowered_by_admin");
      s.off("reaction"); s.off("screen_share_started"); s.off("screen_share_stopped");
      s.off("kicked"); s.off("session_closed");
      s.off("webrtc_offer"); s.off("webrtc_answer"); s.off("webrtc_ice");
    };
  }, []);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chat]);
  useEffect(() => { if (tab === "chat") setUnreadChat(0); }, [tab]);

  // ── WebRTC helpers ──
  function createPeerConnection(remotePid) {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
    peerConnections.current[remotePid] = pc;
    pc.onicecandidate = e => { if (e.candidate) s.emit("webrtc_ice", { targetPid: remotePid, candidate: e.candidate }); };
    pc.ontrack = e => {
      setRemoteScreens(prev => ({ ...prev, [remotePid]: e.streams[0] }));
    };
    return pc;
  }

  async function sendScreenToAll(stream) {
    const onlineParticipants = participants.filter(p => !isAdmin || p.id !== myPid);
    for (const p of onlineParticipants) {
      const pc = createPeerConnection(p.id);
      stream.getTracks().forEach(track => pc.addTrack(track, stream));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      s.emit("webrtc_offer", { targetPid: p.id, offer });
    }
  }

  // ── Screen share ──
  const startScreenShare = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      setScreenStream(stream);
      setIsScreenSharing(true);
      s.emit("screen_share_start");
      await sendScreenToAll(stream);
      if (screenVideoRef.current) screenVideoRef.current.srcObject = stream;
      stream.getVideoTracks()[0].onended = stopScreenShare;
    } catch (e) { notify("Screen share cancelled or not allowed", "var(--amber)"); }
  };

  const stopScreenShare = () => {
    screenStream?.getTracks().forEach(t => t.stop());
    setScreenStream(null);
    setIsScreenSharing(false);
    s.emit("screen_share_stop");
    Object.values(peerConnections.current).forEach(pc => pc.close());
    peerConnections.current = {};
  };

  // ── Actions ──
  const sendMsg = () => { if (!msg.trim()) return; s.emit("chat_message", { text: msg.trim() }); setMsg(""); };
  const raiseHand = () => { s.emit("raise_hand"); };
  const sendReaction = (emoji) => { s.emit("send_reaction", { emoji }); setShowReactions(false); };
  const muteAll = () => s.emit("mute_all");
  const unmuteAll = () => s.emit("unmute_all");
  const toggleMic = pid => s.emit("toggle_mic", { targetPid: pid });
  const kickP = pid => s.emit("kick", { targetPid: pid });
  const lowerHand = pid => s.emit("lower_hand", { targetPid: pid });
  const toggleMyMic = () => { const n = !myMic; setMyMic(n); s.emit("my_mic", { micOn: n }); };
  const copyLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}?join=${sessionId}`).catch(() => {});
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };
  const leave = () => { stopScreenShare(); s.disconnect(); onLeave(); };

  if (kicked) return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 16 }}>
      <div style={{ fontSize: 56 }}>🚫</div>
      <h2 style={{ fontWeight: 700, fontSize: 22 }}>You were removed</h2>
      <p style={{ color: "var(--muted)", fontFamily: "var(--mono)", fontSize: 13 }}>The host removed you from this session.</p>
      <Btn onClick={onLeave}>← Back to Home</Btn>
    </div>
  );

  const online = participants.filter(p => p.online !== false);
  const sharingPid = online.find(p => p.isScreenSharing)?.id;
  const sharingName = online.find(p => p.isScreenSharing)?.name;
  const remoteScreenEntries = Object.entries(remoteScreens);
  const hasScreen = isScreenSharing || remoteScreenEntries.length > 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", overflow: "hidden" }}>
      <style>{CSS}</style>

      {/* Floating reactions */}
      <ReactionsOverlay reactions={floatingReactions} />

      {/* Notification toast */}
      {notification && (
        <div className="pop" style={{ position: "fixed", top: 20, left: "50%", transform: "translateX(-50%)", background: notification.color + "22", border: `1px solid ${notification.color}55`, color: notification.color, borderRadius: 10, padding: "10px 20px", fontFamily: "var(--mono)", fontSize: 13, zIndex: 1000, whiteSpace: "nowrap" }}>
          {notification.text}
        </div>
      )}

      {/* ── Top bar ── */}
      <div style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)", padding: "10px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexShrink: 0, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--green)", animation: "pulse 2s infinite", display: "inline-block" }} />
            <span style={{ fontWeight: 700, fontSize: 15 }}>{title}</span>
          </div>
          {isAdmin && <Badge color="var(--amber)">ADMIN</Badge>}
          <Badge color="var(--green)">{online.length} live</Badge>
          {handQueue.length > 0 && <Badge color="var(--purple)">✋ {handQueue.length} hand{handQueue.length > 1 ? "s" : ""}</Badge>}
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Btn sm variant="secondary" onClick={copyLink}>{copied ? "✓" : "🔗"} {copied ? "Copied!" : "Share"}</Btn>
          {isAdmin && <><Btn sm variant="secondary" onClick={muteAll}>🔇 Mute All</Btn><Btn sm variant="success" onClick={unmuteAll}>🔊 Unmute All</Btn></>}
          <Btn sm variant="danger" onClick={leave}>Leave</Btn>
        </div>
      </div>

      {/* ── Body ── */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>

        {/* ── Main area ── */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", background: "var(--bg)" }}>

          {/* Screen share area */}
          {hasScreen && (
            <div style={{ flex: "0 0 55%", background: "#000", position: "relative", display: "flex", alignItems: "center", justifyContent: "center", borderBottom: "1px solid var(--border)" }}>
              {isScreenSharing && screenStream && (
                <video ref={screenVideoRef} autoPlay muted style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
              )}
              {remoteScreenEntries.map(([pid, stream]) => (
                <RemoteScreen key={pid} stream={stream} name={sharingName} />
              ))}
              <div style={{ position: "absolute", top: 10, left: 10, background: "#000a", borderRadius: 6, padding: "4px 10px", fontSize: 11, fontFamily: "var(--mono)", color: "var(--cyan)" }}>
                🖥️ {isScreenSharing ? "You are sharing" : `${sharingName} is sharing`}
              </div>
            </div>
          )}

          {/* Participant grid */}
          <div style={{ flex: 1, overflow: "auto", padding: 16 }}>
            <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill,minmax(${hasScreen ? 100 : 140}px,1fr))`, gap: 10 }}>
              {online.map((p, i) => (
                <ParticipantTile key={p.id} p={p} isSelf={p.id === myPid} isAdmin={isAdmin}
                  onMic={() => toggleMic(p.id)} onKick={() => kickP(p.id)} onLowerHand={() => lowerHand(p.id)} />
              ))}
              {isAdmin && (
                <div style={{ border: "2px dashed var(--border2)", borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", minHeight: 110, color: "var(--muted)", fontSize: 10, fontFamily: "var(--mono)", textAlign: "center", padding: 10 }}>
                  HOST<br />monitoring
                </div>
              )}
            </div>
          </div>

          {/* ── Control Bar ── */}
          <div style={{ background: "var(--surface)", borderTop: "1px solid var(--border)", padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, flexShrink: 0, flexWrap: "wrap" }}>
            {/* Mic */}
            <ControlBtn icon={myMic ? "🎤" : "🔇"} label={myMic ? "Mute" : "Unmute"}
              active={!myMic} activeColor="var(--red)" onClick={toggleMyMic} />

            {/* Screen share */}
            <ControlBtn icon="🖥️" label={isScreenSharing ? "Stop Share" : "Share Screen"}
              active={isScreenSharing} activeColor="var(--cyan)"
              onClick={isScreenSharing ? stopScreenShare : startScreenShare} />

            {/* Hand raise */}
            {!isAdmin && (
              <ControlBtn icon="✋" label={myHandRaised ? "Lower Hand" : "Raise Hand"}
                active={myHandRaised} activeColor="var(--purple)"
                onClick={raiseHand}
                style={{ animation: myHandRaised ? "handWave 1s ease infinite" : undefined }} />
            )}

            {/* Reactions */}
            <div style={{ position: "relative" }}>
              <ControlBtn icon="😄" label="React" onClick={() => setShowReactions(v => !v)} active={showReactions} activeColor="var(--amber)" />
              {showReactions && (
                <div className="pop" style={{ position: "absolute", bottom: "110%", left: "50%", transform: "translateX(-50%)", background: "var(--panel)", border: "1px solid var(--border2)", borderRadius: 14, padding: 12, display: "flex", gap: 6, flexWrap: "wrap", width: 200, zIndex: 100 }}>
                  {REACTIONS.map(e => (
                    <button key={e} onClick={() => sendReaction(e)}
                      style={{ fontSize: 24, background: "none", border: "none", cursor: "pointer", borderRadius: 8, padding: "4px 6px", transition: "transform .1s" }}
                      onMouseEnter={ev => ev.currentTarget.style.transform = "scale(1.3)"}
                      onMouseLeave={ev => ev.currentTarget.style.transform = ""}
                    >{e}</button>
                  ))}
                </div>
              )}
            </div>

            {/* Chat toggle */}
            <ControlBtn icon="💬" label={`Chat${unreadChat > 0 ? ` (${unreadChat})` : ""}`}
              active={tab === "chat"} activeColor="var(--accent)"
              onClick={() => setSideTab(t => t === "chat" ? "people" : "chat")} />

            {/* Participants toggle */}
            <ControlBtn icon="👥" label={`People (${online.length})`}
              active={tab === "people"} activeColor="var(--accent)"
              onClick={() => setSideTab(t => t === "people" ? "chat" : "people")} />

            {/* Hands */}
            {handQueue.length > 0 && (
              <ControlBtn icon="✋" label={`Hands (${handQueue.length})`}
                active={tab === "hands"} activeColor="var(--purple)"
                onClick={() => setSideTab(t => t === "hands" ? "people" : "hands")} />
            )}
          </div>
        </div>

        {/* ── Sidebar ── */}
        <div style={{ width: 290, background: "var(--surface)", borderLeft: "1px solid var(--border)", display: "flex", flexDirection: "column", flexShrink: 0 }}>
          {/* Sidebar tabs */}
          <div style={{ display: "flex", borderBottom: "1px solid var(--border)", flexShrink: 0 }}>
            {[["people", `👥 ${online.length}`], ["chat", `💬${unreadChat > 0 ? ` ${unreadChat}` : ""}`], ["hands", `✋ ${handQueue.length}`]].map(([t, label]) => (
              <button key={t} onClick={() => setSideTab(t)} style={{ flex: 1, padding: "11px 4px", background: tab === t ? "var(--panel)" : "transparent", color: tab === t ? "var(--text)" : "var(--muted)", fontSize: 12, fontWeight: 600, borderBottom: tab === t ? "2px solid var(--accent)" : "2px solid transparent", cursor: "pointer", letterSpacing: .3 }}>
                {label}
              </button>
            ))}
          </div>

          {tab === "people" && (
            <div style={{ flex: 1, overflow: "auto", padding: 10 }}>
              {online.map(p => (
                <div key={p.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 10px", borderRadius: 9, marginBottom: 2, background: p.id === myPid ? "var(--accent-soft)" : "transparent" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                    <Avatar name={p.name} size={28} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}{p.id === myPid ? " (you)" : ""}</div>
                      <div style={{ display: "flex", gap: 4, fontSize: 10, color: "var(--muted)" }}>
                        {p.micOn ? "🎤" : "🔇"}
                        {p.handRaised && <span style={{ animation: "handWave .8s ease infinite" }}>✋</span>}
                        {p.isScreenSharing && "🖥️"}
                      </div>
                    </div>
                  </div>
                  {isAdmin && p.id !== myPid && (
                    <div style={{ display: "flex", gap: 3, flexShrink: 0 }}>
                      <button onClick={() => toggleMic(p.id)} title={p.micOn ? "Mute" : "Unmute"}
                        style={{ background: "var(--panel)", border: "none", borderRadius: 5, padding: "3px 6px", color: p.micOn ? "var(--green)" : "var(--red)", cursor: "pointer", fontSize: 11 }}>{p.micOn ? "🎤" : "🔇"}</button>
                      {p.handRaised && <button onClick={() => lowerHand(p.id)} title="Lower hand"
                        style={{ background: "var(--panel)", border: "none", borderRadius: 5, padding: "3px 6px", color: "var(--purple)", cursor: "pointer", fontSize: 11 }}>✋</button>}
                      <button onClick={() => kickP(p.id)} title="Remove"
                        style={{ background: "var(--panel)", border: "none", borderRadius: 5, padding: "3px 6px", color: "var(--muted)", cursor: "pointer", fontSize: 11 }}>✕</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === "chat" && (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
              <div style={{ flex: 1, overflow: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
                {chat.length === 0 && <div style={{ color: "var(--muted)", fontSize: 11, fontFamily: "var(--mono)", textAlign: "center", marginTop: 20 }}>No messages yet</div>}
                {chat.map(m => (
                  <div key={m.id} className="fade-up">
                    <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 3 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: "var(--cyan)" }}>{m.sender}</span>
                      <span style={{ fontSize: 9, color: "var(--muted)", fontFamily: "var(--mono)" }}>{fmtTime(m.ts)}</span>
                    </div>
                    <div style={{ background: "var(--panel)", borderRadius: 9, padding: "8px 12px", fontSize: 13, lineHeight: 1.5, wordBreak: "break-word" }}>{m.text}</div>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
              <div style={{ padding: "10px 12px", borderTop: "1px solid var(--border)", display: "flex", gap: 8 }}>
                <input value={msg} onChange={e => setMsg(e.target.value)} onKeyDown={e => e.key === "Enter" && sendMsg()} placeholder="Message…"
                  style={{ flex: 1, background: "var(--panel)", border: "1px solid var(--border)", borderRadius: 8, padding: "8px 12px", color: "var(--text)", fontSize: 13, fontFamily: "var(--mono)" }} />
                <button onClick={sendMsg} style={{ background: "var(--accent)", border: "none", borderRadius: 8, padding: "8px 13px", color: "#fff", cursor: "pointer", fontSize: 14, flexShrink: 0 }}>↑</button>
              </div>
            </div>
          )}

          {tab === "hands" && (
            <div style={{ flex: 1, overflow: "auto", padding: 12 }}>
              {handQueue.length === 0 ? (
                <div style={{ color: "var(--muted)", fontSize: 11, fontFamily: "var(--mono)", textAlign: "center", marginTop: 20 }}>No raised hands</div>
              ) : (
                <>
                  <p style={{ fontSize: 11, color: "var(--muted)", fontFamily: "var(--mono)", marginBottom: 12 }}>In order of raising:</p>
                  {handQueue.map((hpid, i) => {
                    const p = online.find(p => p.id === hpid);
                    if (!p) return null;
                    return (
                      <div key={hpid} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "9px 12px", borderRadius: 9, marginBottom: 6, background: "var(--panel)", border: "1px solid var(--border)" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--muted)", width: 18 }}>#{i + 1}</span>
                          <Avatar name={p.name} size={28} />
                          <span style={{ fontSize: 13, fontWeight: 600 }}>{p.name}</span>
                        </div>
                        {isAdmin && (
                          <button onClick={() => lowerHand(hpid)}
                            style={{ background: "var(--purple-soft)", border: "1px solid var(--purple)44", borderRadius: 6, padding: "3px 8px", color: "var(--purple)", cursor: "pointer", fontSize: 11 }}>Lower</button>
                        )}
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Remote Screen Video ──
function RemoteScreen({ stream, name }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current && stream) ref.current.srcObject = stream; }, [stream]);
  return <video ref={ref} autoPlay style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />;
}

// ── Participant Tile ──
function ParticipantTile({ p, isSelf, isAdmin, onMic, onKick, onLowerHand }) {
  return (
    <div className="fade-up" style={{ background: "var(--card)", border: `1px solid ${isSelf ? "var(--accent)" : p.handRaised ? "var(--purple)" : "var(--border)"}`, borderRadius: 14, padding: "14px 10px", display: "flex", flexDirection: "column", alignItems: "center", gap: 7, position: "relative", transition: "border-color .2s", minHeight: 110 }}>
      {isAdmin && (
        <div style={{ position: "absolute", top: 5, right: 5, display: "flex", gap: 2 }}>
          <button onClick={onMic} title="Toggle mic" style={{ background: "#0009", border: "none", borderRadius: 4, padding: "2px 5px", color: p.micOn ? "var(--green)" : "var(--red)", cursor: "pointer", fontSize: 9 }}>{p.micOn ? "🎤" : "🔇"}</button>
          {p.handRaised && <button onClick={onLowerHand} style={{ background: "#0009", border: "none", borderRadius: 4, padding: "2px 5px", color: "var(--purple)", cursor: "pointer", fontSize: 9 }}>✋</button>}
          <button onClick={onKick} style={{ background: "#0009", border: "none", borderRadius: 4, padding: "2px 5px", color: "var(--muted)", cursor: "pointer", fontSize: 9 }}>✕</button>
        </div>
      )}
      <Avatar name={p.name} size={46} />
      <div style={{ fontSize: 11, fontWeight: 600, textAlign: "center", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "100%" }}>
        {p.name}{isSelf ? " ✦" : ""}
      </div>
      <div style={{ display: "flex", gap: 4, fontSize: 13 }}>
        <span>{p.micOn ? "🎤" : "🔇"}</span>
        {p.handRaised && <span style={{ animation: "handWave .8s ease infinite", display: "inline-block" }}>✋</span>}
        {p.isScreenSharing && <span>🖥️</span>}
      </div>
    </div>
  );
}

// ── Control Bar Button ──
function ControlBtn({ icon, label, onClick, active, activeColor = "var(--accent)", style = {} }) {
  return (
    <button onClick={onClick} title={label} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, background: active ? activeColor + "22" : "var(--panel)", border: `1px solid ${active ? activeColor + "66" : "var(--border)"}`, borderRadius: 12, padding: "10px 14px", cursor: "pointer", transition: "all .15s", color: active ? activeColor : "var(--sub)", minWidth: 56, ...style }}>
      <span style={{ fontSize: 20 }}>{icon}</span>
      <span style={{ fontSize: 9, fontFamily: "var(--mono)", letterSpacing: .3, whiteSpace: "nowrap" }}>{label}</span>
    </button>
  );
}

// ══════════════════════════════════════════════════════
// ROOT
// ══════════════════════════════════════════════════════
const VIEWS = { HOME: "home", ADMIN: "admin", JOIN: "join", ROOM: "room" };

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const joinId = params.get("join");
  const [view, setView] = useState(joinId ? VIEWS.JOIN : VIEWS.HOME);
  const [roomData, setRoomData] = useState(null);

  const enterRoom = data => { setRoomData(data); setView(VIEWS.ROOM); };
  const leaveRoom = () => { setRoomData(null); setView(VIEWS.HOME); };

  return (
    <>
      <style>{CSS}</style>
      {view === VIEWS.HOME && <Home onAdmin={() => setView(VIEWS.ADMIN)} onJoin={() => setView(VIEWS.JOIN)} joinId={joinId} />}
      {view === VIEWS.ADMIN && <AdminDashboard onBack={() => setView(VIEWS.HOME)} onEnterRoom={enterRoom} />}
      {view === VIEWS.JOIN && <JoinPage onBack={() => setView(VIEWS.HOME)} defaultId={joinId || ""} onEnterRoom={enterRoom} />}
      {view === VIEWS.ROOM && roomData && (
        <Room sessionId={roomData.sessionId || roomData.id} title={roomData.title}
          myPid={roomData.myPid} myName={roomData.myName}
          isAdmin={roomData.isAdmin} onLeave={leaveRoom} />
      )}
    </>
  );
}
