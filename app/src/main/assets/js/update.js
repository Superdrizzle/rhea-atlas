// Easy updates: check GitHub Releases on launch, one tap to download the new APK.
// The atlas itself stays fully offline; this only asks GitHub if a newer
// release exists and stays silent when offline or up to date.
(function () {
  "use strict";
  var APP_VERSION = "1.0.2";
  var REPO = "Superdrizzle/rhea-atlas";
  function newer(a, b) {
    var pa = a.split(".").map(Number), pb = b.split(".").map(Number);
    for (var i = 0; i < 3; i++) { if ((pa[i]||0) !== (pb[i]||0)) return (pa[i]||0) > (pb[i]||0); }
    return false;
  }
  function showBanner(latest, url) {
    var bar = document.createElement("div");
    bar.style.cssText = "position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;" +
      "background:rgba(28,28,32,.82);color:#f2f2f4;border:1px solid rgba(255,255,255,.22);" +
      "border-radius:16px;padding:12px 14px;font:600 15px system-ui,sans-serif;" +
      "backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);" +
      "display:flex;gap:10px;align-items:center;box-shadow:0 14px 36px rgba(0,0,0,.45)";
    var text = document.createElement("span");
    text.style.flex = "1";
    text.textContent = "Update available: v" + latest + " (you have v" + APP_VERSION + ")";
    var btn = document.createElement("button");
    btn.textContent = "Download";
    btn.style.cssText = "background:#f2f2f4;color:#1c1d21;border:0;border-radius:999px;" +
      "padding:9px 16px;font:700 15px system-ui,sans-serif;cursor:pointer";
    btn.onclick = function () { window.location.href = url; };
    var close = document.createElement("button");
    close.textContent = "x";
    close.style.cssText = "background:transparent;color:#c9c9cf;border:0;font-size:16px;cursor:pointer";
    close.onclick = function () { bar.remove(); };
    bar.appendChild(text); bar.appendChild(btn); bar.appendChild(close);
    document.body.appendChild(bar);
  }
  fetch("https://api.github.com/repos/" + REPO + "/releases/latest",
        { headers: { "Accept": "application/vnd.github+json" } })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (rel) {
      var latest = (rel.tag_name || "").replace(/^v/, "");
      var apk = (rel.assets || []).find(function (a) { return /\.apk$/i.test(a.name); });
      if (latest && apk && newer(latest, APP_VERSION)) showBanner(latest, apk.browser_download_url);
    })
    .catch(function () { /* offline: stay silent, atlas works as before */ });
})();
