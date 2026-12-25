# FuriFuri

Firefox add-on. Puts hiragana over kanji so you don't gotta look it up. That's it.

There's a romaji mode too if you can't read kana yet. No shame.

Works on Twitter, YouTube, Discord in the browser, pretty much whatever. Not the Discord app. It's a browser add-on, man.

## why?

Tried the top ones on Mozilla. Wasn't feeling it. I'm learning Japanese and got tired of looking up every single kanji. So I had [Claude](https://claude.ai) make this.

## what it does

- hiragana or romaji
- size slider
- block button for sites you don't want it on, or paste a list of links
- runs offline, doesn't send your stuff anywhere
- menu's in 8 languages, I guess

Gets a reading wrong sometimes. Names, mostly. It happens.

## install

1. Download this and unzip it.
2. Go to `about:debugging#/runtime/this-firefox`.
3. "Load Temporary Add-on", pick `manifest.json`.

Gone when you restart Firefox. That's Firefox's rule, not mine. Needs version 142 or up.

## messing with it

Go ahead. No build step. Change a file, hit reload.

- wrong reading: `reading.js`, add the word to `FIX`
- how it looks on the page: `content.js`, `content.css`
- the menu: `popup.*`
- another language: copy `_locales/en`, translate it

Don't remove or wrap the page's text nodes in `content.js`. Twitter and Discord in the browser will crash.

Putting out your own? Change the name, and the `id` in `manifest.json`.

## license

MIT. Do whatever, just keep the license file in there.

Dictionary stuff isn't mine. That's [kuromoji.js](https://github.com/takuyaa/kuromoji.js) 0.1.2, Apache 2.0, and mecab-ipadic. Their licenses are in `lib/`.

Not an official Anthropic or Mozilla thing.
