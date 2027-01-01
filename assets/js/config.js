// إعدادات «حصّتي لايف» — بعد إنشاء مشروع Firebase الجديد تتحط قيمه هنا
// لو firebaseConfig فاضي، المنصة بتشتغل في الوضع التجريبي (البيانات على المتصفح بس)
export const firebaseConfig = {
  apiKey: "AIzaSyBrSQLZ8o1xuZnnd850R7uAschPSfP6GEs",
  authDomain: "hessati-live.firebaseapp.com",
  projectId: "hessati-live",
  storageBucket: "hessati-live.firebasestorage.app",
  messagingSenderId: "457335223595",
  appId: "1:457335223595:web:99d6e0819a370bad78816e",
};
export const BRAND = { name: "حصّتي لايف", en: "Hessati Live" };
// حساب صاحب المنصة (السوبر أدمن)
export const OWNER_EMAILS = ["waelelgamal46@gmail.com"];
// أيام التجربة المجانية لأي مدرس جديد
export const TRIAL_DAYS = 7;
// سيرفرات TURN اختيارية (للطلاب اللي شبكتهم بتمنع الاتصال المباشر)
export const TURN_SERVERS = [];
export const MAX_VIEWERS = 20;
