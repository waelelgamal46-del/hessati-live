# حصّتي لايف — Hessati Live
أداة بث مباشر للحصص (سبورة + مشاركة شاشة + تسجيل + حضور) لحد 20 طالب، بتشتغل من المتصفح.

## التجربة على جهازك (من غير إنترنت لقاعدة بيانات)
1. فك الضغط وافتح فولدر المشروع.
2. شغّل سيرفر بسيط: `python -m http.server 8080` ثم افتح http://localhost:8080
3. دخول تجريبي: مدرس teacher@demo.com / 123456 — صاحب المنصة admin@demo.com / 123456
4. افتح رابط الغرفة في تاب تاني (أو نافذة تانية في نفس المتصفح) عشان تدخل كطالب.

## التشغيل الحقيقي
- حط بيانات Firebase في assets/js/config.js وإيميلك في OWNER_EMAILS.
- فعّل Email/Password و Anonymous في Authentication.
- انشر firestore.rules (بعد ما تحط إيميلك مكان OWNER_EMAIL_HERE).
- الاستضافة على Firebase Hosting عن طريق GitHub Actions (سر FIREBASE_SERVICE_ACCOUNT).
