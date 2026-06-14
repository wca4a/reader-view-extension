// Self-contained article extractor inspired by the arc90 / Mozilla Readability
// scoring approach. Exposes window.__ReaderViewExtract().
(function () {
  "use strict";

  const UNLIKELY = /-ad-|ai2html|banner|breadcrumb|combx|comment|community|cover-wrap|disqus|extra|footer|gdpr|header|legends|menu|related|remark|replies|rss|shoutbox|sidebar|skyscraper|social|sponsor|supplemental|ad-break|agegate|pagination|pager|popup|yom-remote|nav|masthead|share|promo|newsletter|subscribe|cookie/i;
  const MAYBE = /and|article|body|column|content|main|shadow|entry|post|text|blog|story/i;
  const POSITIVE = /article|body|content|entry|hentry|h-entry|main|page|pagination|post|text|blog|story/i;
  const NEGATIVE = /-ad-|hidden|^hid$| hid$| hid |^hid |banner|combx|comment|com-|contact|foot|footer|footnote|gdpr|masthead|media|meta|outbrain|promo|related|scroll|share|shoutbox|sidebar|skyscraper|sponsor|shopping|tags|tool|widget|nav|menu/i;

  const BLOCK_TAGS = new Set(["P", "PRE", "TD", "BLOCKQUOTE", "DIV", "ARTICLE", "SECTION"]);
  const STRIP_TAGS = ["script", "style", "noscript", "nav", "aside", "form", "footer", "header",
    "button", "input", "select", "textarea", "iframe:not([src*='youtube']):not([src*='vimeo'])",
    "object", "embed", "link", "svg", "[role='navigation']", "[role='banner']",
    "[role='complementary']", "[aria-hidden='true']", ".ad", ".ads", ".advert"];

  function textLen(node) {
    return (node.textContent || "").trim().length;
  }

  function linkDensity(node) {
    const total = textLen(node);
    if (!total) return 0;
    let linkLen = 0;
    node.querySelectorAll("a").forEach((a) => (linkLen += textLen(a)));
    return linkLen / total;
  }

  function classWeight(node) {
    let weight = 0;
    const str = `${node.className || ""} ${node.id || ""}`;
    if (NEGATIVE.test(str)) weight -= 25;
    if (POSITIVE.test(str)) weight += 25;
    return weight;
  }

  function tagScore(tag) {
    switch (tag) {
      case "DIV": return 5;
      case "PRE": case "TD": case "BLOCKQUOTE": return 3;
      case "ADDRESS": case "OL": case "UL": case "DL": case "DD": case "DT":
      case "LI": case "FORM": return -3;
      case "H1": case "H2": case "H3": case "H4": case "H5": case "H6":
      case "TH": return -5;
      default: return 0;
    }
  }

  function initScore(node) {
    let score = tagScore(node.tagName);
    score += classWeight(node);
    node.__readScore = score;
    return score;
  }

  function getTitle(doc) {
    let title = (doc.title || "").trim();
    const og = doc.querySelector("meta[property='og:title']");
    if (og && og.content) title = og.content.trim();
    const h1 = doc.querySelector("h1");
    if (h1 && textLen(h1) > 0) {
      const hText = h1.textContent.trim();
      // Prefer a clean h1 if title contains site-name cruft.
      if (!title || (title.includes(hText) && hText.length > 10)) title = hText;
    }
    // Trim trailing " - Site Name" / " | Site Name".
    title = title.replace(/\s[|\-–—:»]\s.{1,60}$/, (m) =>
      m.replace(/^\s[|\-–—:»]\s/, "").length < title.length * 0.5 ? "" : m).trim();
    return title || "Untitled";
  }

  function getByline(doc) {
    const meta = doc.querySelector(
      "meta[name='author'], meta[property='article:author'], meta[name='byl']"
    );
    if (meta && meta.content) return meta.content.trim();
    const el = doc.querySelector("[rel='author'], .author, .byline, [itemprop='author']");
    if (el && textLen(el) < 100 && textLen(el) > 0) return el.textContent.trim();
    return "";
  }

  function clean(root) {
    STRIP_TAGS.forEach((sel) => {
      try {
        root.querySelectorAll(sel).forEach((n) => n.remove());
      } catch (e) { /* invalid selector for this DOM, skip */ }
    });
    // Remove elements that are very likely chrome.
    root.querySelectorAll("*").forEach((n) => {
      const str = `${n.className || ""} ${n.id || ""}`;
      if (UNLIKELY.test(str) && !MAYBE.test(str) && n.tagName !== "BODY" &&
          n.tagName !== "A" && textLen(n) < 1000) {
        n.remove();
      }
    });
  }

  function cleanArticle(article) {
    article.querySelectorAll("*").forEach((n) => {
      n.removeAttribute("style");
      n.removeAttribute("class");
      n.removeAttribute("id");
      n.removeAttribute("onclick");
    });
    // Drop empty / low-value blocks and high link-density lists.
    article.querySelectorAll("div, section, p, ul, ol, table").forEach((n) => {
      const len = textLen(n);
      if (len === 0 && !n.querySelector("img, video, iframe, pre")) {
        n.remove();
        return;
      }
      if ((n.tagName === "UL" || n.tagName === "OL" || n.tagName === "DIV") &&
          len > 0 && linkDensity(n) > 0.8 && len < 250) {
        n.remove();
      }
    });
    // Fix lazy-loaded images.
    article.querySelectorAll("img").forEach((img) => {
      const real = img.getAttribute("data-src") || img.getAttribute("data-lazy-src") ||
        img.getAttribute("data-original");
      if (real && !img.src) img.src = real;
      img.removeAttribute("srcset");
      img.removeAttribute("loading");
    });
    return article;
  }

  function extract() {
    const docClone = document.cloneNode(true);
    const body = docClone.body;
    if (!body) return null;

    clean(body);

    // Score block-level candidates.
    const candidates = [];
    const paras = body.querySelectorAll("p, pre, td, blockquote, article, section");
    paras.forEach((node) => {
      const innerText = (node.textContent || "").trim();
      if (innerText.length < 25) return;
      const parent = node.parentElement;
      if (!parent) return;
      const grandparent = parent.parentElement;

      if (node.__readScore === undefined && BLOCK_TAGS.has(node.tagName)) {
        initScore(node);
        candidates.push(node);
      }
      if (parent.__readScore === undefined) {
        initScore(parent);
        candidates.push(parent);
      }
      if (grandparent && grandparent.__readScore === undefined) {
        initScore(grandparent);
        candidates.push(grandparent);
      }

      let contentScore = 1;
      contentScore += innerText.split(",").length - 1;
      contentScore += Math.min(Math.floor(innerText.length / 100), 3);

      if (BLOCK_TAGS.has(node.tagName)) node.__readScore += contentScore;
      parent.__readScore += contentScore;
      if (grandparent) grandparent.__readScore += contentScore / 2;
    });

    let top = null;
    candidates.forEach((c) => {
      c.__readScore = c.__readScore * (1 - linkDensity(c));
      if (!top || c.__readScore > top.__readScore) top = c;
    });

    if (!top || top.__readScore < 10) {
      // Fallback: largest text container.
      let best = body, bestLen = 0;
      body.querySelectorAll("div, article, main, section").forEach((n) => {
        const l = textLen(n);
        if (l > bestLen) { best = n; bestLen = l; }
      });
      top = best;
    }

    // Build article from the top candidate plus qualifying siblings.
    const article = docClone.createElement("div");
    const threshold = Math.max(10, (top.__readScore || 0) * 0.2);
    const siblings = top.parentElement ? Array.from(top.parentElement.children) : [top];
    siblings.forEach((sib) => {
      let append = sib === top;
      if (!append && sib.__readScore && sib.__readScore >= threshold) append = true;
      if (!append && sib.tagName === "P") {
        const len = textLen(sib);
        if (len > 80 && linkDensity(sib) < 0.25) append = true;
        else if (len > 0 && len < 80 && linkDensity(sib) === 0 && /[.,!?。]\s*$/.test(sib.textContent.trim())) {
          append = true;
        }
      }
      if (append) article.appendChild(sib.cloneNode(true));
    });

    if (textLen(article) < 140) article.innerHTML = top.innerHTML;

    cleanArticle(article);

    const text = article.textContent.replace(/\s+/g, " ").trim();
    if (text.length < 140) return null;

    const words = text.split(/\s+/).length;
    return {
      title: getTitle(document),
      byline: getByline(document),
      content: article.innerHTML,
      textLength: text.length,
      words,
      readingTime: Math.max(1, Math.round(words / 220)),
      url: location.href,
      siteName: location.hostname.replace(/^www\./, "")
    };
  }

  window.__ReaderViewExtract = extract;
})();
