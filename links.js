"use strict";
// Liste gesperrter Links. "youtube.com" sperrt die ganze Website samt Subdomains,
// "x.com/nhk_news" nur diesen Bereich, "youtube.com/watch?v=abc" nur dieses Video.
const Links = {
  parse(line) {
    let u;
    try { u = new URL(/^[a-z]+:\/\//i.test(line.trim()) ? line.trim() : "https://" + line.trim()); } catch (e) { return null; }
    if (!/^https?:$/.test(u.protocol) || !/\.|^localhost$/.test(u.hostname)) return null;
    let host = u.hostname.replace(/^(www|m|mobile)\./, "").replace(/\.$/, "");
    let path = u.pathname.replace(/\/+$/, "");
    const query = [...u.searchParams];
    if (host === "twitter.com") host = "x.com";
    if (host === "youtu.be" && path) {
      return { host: "youtube.com", path: "/watch", query: [["v", path.slice(1)]] };
    }
    // Zeitmarke und Playlist gehören nicht zum Video.
    if (host === "youtube.com" && path === "/watch" && u.searchParams.has("v")) {
      return { host, path, query: [["v", u.searchParams.get("v")]] };
    }
    return { host, path, query };
  },
  matches(line, url) {
    const a = Links.parse(line), b = Links.parse(url);
    if (!a || !b) return false;
    if (a.host !== b.host && !b.host.endsWith("." + a.host)) return false;
    const ap = a.path.toLowerCase(), bp = b.path.toLowerCase();
    if (ap && bp !== ap && !bp.startsWith(ap + "/")) return false;
    return a.query.every(([k, v]) => b.query.some(([k2, v2]) => k === k2 && v === v2));
  },
  blocked: (list, url) => list.some(line => Links.matches(line, url)),
};
if (typeof module !== "undefined") module.exports = Links;
