"use strict";
const $ = id => document.getElementById(id);
const MARKS = [0, 50, 100], SNAP = 4, STEPS = [...document.querySelectorAll(".steps span")];
let host = "", url = "", state = { enabled: true, offSites: [], size: 50, mode: "hiragana" };

const msg = browser.i18n.getMessage;
document.documentElement.lang = browser.i18n.getUILanguage();
document.querySelectorAll("[data-msg]").forEach(e => { e.textContent = msg(e.dataset.msg); });

// Setzt ein Element an die Stelle des Platzhalters, egal wo er in der Sprache steht.
function fill(target, key, el) {
  const [before, after] = msg(key, "\u0001").split("\u0001");
  target.replaceChildren(before, el, after);
}
const claude = document.createElement("a");
claude.href = "https://claude.ai";
claude.target = "_blank";
claude.textContent = "Claude";
fill($("credit"), "credit", claude);

const save = change => browser.storage.local.set(change);

function render() {
  $("enabled").checked = state.enabled;
  $("siteRow").hidden = !host;
  $("host").textContent = host;
  const blocked = Links.blocked(state.offSites, url);
  $("site").textContent = msg(blocked ? "allowSite" : "blockSite");
  $("site").classList.toggle("allow", blocked);
  document.querySelector(`[name=mode][value=${state.mode}]`).checked = true;
  // Beim Tippen nicht überschreiben.
  if (document.activeElement !== $("off")) $("off").value = state.offSites.join("\n");
  const bad = state.offSites.filter(l => !Links.parse(l));
  $("bad").hidden = !bad.length;
  $("bad").textContent = msg("notRecognized", bad.join(", "));
}

async function load() {
  state = { enabled: true, offSites: [], size: 50, mode: "hiragana", ...(await browser.storage.local.get()) };
  if (typeof state.size !== "number") state.size = 50;
  render();
}

$("enabled").onchange = e => save({ enabled: e.target.checked });
$("site").onclick = () => save({
  offSites: Links.blocked(state.offSites, url) ? state.offSites.filter(l => !Links.matches(l, url)) : [...state.offSites, host]
});
$("off").oninput = e => save({ offSites: e.target.value.split("\n").map(l => l.trim()).filter(Boolean) });
function showSize(v) {
  const step = MARKS.indexOf(v);
  $("size").value = v;
  $("size").setAttribute("aria-valuetext", step < 0 ? v + " %" : STEPS[step].textContent);
  STEPS.forEach((el, i) => el.classList.toggle("on", i === step));
}
function setSize(v) { showSize(v); save({ size: v }); }

// Der Regler läuft stufenlos und rastet nur dicht an einer Marke ein. Mit den Pfeiltasten nie,
// sonst käme man von der Marke nicht mehr weg.
let pointer = false;
$("size").onpointerdown = () => { pointer = true; };
$("size").onkeydown = () => { pointer = false; };
$("size").oninput = e => {
  const v = Number(e.target.value);
  const mark = pointer && MARKS.find(m => Math.abs(m - v) <= SNAP);
  setSize(typeof mark === "number" ? mark : v);
};
STEPS.forEach((el, i) => { el.onclick = () => setSize(MARKS[i]); });
document.querySelectorAll("[name=mode]").forEach(r => { r.onchange = () => save({ mode: r.value }); });
browser.storage.onChanged.addListener(load);

browser.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
  return browser.tabs.sendMessage(tab.id, { type: "url" });
}).then(u => { url = u; host = new URL(u).hostname.replace(/^www\./, ""); }, () => { /* Firefox-interne Seite, dort läuft kein Add-on */ }).then(load).then(() => showSize(state.size));
