/*! حصّتي لايف — كود التضمين للمنصات
 * الاستخدام:
 *   <div id="hessati-live"></div>
 *   <script src="https://hessati-live.web.app/embed.js"></script>
 *   <script>HessatiLive.mount("#hessati-live", { room: "ROOM_ID", name: "اسم الطالب", phone: "..." });</script>
 * للمدرس: مرّر hostKey بدل name (والمفتاح ده سري، يتحط في صفحة المدرس بس).
 */
(function () {
  var script = document.currentScript;
  var BASE = script ? new URL(script.src).origin : "https://hessati-live.web.app";
  function mount(el, o) {
    o = o || {};
    if (typeof el === "string") el = document.querySelector(el);
    if (!el) throw new Error("HessatiLive: مش لاقي العنصر اللي هيتحط فيه البث");
    if (!o.room) throw new Error("HessatiLive: لازم تحدد room");
    var q = new URLSearchParams({ r: o.room, embed: "1" });
    if (o.hostKey) { q.set("host", o.hostKey); if (o.teacherName) q.set("tname", o.teacherName); }
    else { if (o.name) q.set("name", o.name); if (o.phone) q.set("phone", o.phone); if (o.code) q.set("code", o.code); }
    var f = document.createElement("iframe");
    f.src = BASE + "/room.html?" + q.toString();
    f.title = o.title || "البث المباشر";
    f.allow = "camera; microphone; display-capture; fullscreen; autoplay; clipboard-write";
    f.setAttribute("allowfullscreen", "");
    f.style.cssText = "display:block;width:100%;border:0;border-radius:" + (o.radius == null ? 14 : o.radius) + "px;background:#0f0c24;height:" +
      (o.height || (o.hostKey ? "min(86vh, 820px)" : "min(80vh, 720px)"));
    el.innerHTML = ""; el.appendChild(f);
    function onMsg(e) {
      if (e.origin !== BASE || e.source !== f.contentWindow || !e.data || e.data.type !== "hessati") return;
      if (typeof o.onEvent === "function") o.onEvent(e.data.event, e.data.data || {});
    }
    window.addEventListener("message", onMsg);
    return { iframe: f, destroy: function () { window.removeEventListener("message", onMsg); f.remove(); } };
  }
  // تضمين من غير JavaScript: <div data-hessati-room="ROOM_ID" data-name="..." data-phone="..."></div>
  function auto() {
    var els = document.querySelectorAll("[data-hessati-room]");
    for (var i = 0; i < els.length; i++) {
      var d = els[i].dataset;
      if (d.hessatiMounted) continue; d.hessatiMounted = "1";
      mount(els[i], { room: d.hessatiRoom, hostKey: d.hostKey, teacherName: d.teacherName, name: d.name, phone: d.phone, code: d.code, height: d.height });
    }
  }
  window.HessatiLive = { mount: mount, version: "1.0" };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", auto); else auto();
})();
