// طبقة البيانات: Firebase عند وجود الإعدادات، ووضع تجريبي (localStorage + BroadcastChannel) عند غيابها
import { firebaseConfig, OWNER_EMAILS, TRIAL_DAYS } from "./config.js";

export const FB_VER = "12.19.0";
export const DEMO = !firebaseConfig.apiKey || !firebaseConfig.projectId;
const owners = OWNER_EMAILS.map((e) => e.trim().toLowerCase()).concat(DEMO ? ["admin@demo.com"] : []);
export const isOwner = (u) => !!u?.email && owners.includes(u.email.toLowerCase());

let fb = null, mainFb = null;
// تطبيقين Firebase: واحد للمدرسين (الدخول محفوظ على الجهاز)، وواحد للطلاب والمدرس الداخل بمفتاح
// (الدخول محفوظ في التاب بس) عشان دخول الطالب ما يطلّعش المدرس من حسابه لو اتفتحوا على نفس المتصفح
async function load$(name) {
  const base = `https://www.gstatic.com/firebasejs/${FB_VER}/`;
  const [appM, authM, fsM] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-auth.js"), import(base + "firebase-firestore.js")]);
  const app = name ? appM.initializeApp(firebaseConfig, name) : appM.initializeApp(firebaseConfig);
  const auth = name ? authM.initializeAuth(app, { persistence: authM.browserSessionPersistence }) : authM.getAuth(app);
  const store = fsM.getFirestore(app);
  const ready = new Promise((res) => { const off = authM.onAuthStateChanged(auth, (u) => { off(); res(u); }); });
  return { authM, fsM, auth, store, ready };
}
async function firebase() {
  if (fb) return fb;
  return (fb = mainFb = await load$());
}
async function guestFirebase() { if (!fb || fb === mainFb) fb = await load$("guest"); return fb; }
const fbUser = (u) => (u ? { id: u.uid, email: u.email || "", name: u.displayName || "", guest: u.isAnonymous, verified: u.emailVerified } : null);
const ERR = {
  "auth/invalid-credential": "البريد أو كلمة المرور غير صحيحة", "auth/wrong-password": "البريد أو كلمة المرور غير صحيحة",
  "auth/user-not-found": "لا يوجد حساب بهذا البريد", "auth/email-already-in-use": "البريد ده متسجّل قبل كده",
  "auth/weak-password": "كلمة المرور لازم تكون 6 حروف أو أكتر", "auth/invalid-email": "صيغة البريد مش صحيحة",
  "auth/too-many-requests": "محاولات كتير، جرّب بعد شوية", "permission-denied": "مش مسموح لك بالعملية دي",
  "auth/admin-restricted-operation": "دخول الضيوف مش مفعّل في Firebase",
};
const fbErr = (e) => new Error(ERR[e.code] || e.message);

// ---------------------------------------------------------------- الوضع التجريبي
const KEY = "hessati_demo_v1", SESS = "hessati_sess";
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
function seed() {
  const day = 864e5, iso = (d) => new Date(Date.now() + d).toISOString();
  return {
    users: [
      { id: "t1", email: "teacher@demo.com", password: "123456", name: "أ. محمد سامي" },
      { id: "a1", email: "admin@demo.com", password: "123456", name: "صاحب المنصة" },
    ],
    teachers: [{ id: "t1", name: "أ. محمد سامي", email: "teacher@demo.com", phone: "01000000000", brandName: "أكاديمية سامي", color: "#6d4aff", logo: "",
      status: "active", plan: "pro", expiresAt: iso(23 * day), createdAt: iso(-7 * day) }],
    rooms: [
      { id: "demo-room", ownerId: "t1", title: "فيزياء — تالتة ثانوي", hasCode: false, chatLocked: false, chatMuted: [], kicked: [], teacherName: "أ. محمد سامي", brandName: "أكاديمية سامي", color: "#6d4aff", status: "idle", session: "", createdAt: iso(-5 * day) },
      { id: "math-101", ownerId: "t1", title: "رياضيات — أولى إعدادي", hasCode: true, chatLocked: false, chatMuted: [], kicked: [], teacherName: "أ. محمد سامي", brandName: "أكاديمية سامي", color: "#6d4aff", status: "idle", session: "", createdAt: iso(-2 * day) },
    ],
    "rooms/math-101/private": [{ id: "code", code: "1234", hostKey: "demo-key-math" }],
    "rooms/demo-room/private": [{ id: "code", code: "", hostKey: "demo-key-physics" }],
    sessions: [
      { id: "s_old1", roomId: "demo-room", ownerId: "t1", title: "فيزياء — تالتة ثانوي", startedAt: iso(-2 * day), endedAt: iso(-2 * day + 5400e3), peak: 14 },
    ],
    attendance: [
      { id: "s_old1_g1", sessionId: "s_old1", roomId: "demo-room", ownerId: "t1", name: "يوسف أحمد", phone: "01011111111", joinedAt: iso(-2 * day), lastSeen: iso(-2 * day + 5300e3) },
      { id: "s_old1_g2", sessionId: "s_old1", roomId: "demo-room", ownerId: "t1", name: "عمر خالد", phone: "01022222222", joinedAt: iso(-2 * day + 600e3), lastSeen: iso(-2 * day + 4800e3) },
    ],
    settings: [{ id: "site", ...DEFAULT_SETTINGS, whatsapp: "201000000000" }],
  };
}
const load = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) return d; } catch {} const d = seed(); save(d); return d; };
const RT = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("hessati_rt") : null;
const listeners = new Set(); const fire = () => listeners.forEach((f) => { try { f(); } catch {} });
if (RT) RT.onmessage = fire;
function save(d) { localStorage.setItem(KEY, JSON.stringify(d)); RT?.postMessage(1); setTimeout(fire, 0); }
const delay = (v) => new Promise((r) => setTimeout(() => r(v), 40));
const pub = (u) => ({ id: u.id, email: u.email || "", name: u.name, guest: !!u.guest, verified: true });
const match = (x, where) => Object.entries(where).every(([k, v]) => x[k] === v);

