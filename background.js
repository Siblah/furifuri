"use strict";
// Das Wörterbuch wird erst geladen, wenn eine Seite japanischen Text enthält.
let loading = null;
function tokenizer() {
  if (!loading) {
    loading = new Promise((resolve, reject) =>
      kuromoji.builder({ dicPath: "/dict/" }).build((err, t) => (err ? reject(err) : resolve(t))));
    loading.catch(() => { loading = null; });
  }
  return loading;
}

browser.runtime.onMessage.addListener(msg => {
  if (!msg || msg.type !== "annotate") return;
  return tokenizer().then(t => msg.texts.map(text => {
    try { return Furigana.annotate(t, text, msg.mode); } catch (e) { return null; }
  }));
});
