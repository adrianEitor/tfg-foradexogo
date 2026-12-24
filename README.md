# ForaDeXogo

Browser extension (Manifest V3) that detects and blocks online gambling websites through domain filtering and local content analysis.

Bachelor's Thesis (TFG) in Computer Engineering, University of Santiago de Compostela (USC).

## Features (v0.2.0)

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

A content script analyses every http/https page (main frame only): visible text, buttons, betting odds, HTML `class`/`id` names, JSON-LD and the domain.

- Signals score *topic* (the page is about gambling) and *functionality* (it lets you gamble): 2 points if strong, 1 if only weak. A page is blocked when one part is strong and the other at least weak.
- News and media pages (`NewsArticle`, `NewsMediaOrganization`) lose one point of functionality, so betting ads do not block newspapers.
- An overlay covers the page during the first analysis. A `MutationObserver` analyses it again when new content arrives or the URL changes without reloading.

### Privacy

Everything runs in the browser: no data is sent and no history is stored. Access to all sites (needed to redirect and to read pages) makes Chrome warn that the extension can read and change your data. Websites can detect that the extension is installed through its block page.

## Install

Download the zip from [Releases](../../releases) and unzip it. In `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select the folder. To also protect incognito windows, open the extension's **Details** and enable **Allow in Incognito**.

## Development

Tested with Node.js 24.21.0, npm 11.19.0, WXT 0.21.5, Vitest 5.1.1, Python 3.12.3 and Chrome 158 (minimum: Chrome 101).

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
entrypoints/contido.content/  content script: page reading, observer and overlay
entrypoints/bloqueo/          block page
entrypoints/popup/            popup
data/
  sources/dgoj.txt            domains downloaded from the DGOJ
  sources/hagezi_medium.txt   domains downloaded from HaGeZi
  allowlist.txt               domains that are never blocked (reviewed false positives)
  brands.txt                  brands used for the regular expressions
  contido/                    vocabulary, buttons and internal names used by the content analysis
scripts/                      Python scripts that download the sources and generate the rules
public/rules/                 generated Chrome rules (dgoj.json, hagezi.json, marcas.json)
wxt.config.ts                 extension manifest configuration
```

## License

Licensed under the [GNU GPL v3.0](LICENSE). The HaGeZi list is also distributed under the GPL-3.0.

The thesis in `memoria/` is not covered by the GPL: all rights reserved (see [memoria/LICENSE](memoria/LICENSE)).
