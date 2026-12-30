# ForaDeXogo

[<img src="https://img.shields.io/github/v/release/adrianEitor/tfg-foradexogo" height="24" alt="Release">](https://github.com/adrianEitor/tfg-foradexogo/releases)
[<img src="https://img.shields.io/badge/code%20license-GPL--3.0-blue" height="24" alt="Code license: GPL-3.0">](LICENSE)

Browser extension (Manifest V3) that detects and blocks online gambling websites through domain filtering and local content analysis.

Bachelor's Thesis (TFG) in Computer Engineering, University of Santiago de Compostela (USC).

## Demo

**Blocked by its address:** the site is on the lists, so it never loads.

<img src="docs/bloqueo-lista.gif" width="640" alt="Typing bet365.es in the address bar: the block page appears immediately, because the site is on the list of licensed operators">

**Blocked by its content:** the site is not on any list, so the page is analysed first.

<img src="docs/bloqueo-contido.gif" width="640" alt="Typing casino.example in the address bar: a checking message is shown for about two seconds and then the block page appears, because of the page content">

*`casino.example` is a sample page made for this demo.*

## Features

Two independent detection levels. Blocked pages are replaced by the extension's block page, which shows the reason.

### URL level

Static `declarativeNetRequest` rules, one ruleset per source:

| Ruleset  | Source |
|----------|--------|
| `dgoj`   | Licensed gambling operators in Spain ([DGOJ](https://www.ordenacionjuego.es/operadores-juego/operadores-licencia/operadores)) |
| `hagezi` | [HaGeZi](https://github.com/hagezi/dns-blocklists#gambling) gambling list, *medium* variant |
| `marcas` | Brands of the DGOJ operators, one regular expression per brand |

Domain rules also cover subdomains; brand rules catch clones such as `betfair1.es`. Pages are redirected to the block page and iframes are blocked.

### Content level

When enabled, a content script analyses every http/https page (main frame only): visible text, buttons, betting odds, HTML `class`/`id` names, JSON-LD and the domain.

- Signals score *topic* (the page is about gambling) and *functionality* (it lets you gamble): 2 points if strong, 1 if only weak. Both are needed, and the detection level sets the total required to block: 4 (low), 3 (medium, default) or 2 (high).
- News and media pages (`NewsArticle`, `NewsMediaOrganization`) lose one point of functionality, to avoid blocking newspapers for their betting ads.
- An overlay covers the page during the first analysis. A `MutationObserver` analyses it again when new content arrives or the URL changes without reloading.

### Access control

Protection can be paused from the options page, but not on impulse:

<img src="docs/opcions.png" width="480" alt="Options page with a support person added: pausing the protection asks for their code">

- **Waiting time:** a pause (15 minutes or 1 hour) starts only after a wait of 1, 12 or 24 hours, and can be cancelled at any time. The wait can only be reduced during a pause.
- **Support person (optional):** someone you trust scans a QR code with their phone. From then on, pausing the protection or removing that person requires a 6-digit code (TOTP, RFC 6238) from their phone, and the pause starts immediately. Five wrong codes in a row block new attempts for 5 minutes.
- When a pause ends, protection comes back by itself and open tabs are reloaded.

It is a barrier against impulses, not a lock: anyone with full control of the browser can still disable or remove the extension. Preventing that is up to the system, not the extension: an administrator policy that force-installs it and a user account without administrator rights.

### Block settings

Changes that reduce the protection can only be made during a pause.

<img src="docs/axustes.png" width="480" alt="Block settings with the protection active: only changes that increase the protection are available">

- **Allowed sites:** never blocked.
- **Lists:** `hagezi` and `marcas` can be turned off.
- **Content analysis:** can be turned off or set to a low, medium or high detection level.

### Privacy

Everything runs in the browser: no data is sent and no browsing history is stored. Only the settings, the access control data and two totals (blocked pages and requested pauses) with their start date are saved, in the extension's local storage. Access to all sites (needed to redirect and to read pages) makes Chrome warn that the extension can read and change your data. Websites can detect that the extension is installed through its block page.

## Install

Download the zip from [Releases](../../releases) and unzip it. In `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select the folder. To also protect incognito windows, open the extension's **Details** and enable **Allow in Incognito**.

## Development

Tested with Node.js 24.21.0, npm 11.19.0, WXT 0.21.5, Vitest 5.1.1, Python 3.12.3 and Chrome 159 (minimum: Chrome 101).

```bash
npm install          # install dependencies
npm run build        # build into .output/chrome-mv3 (load it with Load unpacked)
npm run build:dev    # development build: logs each analysis in the page console
npm run dev          # temporary Chrome profile that reloads on every change
npm test             # automated tests
npm run compile      # TypeScript type check
npm run zip          # zip in .output/
```

### Updating the block lists

The generated rules are already in the repository. To refresh them:

```bash
python3 -m venv .venv                               # once
.venv/bin/pip install -r scripts/requirements.txt   # once
.venv/bin/python scripts/fetch_dgoj.py              # DGOJ (takes a few minutes)
.venv/bin/python scripts/fetch_hagezi.py            # HaGeZi
.venv/bin/python scripts/build_rules.py             # generates public/rules/*.json
```

Then rebuild with `npm run build`.

## Project structure

```
analise/                      content analysis: normalisation, search, odds, news, URL signals and scoring (with tests)
control_acceso/               access control, block settings and activity totals (with tests)
entrypoints/background.ts     service worker: updates the active rules and reloads tabs
entrypoints/contido.content/  content script: page reading, observer and overlay
entrypoints/bloqueo/          block page
entrypoints/options/          options page
entrypoints/popup/            popup
data/
  sources/dgoj.txt            domains downloaded from the DGOJ
  sources/hagezi_medium.txt   domains downloaded from HaGeZi
  allowlist.txt               domains removed from the lists (reviewed false positives)
  brands.txt                  brands used for the regular expressions
  contido/                    vocabulary, buttons and internal names used by the content analysis
scripts/                      Python scripts that download the sources and generate the rules
public/rules/                 generated Chrome rules (dgoj.json, hagezi.json, marcas.json)
public/*.txt                  licenses included in the package
docs/                         images of this README
wxt.config.ts                 extension manifest configuration
```

## License

Licensed under the [GNU GPL v3.0](LICENSE). The HaGeZi list is also distributed under the GPL-3.0. The package also includes code from [lean-qr](https://github.com/davidje13/lean-qr) and [WXT](https://github.com/wxt-dev/wxt), both MIT (see [public/THIRD-PARTY-LICENSES.txt](public/THIRD-PARTY-LICENSES.txt)).

The thesis in `memoria/` is not covered by the GPL: all rights reserved (see [memoria/LICENSE](memoria/LICENSE)).