// الإعدادات الافتراضية لحد ما صاحب المنصة يحفظ إعداداته أول مرة
export const DEFAULT_SETTINGS = { whatsapp: "", currency: "جنيه",
  plans: [
        { id: "basic", name: "الأساسية", price: 300, features: ["غرفة بث واحدة", "لحد 20 طالب في الحصة", "سبورة ومشاركة شاشة", "تسجيل الحصص"] },
        { id: "pro", name: "الاحترافية", price: 500, popular: true, features: ["5 غرف بث", "لحد 20 طالب في الحصة", "لوجو واسم الأكاديمية على البث", "تقارير الحضور والغياب", "تضمين في موقعك"] },
        { id: "academy", name: "المنصات", price: 1200, features: ["غرف غير محدودة", "تضمين البث جوا موقع منصتك", "أكتر من مدرس بمفاتيح بث", "دعم فني مباشر"] },
      ] };
export const siteSettings = async () => ({ ...DEFAULT_SETTINGS, ...((await db.get("settings", "site").catch(() => null)) || {}) });

export const db = {
  async me() {
    if (DEMO) { const id = sessionStorage.getItem(SESS); const u = load().users.find((x) => x.id === id); return delay(u ? pub(u) : null); }
    const f = await firebase(); await f.ready; return fbUser(f.auth.currentUser);
  },
  async login(email, password) {
    email = email.trim().toLowerCase();
    if (DEMO) { const u = load().users.find((x) => x.email === email && x.password === password); if (!u) throw new Error(ERR["auth/invalid-credential"]); sessionStorage.setItem(SESS, u.id); return pub(u); }
    const f = await firebase(); try { return fbUser((await f.authM.signInWithEmailAndPassword(f.auth, email, password)).user); } catch (e) { throw fbErr(e); }
  },
  async register(name, email, password) {
    email = email.trim().toLowerCase();
    if (DEMO) {
      const d = load(); if (d.users.some((x) => x.email === email)) throw new Error(ERR["auth/email-already-in-use"]);
      if (password.length < 6) throw new Error(ERR["auth/weak-password"]);
      const u = { id: uid(), email, password, name }; d.users.push(u); save(d); sessionStorage.setItem(SESS, u.id); return pub(u);
    }
    const f = await firebase();
    try { const c = await f.authM.createUserWithEmailAndPassword(f.auth, email, password); await f.authM.updateProfile(c.user, { displayName: name }); return { ...fbUser(c.user), name }; }
    catch (e) { throw fbErr(e); }
  },
  // دخول الطالب من غير حساب
  async guest(name) {
    if (DEMO) {
      let id = sessionStorage.getItem(SESS); const d = load(); let u = d.users.find((x) => x.id === id && x.guest);
      if (!u) { u = { id: "g_" + uid(), name, guest: true }; d.users.push(u); save(d); sessionStorage.setItem(SESS, u.id); }
      return pub(u);
    }
    const f = await guestFirebase(); await f.ready;
    try { const u = f.auth.currentUser || (await f.authM.signInAnonymously(f.auth)).user; return { ...fbUser(u), name }; }
    catch (e) { throw fbErr(e); }
  },
  async resetPassword(email) {
    if (DEMO) throw new Error("استعادة كلمة المرور بتشتغل بعد ربط Firebase");
    const f = await firebase(); try { await f.authM.sendPasswordResetEmail(f.auth, email.trim()); } catch (e) { throw fbErr(e); }
  },
  async sendVerify() { const f = await firebase(); try { await f.authM.sendEmailVerification(f.auth.currentUser); } catch (e) { throw fbErr(e); } },
  // بعد ما صاحب المنصة يدوس على رابط التفعيل: نجدد بيانات الدخول عشان قواعد الحماية تشوفه متفعّل
  async refreshVerified() {
    const f = await firebase(); const u = f.auth.currentUser;
    try { await u.reload(); if (f.auth.currentUser.emailVerified) await f.auth.currentUser.getIdToken(true); return f.auth.currentUser.emailVerified; } catch (e) { throw fbErr(e); }
  },
  async logout() { if (DEMO) { sessionStorage.removeItem(SESS); return; } const f = await firebase(); await f.authM.signOut(f.auth); },

  async list(col, where = {}) {
    if (DEMO) return delay((load()[col] || []).filter((x) => match(x, where)));
    const f = await firebase(); const { collection, query, where: w, getDocs } = f.fsM;
    try { const s = await getDocs(query(collection(f.store, col), ...Object.entries(where).map(([k, v]) => w(k, "==", v)))); return s.docs.map((x) => ({ id: x.id, ...x.data() })); }
    catch (e) { throw fbErr(e); }
  },
  async get(col, id) {
    if (DEMO) return delay((load()[col] || []).find((x) => x.id === id) || null);
    const f = await firebase(); const { doc, getDoc } = f.fsM;
    try { const s = await getDoc(doc(f.store, col, id)); return s.exists() ? { id: s.id, ...s.data() } : null; } catch (e) { if (e.code === "permission-denied") return null; throw fbErr(e); }
  },
  async set(col, data, id) {
    const clean = Object.fromEntries(Object.entries(data).filter(([k, v]) => k !== "id" && v !== undefined));
    if (DEMO) { const d = load(); d[col] = d[col] || []; id = id || uid(); const i = d[col].findIndex((x) => x.id === id); const doc = { id, ...clean }; i >= 0 ? (d[col][i] = doc) : d[col].push(doc); save(d); return delay(doc); }
    const f = await firebase(); const { doc, setDoc, addDoc, collection } = f.fsM;
    try { if (id) { await setDoc(doc(f.store, col, id), clean); return { id, ...clean }; } const r = await addDoc(collection(f.store, col), clean); return { id: r.id, ...clean }; }
    catch (e) { throw fbErr(e); }
  },
  async merge(col, id, data) {
    if (DEMO) { const d = load(); d[col] = d[col] || []; const x = d[col].find((y) => y.id === id); x ? Object.assign(x, data) : d[col].push({ id, ...data }); save(d); return delay(); }
    const f = await firebase(); const { doc, setDoc } = f.fsM; try { await setDoc(doc(f.store, col, id), data, { merge: true }); } catch (e) { throw fbErr(e); }
  },
  async update(col, id, data) { return this.merge(col, id, data); },
  async remove(col, id) {
    if (DEMO) { const d = load(); d[col] = (d[col] || []).filter((x) => x.id !== id); save(d); return delay(); }
    const f = await firebase(); const { doc, deleteDoc } = f.fsM; try { await deleteDoc(doc(f.store, col, id)); } catch (e) { throw fbErr(e); }
  },
  async watch(col, where, cb) {
    if (DEMO) { let last = ""; const run = () => { const rows = (load()[col] || []).filter((x) => match(x, where)); const j = JSON.stringify(rows); if (j !== last) { last = j; cb(rows); } }; listeners.add(run); run(); return () => listeners.delete(run); }
    const f = await firebase(); const { collection, query, where: w, onSnapshot } = f.fsM;
    return onSnapshot(query(collection(f.store, col), ...Object.entries(where).map(([k, v]) => w(k, "==", v))), (s) => cb(s.docs.map((x) => ({ id: x.id, ...x.data() }))), (e) => console.warn("watch", col, e));
  },
  async watchDoc(col, id, cb) {
    if (DEMO) { let last = ""; const run = () => { const x = (load()[col] || []).find((y) => y.id === id) || null; const j = JSON.stringify(x); if (j !== last) { last = j; cb(x); } }; listeners.add(run); run(); return () => listeners.delete(run); }
    const f = await firebase(); const { doc, onSnapshot } = f.fsM;
    return onSnapshot(doc(f.store, col, id), (s) => cb(s.exists() ? { id: s.id, ...s.data() } : null), (e) => console.warn("watchDoc", col, e));
  },
  resetDemo() { localStorage.removeItem(KEY); sessionStorage.removeItem(SESS); },
};

// ملف المدرس (بيتعمل أول مرة بتجربة مجانية)
export async function teacherProfile(user) {
  let t = await db.get("teachers", user.id);
  if (!t) {
    t = { name: user.name || "", email: user.email, phone: "", brandName: "", color: "#6d4aff", logo: "", status: "trial", plan: "trial",
      expiresAt: new Date(Date.now() + TRIAL_DAYS * 864e5).toISOString(), createdAt: new Date().toISOString() };
    await db.set("teachers", t, user.id); t.id = user.id;
  }
  return t;
}
export const activeUntil = (t) => (t && t.status !== "suspended" && t.expiresAt && new Date(t.expiresAt) > new Date() ? new Date(t.expiresAt) : null);
export const daysLeft = (t) => { const d = activeUntil(t); return d ? Math.ceil((d - Date.now()) / 864e5) : 0; };
