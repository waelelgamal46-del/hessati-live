// إعدادات «حصّتي لايف» — بعد إنشاء مشروع Firebase الجديد تتحط قيمه هنا
// لو firebaseConfig فاضي، المنصة بتشتغل في الوضع التجريبي (البيانات على المتصفح بس)
export const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
};
export const BRAND = { name: "حصّتي لايف", en: "Hessati Live" };
// حساب صاحب المنصة (السوبر أدمن)
export const OWNER_EMAILS = [];
// أيام التجربة المجانية لأي مدرس جديد
export const TRIAL_DAYS = 7;
// سيرفرات TURN اختيارية (للطلاب اللي شبكتهم بتمنع الاتصال المباشر)
export const TURN_SERVERS = [];
export const MAX_VIEWERS = 20;
