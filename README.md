# Reader View

A clean, distraction-free reading experience for Chrome — like Safari Reader. Strips ads, sidebars, popups, and clutter from articles and reformats them with comfortable typography.

## Features

- **One-click reader mode** — toolbar icon or `Alt+Shift+R`
- **Smart content extraction** — an arc90/Mozilla Readability-style scorer finds the article and discards navigation, ads, and related-content chrome
- **Typography controls** — serif / sans-serif fonts, adjustable text size and column width
- **Themes** — light, sepia, and dark
- **Reading-time estimate**
- **Preferences persist** across pages and sessions
- **Privacy-first** — runs entirely on your device; collects and transmits no data

## Install (from source)

1. Clone or download this repo
2. Open `chrome://extensions`
3. Enable **Developer mode** (top-right)
4. Click **Load unpacked** and select the project folder

## Usage

- Open any article, then click the **Reader View** toolbar icon (or press `Alt+Shift+R`)
- Use the top toolbar to switch font, size, theme, and width
- Press the icon again or `Esc` to exit

## How it works

| File | Role |
| --- | --- |
| `manifest.json` | Manifest V3 configuration |
| `background.js` | Service worker; injects the reader on click / shortcut |
| `readability.js` | Heuristic article extractor (text density, link density, class/id scoring) |
| `content.js` | Builds the reader overlay and toolbar |
| `reader.css` | Typography and light/sepia/dark themes |
| `icons/` | 16 / 48 / 128 px icons |

## Permissions

| Permission | Why |
| --- | --- |
| `activeTab` | Read the current page's content only when you activate the reader |
| `scripting` | Inject the reader script and styles into the active tab |
| `storage` | Remember your font, theme, size, and width preferences locally |

No host permissions are requested up front — the extension only touches a page when you explicitly invoke it.

## Privacy

Reader View processes page content locally in your browser and stores only your display preferences via `chrome.storage.local`. It does not collect, transmit, or sell any data.

## Limitations

Content extraction is heuristic. Unusual layouts, heavily JavaScript-rendered pages, or paywalled snippets may extract imperfectly. If a page has no detectable article, the extension shows a brief notice instead of an empty view.
