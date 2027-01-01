// استوديو المدرس: بيدمج الكاميرا + الشاشة + السبورة + اللوجو في فيديو واحد، وهو نفسه اللي بيتبث وبيتسجل
export const W = 1280, H = 720;

// مؤقت من Worker عشان الرسم يفضل شغال حتى لو المدرس فتح شباك تاني وهو بيشارك الشاشة
function ticker(fps, fn) {
  const src = `let t=setInterval(()=>postMessage(0),${Math.round(1000 / fps)});onmessage=e=>{clearInterval(t)}`;
  const w = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
  w.onmessage = fn; return () => { w.postMessage(0); w.terminate(); };
}

// ===================================================== السبورة
export class Board {
  constructor() {
    this.pages = [this._page()]; this.cur = 0; this.tool = "pen"; this.color = "#1d1b3a"; this.size = 4; this.bg = "white";
    this.layer = document.createElement("canvas"); this.layer.width = W; this.layer.height = H; this.lctx = this.layer.getContext("2d");
    this.live = null; this.laser = []; this.dirty = true; this.images = new Map(); this.onChange = () => {};
  }
  _page() { return { items: [], redo: [] }; }
  get page() { return this.pages[this.cur]; }
  setTool(t) { this.tool = t; }
  addPage() { this.pages.splice(this.cur + 1, 0, this._page()); this.cur++; this.dirty = true; this.onChange(); }
  go(i) { if (i < 0 || i >= this.pages.length) return; this.cur = i; this.dirty = true; this.onChange(); }
  delPage() { if (this.pages.length === 1) { this.clear(); return; } this.pages.splice(this.cur, 1); this.cur = Math.max(0, this.cur - 1); this.dirty = true; this.onChange(); }
  undo() { const it = this.page.items.pop(); if (it) { this.page.redo.push(it); this.dirty = true; this.onChange(); } }
  redo() { const it = this.page.redo.pop(); if (it) { this.page.items.push(it); this.dirty = true; this.onChange(); } }
  clear() { if (!this.page.items.length) return; this.page.items.push({ t: "clear" }); this.page.redo = []; this.dirty = true; this.onChange(); }
  push(it) { this.page.items.push(it); this.page.redo = []; this.dirty = true; this.onChange(); }
  addImage(img) {
    const id = "i" + Math.random().toString(36).slice(2); this.images.set(id, img);
    const s = Math.min((W * 0.7) / img.width, (H * 0.75) / img.height, 1);
    const w = img.width * s, h = img.height * s; this.push({ t: "image", id, x: (W - w) / 2, y: (H - h) / 2, w, h });
  }
  addText(x, y, text) { if (text.trim()) this.push({ t: "text", x, y, text, color: this.color, size: Math.max(22, this.size * 7) }); }
  // إدخال القلم/الماوس (الإحداثيات على مقاس 1280×720)
  down(x, y) {
    const t = this.tool;
    if (t === "laser") { this.laser.push({ x, y, at: performance.now(), start: true }); this.laserOn = true; return; }
    if (t === "text") return;
    const it = { t, color: this.color, size: t === "hl" ? this.size * 4 : t === "eraser" ? this.size * 6 : this.size, pts: [[x, y]], x1: x, y1: y, x2: x, y2: y };
    this.live = it;
  }
  move(x, y) {
    if (this.tool === "laser") { if (this.laserOn) this.laser.push({ x, y, at: performance.now() }); return; }
    const it = this.live; if (!it) return;
    if (["pen", "hl", "eraser"].includes(it.t)) { const l = it.pts[it.pts.length - 1]; if (Math.hypot(l[0] - x, l[1] - y) > 1.2) it.pts.push([x, y]); }
    else { it.x2 = x; it.y2 = y; }
  }
  up() {
    this.laserOn = false; const it = this.live; this.live = null; if (!it) return;
    if (["pen", "hl", "eraser"].includes(it.t) && it.pts.length === 1) it.pts.push([it.pts[0][0] + 0.1, it.pts[0][1] + 0.1]);
    if (!["pen", "hl", "eraser"].includes(it.t) && Math.hypot(it.x2 - it.x1, it.y2 - it.y1) < 3) return;
    delete it.x; this.push(it);
  }
  _draw(ctx, it) {
    ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = it.color; ctx.fillStyle = it.color; ctx.lineWidth = it.size;
    if (it.t === "eraser") { ctx.globalCompositeOperation = "destination-out"; ctx.strokeStyle = "#000"; }
    if (it.t === "hl") ctx.globalAlpha = 0.35;
    if (["pen", "hl", "eraser"].includes(it.t)) {
      const p = it.pts; ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i < p.length - 1; i++) { const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2; ctx.quadraticCurveTo(p[i][0], p[i][1], mx, my); }
      ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]); ctx.stroke();
    } else if (it.t === "line" || it.t === "arrow") {
      ctx.beginPath(); ctx.moveTo(it.x1, it.y1); ctx.lineTo(it.x2, it.y2); ctx.stroke();
      if (it.t === "arrow") { const a = Math.atan2(it.y2 - it.y1, it.x2 - it.x1), L = 14 + it.size * 3; ctx.beginPath(); ctx.moveTo(it.x2, it.y2); ctx.lineTo(it.x2 - L * Math.cos(a - 0.45), it.y2 - L * Math.sin(a - 0.45)); ctx.lineTo(it.x2 - L * Math.cos(a + 0.45), it.y2 - L * Math.sin(a + 0.45)); ctx.closePath(); ctx.fill(); }
    } else if (it.t === "rect") ctx.strokeRect(Math.min(it.x1, it.x2), Math.min(it.y1, it.y2), Math.abs(it.x2 - it.x1), Math.abs(it.y2 - it.y1));
    else if (it.t === "ellipse") { ctx.beginPath(); ctx.ellipse((it.x1 + it.x2) / 2, (it.y1 + it.y2) / 2, Math.abs(it.x2 - it.x1) / 2, Math.abs(it.y2 - it.y1) / 2, 0, 0, 7); ctx.stroke(); }
    else if (it.t === "text") { ctx.font = `700 ${it.size}px Cairo, sans-serif`; ctx.textBaseline = "top"; ctx.direction = "rtl"; ctx.textAlign = "left"; it.text.split("\n").forEach((ln, i) => ctx.fillText(ln, it.x, it.y + i * it.size * 1.3)); }
    else if (it.t === "image") { const img = this.images.get(it.id); if (img) ctx.drawImage(img, it.x, it.y, it.w, it.h); }
    ctx.restore();
  }
  // الطبقة المرسومة (شفافة) — بتتحدث بس لما الرسم يتغير
  renderLayer() {
    if (!this.dirty) return this.layer;
    const c = this.lctx; c.clearRect(0, 0, W, H);
    const items = this.page.items; let start = 0; for (let i = items.length - 1; i >= 0; i--) if (items[i].t === "clear") { start = i + 1; break; }
    for (let i = start; i < items.length; i++) this._draw(c, items[i]);
    this.dirty = false; return this.layer;
  }
  paintBg(ctx) {
    const dark = this.bg === "black" || this.bg === "green";
    ctx.fillStyle = { white: "#ffffff", black: "#1b1d23", green: "#1f4d3a", grid: "#ffffff", lines: "#ffffff" }[this.bg] || "#fff"; ctx.fillRect(0, 0, W, H);
    if (this.bg === "grid" || this.bg === "lines") {
      ctx.strokeStyle = "rgba(80,100,160,.16)"; ctx.lineWidth = 1; ctx.beginPath();
      for (let y = 40; y < H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
      if (this.bg === "grid") for (let x = 40; x < W; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      ctx.stroke();
    }
    return dark;
  }
  paintLive(ctx) {
    if (this.live) { if (this.live.t === "eraser") { /* الممحاة بتبان بعد ما تخلص */ const p = this.live.pts.at(-1); ctx.save(); ctx.strokeStyle = "rgba(120,120,140,.7)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], this.live.size / 2, 0, 7); ctx.stroke(); ctx.restore(); } else this._draw(ctx, this.live); }
    const now = performance.now(); this.laser = this.laser.filter((p) => now - p.at < 900);
    if (this.laser.length) {
      ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (let i = 1; i < this.laser.length; i++) { const a = this.laser[i - 1], b = this.laser[i]; if (b.start) continue; const life = 1 - (now - b.at) / 900; ctx.strokeStyle = `rgba(255,40,70,${life})`; ctx.lineWidth = 6 * life + 2; ctx.shadowColor = "rgba(255,40,70,.9)"; ctx.shadowBlur = 14; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      const l = this.laser.at(-1); ctx.fillStyle = "#ff2846"; ctx.beginPath(); ctx.arc(l.x, l.y, 7, 0, 7); ctx.fill(); ctx.restore();
    }
  }
}

// ===================================================== الاستوديو
export class Studio {
  constructor(canvas, { brandName = "", color = "#6d4aff", logo = "" } = {}) {
    this.c = canvas; this.c.width = W; this.c.height = H; this.ctx = canvas.getContext("2d");
    this.board = new Board(); this.layout = "board"; this.camPos = "br"; this.camSize = 240; this.camOn = true; this.micOn = true;
    this.brandName = brandName; this.color = color; this.logo = null;
    if (logo) { const i = new Image(); i.onload = () => (this.logo = i); i.src = logo; }
    this.ac = new AudioContext(); this.dest = this.ac.createMediaStreamDestination(); this.stopTick = ticker(30, () => this.draw());
  }
  _vid(stream) { const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.srcObject = stream; v.play().catch(() => {}); return v; }
  async startCam(deviceId) {
    this.cam?.getTracks().forEach((t) => t.stop());
    this.cam = await navigator.mediaDevices.getUserMedia({ video: { deviceId: deviceId ? { exact: deviceId } : undefined, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    this.cv = this._vid(this.cam); this.camOn = true;
  }
  async startMic(deviceId) {
    this.mic?.getTracks().forEach((t) => t.stop()); this.micNode?.disconnect();
    this.mic = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    this.micNode = this.ac.createMediaStreamSource(this.mic); this.micGain = this.ac.createGain(); this.micNode.connect(this.micGain).connect(this.dest);
    this.analyser = this.ac.createAnalyser(); this.analyser.fftSize = 256; this.micNode.connect(this.analyser); this.setMic(this.micOn);
  }
  setMic(on) { this.micOn = on; if (this.micGain) this.micGain.gain.value = on ? 1 : 0; }
  level() { if (!this.analyser || !this.micOn) return 0; const a = new Uint8Array(this.analyser.frequencyBinCount); this.analyser.getByteTimeDomainData(a); let m = 0; for (const v of a) m = Math.max(m, Math.abs(v - 128)); return Math.min(1, m / 60); }
  async startScreen() {
    const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, width: { ideal: 1920 } }, audio: true });
    this.stopScreen(); this.screen = s; this.sv = this._vid(s);
    if (s.getAudioTracks().length) { this.scrNode = this.ac.createMediaStreamSource(s); this.scrNode.connect(this.dest); }
    s.getVideoTracks()[0].addEventListener("ended", () => { this.stopScreen(); this.onScreenEnd?.(); });
  }
  stopScreen() { this.screen?.getTracks().forEach((t) => t.stop()); this.scrNode?.disconnect(); this.screen = this.sv = this.scrNode = null; }
  stream() {
    if (this.out) return this.out;
    const out = this.c.captureStream(30); this.dest.stream.getAudioTracks().forEach((t) => out.addTrack(t));
    this.ac.resume(); return (this.out = out);
  }
  _fit(v, x, y, w, h, cover) { const vw = v.videoWidth, vh = v.videoHeight; if (!vw) return; const s = cover ? Math.max(w / vw, h / vh) : Math.min(w / vw, h / vh); const dw = vw * s, dh = vh * s; this.ctx.drawImage(v, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); }
  // الكاميرا دايرة في الركن
  camRect() { const d = Math.round(this.camSize * 0.85), m = 24; return { x: this.camPos.endsWith("r") ? W - d - m : m, y: this.camPos.startsWith("b") ? H - d - m : m + 70, w: d, h: d }; }
  draw() {
    const { ctx } = this, L = this.layout, hasScreen = !!this.sv, camShown = this.camOn && this.cv;
    ctx.fillStyle = "#0f0c24"; ctx.fillRect(0, 0, W, H);
    if (L === "cam") { if (camShown) this._fit(this.cv, 0, 0, W, H, true); else this._placeholder(); }
    else if (L === "screen" || L === "annotate") { if (hasScreen) this._fit(this.sv, 0, 0, W, H, false); else this._placeholder("شارك الشاشة من الزرار تحت"); }
    else if (L === "board") this.board.paintBg(ctx);
    if (L === "board" || L === "annotate") { ctx.drawImage(this.board.renderLayer(), 0, 0); this.board.paintLive(ctx); }
    if (camShown && L !== "cam") { // الكاميرا في الركن
      const r = this.camRect(), cx = r.x + r.w / 2, cy = r.y + r.h / 2, rad = r.w / 2;
      const circle = () => { ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); };
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 18; circle(); ctx.fillStyle = "#000"; ctx.fill(); ctx.restore();
      ctx.save(); circle(); ctx.clip(); this._fit(this.cv, r.x, r.y, r.w, r.h, true); ctx.restore();
      ctx.lineWidth = 5; ctx.strokeStyle = this.color; circle(); ctx.stroke();
    }
    this._brand();
    if (this.rec?.state === "recording") { ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.beginPath(); ctx.roundRect(W - 86, H - 44, 70, 28, 14); ctx.fill(); ctx.fillStyle = "#ff3b4a"; ctx.beginPath(); ctx.arc(W - 70, H - 30, 6, 0, 7); ctx.fill(); ctx.fillStyle = "#fff"; ctx.font = "700 14px Cairo"; ctx.textAlign = "left"; ctx.direction = "ltr"; ctx.fillText("REC", W - 58, H - 25); }
  }
  _placeholder(t = "الكاميرا مقفولة") {
    const { ctx } = this; const g = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 700); g.addColorStop(0, "#2a2060"); g.addColorStop(1, "#0f0c24"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.font = "700 34px Cairo, sans-serif"; ctx.textAlign = "center"; ctx.fillText(this.brandName || "حصّتي لايف", W / 2, H / 2 - 6); ctx.font = "400 20px Cairo, sans-serif"; ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.fillText(t, W / 2, H / 2 + 34); ctx.textAlign = "start";
  }
  _brand() {
    const { ctx } = this; if (!this.logo && !this.brandName) return;
    ctx.save(); ctx.font = "700 20px Cairo, sans-serif"; const tw = this.brandName ? ctx.measureText(this.brandName).width : 0; const lh = 40, lw = this.logo ? (this.logo.width / this.logo.height) * lh : 0;
    const w = lw + (tw ? tw + 22 : 0) + 20, x = 18, y = 16;
    ctx.fillStyle = "rgba(10,8,30,.55)"; ctx.beginPath(); ctx.roundRect(x, y, w, lh + 12, 14); ctx.fill();
    if (this.logo) ctx.drawImage(this.logo, x + 10, y + 6, lw, lh);
    if (tw) { ctx.fillStyle = "#fff"; ctx.textBaseline = "middle"; ctx.direction = "rtl"; ctx.textAlign = "left"; ctx.fillText(this.brandName, x + 10 + lw + (lw ? 12 : 0), y + 6 + lh / 2 + 1); }
    ctx.restore();
  }
  // ---------------------------------------------------- التسجيل
  startRec() {
    const type = ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
    this.chunks = []; this.rec = new MediaRecorder(this.stream(), { mimeType: type, videoBitsPerSecond: 2_500_000 });
    this.rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data); this.rec.start(1000); this.t0 = Date.now(); this.paused = 0;
  }
  pauseRec() { if (this.rec?.state === "recording") { this.rec.pause(); this.pt = Date.now(); } }
  resumeRec() { if (this.rec?.state === "paused") { this.rec.resume(); this.paused += Date.now() - this.pt; } }
  recTime() { if (!this.rec || this.rec.state === "inactive") return 0; return Math.floor(((this.rec.state === "paused" ? this.pt : Date.now()) - this.t0 - this.paused) / 1000); }
  stopRec() {
    return new Promise((res) => {
      if (!this.rec || this.rec.state === "inactive") return res(null);
      this.rec.onstop = () => { const t = this.rec.mimeType.split(";")[0]; res(new Blob(this.chunks, { type: t })); };
      this.rec.stop();
    });
  }
  close() { this.stopTick?.(); [this.cam, this.mic, this.screen].forEach((s) => s?.getTracks().forEach((t) => t.stop())); this.ac.close().catch(() => {}); }
}
