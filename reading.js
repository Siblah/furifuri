// Zerlegt Text mit kuromoji und liefert Stücke: "text" oder ["漢字", "かんじ"].
(function (root) {
  "use strict";
  const KANJI = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff々〆ヶ]/;
  const REAL_KANJI = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff々〆]/;

  const JAPANESE = /[\u3041-\u3096\u30a1-\u30fa\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff々〆]/;
  const ONLY_KANA = /^[\u3041-\u3096\u30a1-\u30f6ー]+$/;

  // Wörter, bei denen das Wörterbuch eine seltene oder steife Lesung bevorzugt.
  const FIX = {
    "私": "わたし", "私達": "わたしたち", "日本": "にほん", "日本人": "にほんじん",
    "日本語": "にほんご", "明日": "あした", "昨日": "きのう", "今日": "きょう",
    "一昨日": "おととい", "明後日": "あさって", "一人": "ひとり", "二人": "ふたり",
    "大人": "おとな", "上手": "じょうず", "下手": "へた", "何時": "なんじ",
    "何人": "なんにん", "何日": "なんにち", "何曜日": "なんようび", "何歳": "なんさい",
    "何年": "なんねん", "何月": "なんがつ", "何回": "なんかい", "何度": "なんど",
    "何個": "なんこ", "何分": "なんぷん", "何語": "なにご", "一日": "いちにち",
    "今年": "ことし", "今朝": "けさ", "今夜": "こんや", "お母さん": "おかあさん",
    "お父さん": "おとうさん", "お兄さん": "おにいさん", "お姉さん": "おねえさん",
    "後で": "あとで", "他": "ほか", "家": "いえ", "身体": "からだ", "描く": "かく",
    "一ヶ月": "いっかげつ", "一か月": "いっかげつ", "一週間": "いっしゅうかん", "一回": "いっかい",
    "一本": "いっぽん", "一分": "いっぷん", "一杯": "いっぱい", "三本": "さんぼん", "三階": "さんがい",
    "最新話": "さいしんわ", "鬼滅の刃": "きめつのやいば", "呪術廻戦": "じゅじゅつかいせん",
  };
  const FIX_MAX = Math.max(...Object.keys(FIX).map(k => k.length));

  const DAYS = { 1: "ついたち", 2: "ふつか", 3: "みっか", 4: "よっか", 5: "いつか", 6: "むいか",
    7: "なのか", 8: "ようか", 9: "ここのか", 10: "とおか", 14: "じゅうよっか", 20: "はつか", 24: "にじゅうよっか" };
  const last = n => n % 10;
  const HARD = n => [0, 1, 6, 8].includes(last(n));
  // Zählwörter nach Ziffern: Lesung nur für das Zählwort.
  const COUNTERS = {
    "月": () => "がつ", "年": () => "ねん", "時": () => "じ", "円": () => "えん",
    "秒": () => "びょう", "歳": () => "さい", "才": () => "さい", "回": () => "かい",
    "個": () => "こ", "枚": () => "まい", "番": () => "ばん", "度": () => "ど", "人": () => "にん",
    "日": () => "にち", "台": () => "だい", "週間": () => "しゅうかん", "日間": () => "にちかん",
    "時間": () => "じかん", "年間": () => "ねんかん", "ヶ月": () => "かげつ", "か月": () => "かげつ",
    "話": () => "わ", "階": n => last(n) === 3 ? "がい" : "かい", "冊": () => "さつ", "点": () => "てん",
    "分": n => HARD(n) || last(n) === 3 || last(n) === 4 ? "ぷん" : "ふん",
    "本": n => last(n) === 3 ? "ぼん" : HARD(n) ? "ぽん" : "ほん",
    "杯": n => last(n) === 3 ? "ばい" : HARD(n) ? "ぱい" : "はい",
    "匹": n => last(n) === 3 ? "びき" : HARD(n) ? "ぴき" : "ひき",
  };
  const COUNTER_RE = new RegExp(
    "([0-9０-９]+)(" + Object.keys(COUNTERS).sort((a, b) => b.length - a.length).join("|") + ")", "g");

  const toHira = s => s.replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const isKana = c => /[\u3041-\u3096\u30a1-\u30faー]/.test(c);

  // 食べる + たべる -> ["食","た"], "べる"
  function align(surface, reading) {
    const runs = surface.match(/[\u3041-\u3096\u30a1-\u30f5\u30f7-\u30faー]+|[^\u3041-\u3096\u30a1-\u30f5\u30f7-\u30faー]+/g) || [];
    const pattern = runs.map(r => isKana(r[0]) && !KANJI.test(r) ? "(" + toHira(r) + ")" : "(.+?)").join("");
    const m = new RegExp("^" + pattern + "$").exec(reading);
    if (!m) return [[surface, reading]];
    return runs.map((r, i) => REAL_KANJI.test(r) ? [r, m[i + 1]] : r);
  }

  function pushAll(out, parts) {
    for (const p of parts) {
      if (typeof p === "string" && typeof out[out.length - 1] === "string") out[out.length - 1] += p;
      else out.push(p);
    }
  }

  // Zerlegt in Wörter { s: Text, r: Lesung in Hiragana oder null, pos, sub }.
  function plain(tokenizer, text, out) {
    if (!text) return;
    if (!JAPANESE.test(text)) { out.push({ s: text, r: null }); return; }
    const tokens = tokenizer.tokenize(text);
    for (let i = 0; i < tokens.length; i++) {
      // Feste Lesungen: längste passende Folge ganzer Wörter.
      let joined = "", hit = 0;
      for (let j = i; j < tokens.length; j++) {
        joined += tokens[j].surface_form;
        if (joined.length > FIX_MAX) break;
        if (Object.hasOwn(FIX, joined)) hit = j - i + 1;
      }
      const t = tokens[i], pos = t.pos, sub = t.pos_detail_1;
      if (hit && !(hit === 1 && sub === "接尾")) {
        const s = tokens.slice(i, i + hit).map(x => x.surface_form).join("");
        out.push({ s, r: FIX[s], pos, sub });
        i += hit - 1;
        continue;
      }
      const s = t.surface_form;
      if (!REAL_KANJI.test(s)) {
        out.push({ s, r: ONLY_KANA.test(s) ? toHira(s) : null, pos, sub });
        continue;
      }
      let r = t.reading && t.reading !== "*" ? toHira(t.reading) : null;
      if (s === "何") {
        const next = tokens[i + 1] ? tokens[i + 1].surface_form : "";
        r = /^[だでのとな]/.test(next) ? "なん" : "なに";
      }
      // Unbekanntes Wort: Zeichen einzeln nachschlagen.
      if (!r && [...s].length > 1) for (const c of s) plain(tokenizer, c, out);
      else out.push({ s, r, pos, sub });
    }
  }

  function words(tokenizer, text) {
    const out = [];
    let at = 0;
    for (const m of text.matchAll(COUNTER_RE)) {
      // 1日中, 1人前: hier gilt die Sonderlesung nicht.
      const compound = /[前中本気分組用目]/.test(text[m.index + m[0].length] || "");
      const n = parseInt(m[1].normalize("NFKC"), 10);
      plain(tokenizer, text.slice(at, m.index), out);
      const whole = compound ? null : m[2] === "日" ? DAYS[n] : m[2] === "人" ? { 1: "ひとり", 2: "ふたり" }[n] : null;
      if (whole) out.push({ s: m[0], r: whole, pos: "名詞" });
      else out.push({ s: m[1], r: null }, { s: m[2], r: COUNTERS[m[2]](n), pos: "名詞" });
      at = m.index + m[0].length;
    }
    plain(tokenizer, text.slice(at), out);
    return out;
  }

  const ROMA = {};
  const row = (kana, list) => kana.split(" ").forEach((k, i) => { ROMA[k] = list.split(" ")[i]; });
  row("あ い う え お か き く け こ さ し す せ そ た ち つ て と な に ぬ ね の", "a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no");
  row("は ひ ふ へ ほ ま み む め も や ゆ よ ら り る れ ろ わ ゐ ゑ を ん ゔ", "ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa i e o n vu");
  row("が ぎ ぐ げ ご ざ じ ず ぜ ぞ だ ぢ づ で ど ば び ぶ べ ぼ ぱ ぴ ぷ ぺ ぽ", "ga gi gu ge go za ji zu ze zo da ji zu de do ba bi bu be bo pa pi pu pe po");
  row("ぁ ぃ ぅ ぇ ぉ ゃ ゅ ょ ゎ ゕ ゖ", "a i u e o ya yu yo wa ka ke");
  for (const [k, c] of Object.entries({ き: "ky", ぎ: "gy", し: "sh", じ: "j", ち: "ch", ぢ: "j", に: "ny", ひ: "hy", び: "by", ぴ: "py", み: "my", り: "ry" }))
    row(`${k}ゃ ${k}ゅ ${k}ょ ${k}ぇ`, `${c}a ${c}u ${c}o ${c}e`);
  row("ふぁ ふぃ ふぇ ふぉ ふゅ てぃ でぃ でゅ とぅ どぅ うぃ うぇ うぉ ゔぁ ゔぃ ゔぇ ゔぉ つぁ つぇ つぉ", "fa fi fe fo fyu ti di dyu tu du wi we wo va vi ve vo tsa tse tso");

  function romaji(hira) {
    let out = "", double = false;
    for (let i = 0; i < hira.length; i++) {
      const c = hira[i];
      if (c === "っ") { double = true; continue; }
      if (c === "ー") { out += (/[aeiou]$/.exec(out) || [""])[0]; continue; }
      let r = ROMA[hira.slice(i, i + 2)];
      if (r) i++;
      else r = ROMA[c] || "";
      if (double && /^[^aeioun]/.test(r)) r = (r.startsWith("ch") ? "t" : r[0]) + r;
      double = false;
      // しんいち: shin'ichi
      if (/^[aeiouy]/.test(r) && hira[i - 1] === "ん" && ROMA[c] === r) r = "'" + r;
      out += r;
    }
    return out;
  }

  // Endungen gehören zum Verb: 行き|まし|た wird ikimashita.
  function joins(prev, w) {
    if (!prev || !prev.r || !w.r) return false;
    if (/っ$/.test(prev.r)) return true;
    const verbal = /^(動詞|形容詞|助動詞)$/.test(prev.pos);
    return verbal && (w.pos === "助動詞" && !/^(です|でし|だ|だろ)/.test(w.s) || w.sub === "接続助詞" && /^(て|で|ば|ちゃ|じゃ)$/.test(w.s) ||
      w.pos === "動詞" && w.sub === "接尾") || prev.pos === "動詞" && /ん$/.test(prev.r) && w.s === "だ";
  }

  const PARTICLES = { "は": "わ", "へ": "え", "を": "お" };

  function withRomaji(list) {
    const groups = [];
    for (const w of list) {
      const r = w.r && w.pos === "助詞" ? PARTICLES[w.s] || (/^(では|には|とは)$/.test(w.s) ? w.r.replace("は", "わ") : w.r)
        : /^(こんにちは|こんばんは)$/.test(w.s) ? w.r.replace("は", "わ") : w.r;
      const prev = groups[groups.length - 1];
      if (joins(prev, w)) { prev.s += w.s; prev.r += r; prev.pos = w.pos === "助詞" ? w.pos : prev.pos; }
      else groups.push({ ...w, r });
    }
    return groups.map(g => {
      const r = g.r && romaji(g.r);
      return r ? [[g.s, r]] : [g.s];
    });
  }

  // mode: "hiragana" beschriftet nur Kanji, "romaji" auch Hiragana und Katakana.
  function annotate(tokenizer, text, mode) {
    const list = words(tokenizer, text), out = [];
    const parts = mode === "romaji" ? withRomaji(list) : list.map(w => (w.r && REAL_KANJI.test(w.s) ? align(w.s, w.r) : [w.s]));
    for (const p of parts) pushAll(out, p);
    return out;
  }

  root.Furigana = { annotate, romaji };
})(typeof globalThis !== "undefined" ? globalThis : this);
