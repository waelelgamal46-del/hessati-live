// البث المباشر: المدرس بيبث من متصفحه لكل طالب مباشرة (WebRTC)، وقاعدة البيانات للتوصيل والشات والحضور بس
import { db } from "./db.js";
import { TURN_SERVERS } from "./config.js";

export const ICE = { iceServers: [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }, ...(TURN_SERVERS || [])] };
const nid = () => Math.random().toString(36).slice(2, 10);
function iceDone(pc, ms = 2500) {
  return new Promise((res) => {
    if (pc.iceGatheringState === "complete") return res();
    const t = setTimeout(res, ms);
    pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") { clearTimeout(t); res(); } });
  });
}
const peersCol = (room) => `rooms/${room}/peers`;
const chatCol = (room) => `rooms/${room}/chat`;

// ===================================================== المدرس
export class Broadcaster {
  constructor(room, stream, { onViewers, isBlocked, quality, max = 20 } = {}) {
    Object.assign(this, { room, stream, max, full: new Set(), pcs: new Map(), onViewers: onViewers || (() => {}), isBlocked: isBlocked || (() => false), quality: quality || "hd" });
  }
  async start(session) {
    this.session = session;
    this.unsub = await db.watch(peersCol(this.room), { session }, (rows) => { this.rows = rows; rows.forEach((r) => this._handle(r)); this._report(); });
  }
  _enc(s) {
    const q = { hd: [1_500_000, 30], sd: [800_000, 24], low: [400_000, 15] }[this.quality] || [1_500_000, 30];
    const p = s.getParameters(); p.encodings = [{ ...(p.encodings?.[0] || {}), maxBitrate: q[0], maxFramerate: q[1] }]; p.degradationPreference = "maintain-resolution";
    return s.setParameters(p).catch(() => {});
  }
  setQuality(q) { this.quality = q; this.pcs.forEach((e) => e.pc.getSenders().forEach((s) => s.track?.kind === "video" && this._enc(s))); }
  async _handle(r) {
    const cur = this.pcs.get(r.id);
    if (this.isBlocked(r.id)) { if (cur) { cur.pc.close(); this.pcs.delete(r.id); } return; }
    if (!r.offer || r.left) { if (cur && r.left) { cur.pc.close(); this.pcs.delete(r.id); } return; }
    if (cur && cur.nonce === r.nonce) return;
    if (!cur && this.pcs.size >= this.max) { // الحصة مكتملة
      if (!this.full.has(r.nonce)) { this.full.add(r.nonce); db.merge(peersCol(this.room), r.id, { full: true, answerNonce: r.nonce }).catch(() => {}); }
      return;
    }
    if (cur) cur.pc.close();
    const pc = new RTCPeerConnection(ICE); const entry = { pc, nonce: r.nonce, name: r.name, phone: r.phone }; this.pcs.set(r.id, entry);
    this.stream.getTracks().forEach((t) => pc.addTrack(t, this.stream));
    pc.onconnectionstatechange = () => { if (["failed", "closed"].includes(pc.connectionState) && this.pcs.get(r.id) === entry) this.pcs.delete(r.id); this._report(); };
    try {
      await pc.setRemoteDescription({ type: "offer", sdp: r.offer });
      pc.getSenders().forEach((s) => s.track?.kind === "video" && this._enc(s));
      await pc.setLocalDescription(await pc.createAnswer()); await iceDone(pc);
      await db.merge(peersCol(this.room), r.id, { answer: pc.localDescription.sdp, answerNonce: r.nonce });
    } catch (e) { console.warn("peer", e); }
  }
  // لما المدرس يغيّر مصدر الصوت أو الفيديو أثناء البث
  replaceTracks(stream) { this.stream = stream; this.pcs.forEach((e) => e.pc.getSenders().forEach((s) => { const t = stream.getTracks().find((x) => x.kind === s.track?.kind); if (t) s.replaceTrack(t); })); }
  _report() {
    const list = [...this.pcs.entries()].map(([uid, e]) => { const r = this.rows?.find((x) => x.id === uid); return { uid, name: e.name, phone: e.phone, state: e.pc.connectionState, hand: r?.hand, since: r?.at }; });
    this.onViewers(list);
  }
  kick(uid) { const e = this.pcs.get(uid); if (e) { e.pc.close(); this.pcs.delete(uid); } this._report(); }
  count() { return [...this.pcs.values()].filter((e) => e.pc.connectionState === "connected").length; }
  stop() { this.unsub?.(); this.pcs.forEach((e) => e.pc.close()); this.pcs.clear(); }
}

