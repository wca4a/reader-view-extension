// Builds (or tears down) the reader overlay. Re-running toggles it off.
(function () {
  "use strict";

  const OVERLAY_ID = "__reader_view_overlay";
  const existing = document.getElementById(OVERLAY_ID);
  if (existing) {
    existing.remove();
    document.documentElement.classList.remove("__reader_view_active");
    return;
  }

  const data = window.__ReaderViewExtract && window.__ReaderViewExtract();
  if (!data) {
    showToast("Reader View couldn't find an article on this page.");
    return;
  }

  const prefsDefault = { theme: "light", font: "serif", size: 20, width: 680 };

  chrome.storage.local.get("readerPrefs", (res) => {
    const prefs = Object.assign({}, prefsDefault, res.readerPrefs || {});
    render(data, prefs);
  });

  function savePrefs(prefs) {
    chrome.storage.local.set({ readerPrefs: prefs });
  }

  function showToast(msg) {
    const t = document.createElement("div");
    t.textContent = msg;
    t.style.cssText =
      "position:fixed;z-index:2147483647;left:50%;bottom:32px;transform:translateX(-50%);" +
      "background:#222;color:#fff;padding:10px 18px;border-radius:8px;font:14px system-ui;" +
      "box-shadow:0 4px 16px rgba(0,0,0,.3)";
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }

  function render(article, prefs) {
    document.documentElement.classList.add("__reader_view_active");

    const overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;
    overlay.dataset.theme = prefs.theme;
    overlay.dataset.font = prefs.font;

    const safeTitle = escapeHtml(article.title);
    const metaBits = [];
    if (article.byline) metaBits.push(escapeHtml(article.byline));
    if (article.siteName) metaBits.push(escapeHtml(article.siteName));
    metaBits.push(`${article.readingTime} min read`);

    overlay.innerHTML = `
      <div class="rv-toolbar">
        <div class="rv-tb-group">
          <button class="rv-btn" data-act="font-serif" title="Serif">Serif</button>
          <button class="rv-btn" data-act="font-sans" title="Sans-serif">Sans</button>
        </div>
        <div class="rv-tb-group">
          <button class="rv-btn rv-icon" data-act="smaller" title="Smaller text">A&#8722;</button>
          <button class="rv-btn rv-icon" data-act="bigger" title="Larger text">A&#43;</button>
        </div>
        <div class="rv-tb-group">
          <button class="rv-btn rv-swatch rv-light" data-act="theme-light" title="Light"></button>
          <button class="rv-btn rv-swatch rv-sepia" data-act="theme-sepia" title="Sepia"></button>
          <button class="rv-btn rv-swatch rv-dark" data-act="theme-dark" title="Dark"></button>
        </div>
        <div class="rv-tb-group">
          <button class="rv-btn rv-icon" data-act="narrower" title="Narrower">&#8614;&#8612;</button>
          <button class="rv-btn rv-icon" data-act="wider" title="Wider">&#8612;&#8614;</button>
        </div>
        <button class="rv-btn rv-close" data-act="close" title="Close (Esc)">&#10005;</button>
      </div>
      <article class="rv-article">
        <h1 class="rv-title">${safeTitle}</h1>
        <div class="rv-meta">${metaBits.join(" &middot; ")}</div>
        <div class="rv-content">${article.content}</div>
      </article>`;

    document.body.appendChild(overlay);

    const root = overlay;
    const content = overlay.querySelector(".rv-article");

    function apply() {
      root.dataset.theme = prefs.theme;
      root.dataset.font = prefs.font;
      content.style.setProperty("--rv-size", prefs.size + "px");
      content.style.setProperty("--rv-width", prefs.width + "px");
      savePrefs(prefs);
    }
    apply();

    overlay.querySelector(".rv-toolbar").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-act]");
      if (!btn) return;
      const act = btn.dataset.act;
      switch (act) {
        case "close": close(); return;
        case "bigger": prefs.size = Math.min(34, prefs.size + 2); break;
        case "smaller": prefs.size = Math.max(13, prefs.size - 2); break;
        case "wider": prefs.width = Math.min(1000, prefs.width + 60); break;
        case "narrower": prefs.width = Math.max(440, prefs.width - 60); break;
        case "font-serif": prefs.font = "serif"; break;
        case "font-sans": prefs.font = "sans"; break;
        case "theme-light": prefs.theme = "light"; break;
        case "theme-sepia": prefs.theme = "sepia"; break;
        case "theme-dark": prefs.theme = "dark"; break;
      }
      apply();
    });

    // Make in-article links open normally but break out of reader.
    overlay.querySelectorAll(".rv-content a").forEach((a) => {
      a.setAttribute("target", "_top");
    });

    function close() {
      overlay.remove();
      document.documentElement.classList.remove("__reader_view_active");
      document.removeEventListener("keydown", onKey);
    }
    function onKey(e) {
      if (e.key === "Escape") close();
    }
    document.addEventListener("keydown", onKey);
    overlay.scrollTop = 0;
  }

  function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }
})();
