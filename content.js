"use strict";
// Twitter und Discord verwalten ihre Textknoten selbst (React). Entfernt oder umhüllt man
// diese Knoten, stürzt die Seite beim nächsten Update ab. Deshalb bleibt jeder Textknoten
// an seinem Platz, wird nur geleert, und die Fassung mit Furigana steht direkt dahinter.
(() => {
  const KANJI = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff々〆]/;
  const JAPANESE = /[\u3041-\u3096\u30a1-\u30fa\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff々〆]/;
  const SKIP = "script,style,noscript,textarea,input,select,option,svg,math,canvas,iframe,code,pre,ruby,furigana-text," +
    "[contenteditable]:not([contenteditable='false']),[role='textbox']";
  const BATCH = 80;

  const done = new Map();    // Textknoten -> { text, el }
  const queue = new Set();
  const cache = new Map();
  let active = false, size = 50, mode = "hiragana", running = false;

  const observer = new MutationObserver(handle);
  const observe = () => observer.observe(document.documentElement,
    { childList: true, characterData: true, subtree: true });

  function wanted(node) {
    if (!(mode === "romaji" ? JAPANESE : KANJI).test(node.data) || done.has(node)) return false;
    const p = node.parentElement;
    if (!p || p.closest(SKIP) || p.closest("head")) return false;
    const lang = p.closest("[lang]");
    return !(lang && /^(zh|ko)/i.test(lang.getAttribute("lang")));
  }

  function collect(root) {
    if (root.nodeType === Node.TEXT_NODE) { if (wanted(root)) queue.add(root); return; }
    if (root.nodeType !== Node.ELEMENT_NODE || root.localName === "furigana-text") return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) if (wanted(walker.currentNode)) queue.add(walker.currentNode);
  }

  function restore(node) {
    const d = done.get(node);
    if (!d) return;
    done.delete(node);
    d.el.remove();
    if (node.data === "") node.data = d.text;
  }

  // Eigene Änderungen werden nie gemeldet: siehe quietly().
  function handle(records) {
    if (!active) return;
    const removed = [], added = [];
    let changed = [];
    for (const r of records) {
      if (r.type === "characterData") changed.push(r.target);
      else { removed.push(...r.removedNodes); added.push(...r.addedNodes); }
    }
    quietly(() => {
      for (const node of new Set(changed)) {
        const d = done.get(node);
        if (d) { done.delete(node); d.el.remove(); }
        if (node.isConnected) collect(node);
      }
      for (const n of removed) {
        if (n.nodeType === Node.TEXT_NODE) restore(n);
        else if (n.nodeType === Node.ELEMENT_NODE && !n.isConnected && n.localName !== "furigana-text") {
          const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
          const texts = [];
          while (w.nextNode()) if (done.has(w.currentNode)) texts.push(w.currentNode);
          texts.forEach(restore);
        }
      }
      for (const n of added) if (n.isConnected) collect(n);
    });
    work();
  }

  function quietly(change) {
    const pending = observer.takeRecords();
    change();
    observer.takeRecords();
    if (pending.length) handle(pending);
  }

  // 0 = klein, 50 = mittel, 100 = groß, dazwischen stufenlos.
  function setSize(el) {
    const t = size / 50, mix = (a, b, c) => (t < 1 ? a + (b - a) * t : b + (c - b) * (t - 1));
    el.style.setProperty("--furigana-em", mix(0.5, 0.6, 0.75).toFixed(3) + "em");
    el.style.setProperty("--furigana-min", mix(8, 10, 12).toFixed(2) + "px");
  }

  function build(parts) {
    const el = document.createElement("furigana-text");
    setSize(el);
    el.dataset.mode = mode;
    for (const p of parts) {
      if (typeof p === "string") { el.append(p); continue; }
      const ruby = document.createElement("ruby"), rt = document.createElement("rt");
      rt.dataset.r = p[1];
      ruby.append(p[0], rt);
      el.append(ruby);
    }
    return el;
  }

  const grown = new Set();

  // Hebt die Höhengrenze um das Kästchen an. Eine Begrenzung auf n Zeilen bleibt bestehen.
  function growPlan(el) {
    const plan = [];
    let box = el.parentElement;
    for (let i = 0; i < 5 && box && box !== document.body; i++, box = box.parentElement) {
      if (grown.has(box)) continue;
      const cs = getComputedStyle(box), max = parseFloat(cs.maxHeight);
      if (!/px$/.test(cs.maxHeight) || !(max > 8 && max < 400) || !/hidden|clip/.test(cs.overflowY)) continue;
      if (cs.webkitLineClamp !== "none") { plan.push([box, "lines"]); continue; }
      const line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
      // Neue Zeilenhöhe: Abstand zwischen zwei benachbarten Zeilen mit Lesung.
      const rows = [...new Set([...el.querySelectorAll("ruby")].slice(0, 40).map(r => Math.round(r.getBoundingClientRect().bottom)))];
      const gaps = rows.slice(1).map((y, j) => y - rows[j]).filter(d => d > line * 0.9 && d < line * 2);
      if (gaps.length) plan.push([box, "height", Math.ceil(max * Math.max(line, Math.min(...gaps)) / line)]);
    }
    return plan;
  }

  function grow([box, kind, max]) {
    grown.add(box);
    box.dataset.furiganaGrow = kind;
    if (max) box.style.setProperty("--furigana-max", max + "px");
  }

  function shrinkAll() {
    for (const box of grown) {
      delete box.dataset.furiganaGrow;
      box.style.removeProperty("--furigana-max");
    }
    grown.clear();
  }

  // Einzeilige Felder mit fester Höhe würden den Text abschneiden: dort steht die Lesung im Tooltip.
  function tooTight(el) {
    const ruby = el.querySelector("ruby");
    let box = el.parentElement;
    for (let i = 0; i < 4 && box; i++, box = box.parentElement) {
      const h = box.clientHeight;
      if (h < 8 || h > 48) continue;
      const cs = getComputedStyle(box);
      if (/hidden|clip/.test(cs.overflowY) && cs.webkitLineClamp === "none" &&
          ruby.getBoundingClientRect().bottom > box.getBoundingClientRect().bottom + 2) return true;
    }
    return false;
  }

  async function work() {
    if (running) return;
    running = true;
    try {
      while (active && queue.size) {
        const askedMode = mode;
        const nodes = [];
        for (const n of queue) {
          queue.delete(n);
          if (n.isConnected && wanted(n)) nodes.push(n);
          if (nodes.length >= BATCH) break;
        }
        const missing = [...new Set(nodes.map(n => n.data))].filter(t => !cache.has(t));
        const texts = new Map(nodes.map(n => [n, n.data]));
        if (missing.length) {
          const res = await browser.runtime.sendMessage({ type: "annotate", texts: missing, mode: askedMode });
          // Inzwischen umgeschaltet: applyMode hat alles neu eingereiht.
          if (mode !== askedMode) continue;
          if (cache.size > 3000) cache.clear();
          missing.forEach((t, i) => cache.set(t, res[i]));
        }
        if (!active) break;
        const fresh = [];
        quietly(() => {
          for (const [n, text] of texts) {
            const parts = cache.get(text);
            if (n.data !== text) { if (n.isConnected) collect(n); continue; }
            if (!parts || !n.isConnected || !wanted(n) || !parts.some(Array.isArray)) continue;
            const el = build(parts);
            n.after(el);
            n.data = "";
            done.set(n, { text, el });
            fresh.push([el, parts]);
          }
          fresh.flatMap(f => growPlan(f[0])).forEach(grow);
          for (const [el, parts] of fresh.filter(f => tooTight(f[0]))) {
            el.dataset.tight = "";
            el.title = parts.map(p => (typeof p === "string" ? p : p[1])).join(mode === "romaji" ? " " : "");
          }
        });
        await new Promise(r => setTimeout(r, 0));
      }
    } catch (e) {
      console.warn("FuriFuri:", e);
    } finally {
      running = false;
    }
  }

  function rebuild() {
    if (!active) return;
    quietly(() => { for (const n of [...done.keys()]) restore(n); shrinkAll(); });
    collect(document.body || document.documentElement);
    work();
  }

  let resizeTimer = 0;
  function apply(s) {
    const on = s.enabled !== false && !Links.blocked(s.offSites || [], location.href);
    const newSize = typeof s.size === "number" ? s.size : 50;
    const newMode = s.mode === "romaji" ? "romaji" : "hiragana";
    const modeChanged = newMode !== mode;
    if (newSize !== size) {
      size = newSize;
      for (const d of done.values()) setSize(d.el);
      // Beim Ziehen sofort sichtbar, die Höhen werden erst nach dem Loslassen neu berechnet.
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(rebuild, 300);
    }
    if (modeChanged) {
      mode = newMode;
      cache.clear();
      if (on) rebuild();
    }
    if (on === active) return;
    active = on;
    if (on) {
      observe();
      collect(document.body || document.documentElement);
      work();
    } else {
      observer.disconnect();
      queue.clear();
      for (const n of [...done.keys()]) restore(n);
      shrinkAll();
    }
  }

  const load = () => browser.storage.local.get(["enabled", "offSites", "size", "mode"]).then(apply);
  browser.runtime.onMessage.addListener(msg => {
    if (msg && msg.type === "url") return Promise.resolve(location.href);
  });
  browser.storage.onChanged.addListener(load);
  load();

  // X, YouTube und Discord wechseln die Adresse, ohne neu zu laden.
  let url = location.href;
  setInterval(() => {
    if (location.href !== url) { url = location.href; load(); }
  }, 500);
})();