// ===================================================== الطالب
export class Viewer {
  constructor(room, user, info, { onStream, onState, onFull } = {}) { Object.assign(this, { room, uid: user.id, info, onStream, onFull, onState: onState || (() => {}) }); }
  async connect(session) {
    this.close(true); this.session = session; this.nonce = nid(); this.onState("connecting");
    const pc = (this.pc = new RTCPeerConnection(ICE));
    pc.addTransceiver("video", { direction: "recvonly" }); pc.addTransceiver("audio", { direction: "recvonly" });
    pc.ontrack = (e) => this.onStream(e.streams[0] || new MediaStream([e.track]));
    pc.onconnectionstatechange = () => { this.onState(pc.connectionState); if (pc.connectionState === "failed" && this.pc === pc) setTimeout(() => this.session && this.connect(this.session), 3000); };
    await pc.setLocalDescription(await pc.createOffer()); await iceDone(pc);
    const nonce = this.nonce;
    await db.set(peersCol(this.room), { full: false, uid: this.uid, name: this.info.name, phone: this.info.phone || "", session, nonce, offer: pc.localDescription.sdp, answer: "", answerNonce: "", hand: false, left: false, at: new Date().toISOString() }, this.uid);
    this.unsub = await db.watchDoc(peersCol(this.room), this.uid, async (d) => {
      if (!d || this.pc !== pc || d.answerNonce !== nonce || pc.currentRemoteDescription) return;
      if (d.full) { this.onFull?.(); this.close(true); return; }
      try { await pc.setRemoteDescription({ type: "answer", sdp: d.answer }); } catch (e) { console.warn(e); }
    });
  }
  hand(v) { return db.merge(peersCol(this.room), this.uid, { hand: v }); }
  close(silent) { this.unsub?.(); this.unsub = null; this.pc?.close(); this.pc = null; if (!silent) db.merge(peersCol(this.room), this.uid, { left: true }).catch(() => {}); }
}

// ===================================================== الشات
export const watchChat = (room, session, cb) => db.watch(chatCol(room), { session }, (rows) => cb(rows.sort((a, b) => a.at.localeCompare(b.at)).slice(-200)));
export const sendChat = (room, session, user, name, text, role = "student") =>
  db.set(chatCol(room), { session, uid: user.id, name, text: text.slice(0, 500), role, at: new Date().toISOString() });

// ===================================================== الحضور
export class Attendance {
  constructor(room, session, ownerId, user, info) { Object.assign(this, { id: `${session}_${user.id}`, room, session, ownerId, user, info }); }
  async start() {
    const now = new Date().toISOString();
    const old = await db.get("attendance", this.id).catch(() => null);
    await db.merge("attendance", this.id, { uid: this.user.id, sessionId: this.session, roomId: this.room, ownerId: this.ownerId, name: this.info.name, phone: this.info.phone || "", joinedAt: old?.joinedAt || now, lastSeen: now });
    this.t = setInterval(() => db.merge("attendance", this.id, { lastSeen: new Date().toISOString() }).catch(() => {}), 30_000);
  }
  stop() { clearInterval(this.t); db.merge("attendance", this.id, { lastSeen: new Date().toISOString() }).catch(() => {}); }
}
