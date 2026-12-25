# FuriFuri

Furigana for Firefox. The name comes from furigana and ふりふり (furifuri), "swaying to and fro".

Shows hiragana above kanji, or romaji above all Japanese text, to help people read and learn Japanese.
Works on websites, including X (Twitter) and Discord in the browser.
It can be switched off per website, or for a list of links (one per line in the menu). The dictionary is bundled, so no text leaves the browser.
The menu follows the language of Firefox: English, German, Spanish, French, Brazilian Portuguese, Japanese,
Simplified Chinese and Korean. Any other language gets English.

Built with [Claude](https://claude.ai) by Anthropic. This is not an official Anthropic product.

## Why I made this

I prompted Claude to make this because I wasn't really satisfied with the top add-ons Mozilla offers.
I'm learning Japanese and wanted reading Japanese posts to feel as comfortable, easy and natural as possible,
without constantly looking up the reading of each kanji. There is also a romaji mode, so people who are just
starting out can use the add-on too.

## Try it

1. Open `about:debugging#/runtime/this-firefox`.
2. Click "Load Temporary Add-on" and pick `manifest.json`.

It stays until Firefox restarts. Needs Firefox 142 or newer.

## Change it

There is no build step. Edit the files and click "Reload" in `about:debugging`.

| File | What it does |
| --- | --- |
| `reading.js` | Turns text into readings. Fix a wrong reading by adding the word to `FIX`. |
| `content.js`, `content.css` | Put the readings on the page. |
| `links.js` | Decides whether a page is on the list of blocked links. |
| `background.js` | Loads the dictionary and answers the page. |
| `popup.*` | The menu behind the toolbar icon. |
| `_locales/` | Menu texts. To add a language, copy `_locales/en` to a folder named after its code and translate every `message`. |

X and Discord use React, which crashes if its text nodes are removed or wrapped. `content.js` therefore
leaves each text node in place, empties it, and puts the version with furigana right after it. Keep that
when you change it.

## Share your own version

1. Change `browser_specific_settings.gecko.id` in `manifest.json` to an ID of your own.
2. Raise `version` for every upload.
3. Zip the contents of this folder, with `manifest.json` at the top level.
4. Have it signed at [addons.mozilla.org/developers](https://addons.mozilla.org/developers/).

## License

The add-on's own code is under the MIT license, see `LICENSE`.

Bundled third-party parts keep their own licenses:

- `lib/kuromoji.js` and `dict/`: [kuromoji.js](https://github.com/takuyaa/kuromoji.js) 0.1.2, Apache License 2.0,
  see `lib/LICENSE-2.0.txt`. One line was changed: `Function('return this')()` became `globalThis`.
- The dictionary data comes from mecab-ipadic, see `lib/NOTICE.md`.
