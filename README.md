# ForaDeXogo

Browser extension (Manifest V3) to detect and block online gambling websites through domain filtering and local content analysis.

Bachelor's Thesis (TFG) in Computer Engineering at the University of Santiago de Compostela (USC).

## Current status (v0.1.0)

The extension blocks gambling websites with static rules of Chrome's `declarativeNetRequest` API. There are three rulesets, one per source:

| Ruleset  | Source | Content |
|----------|--------|---------|
| `dgoj`   | Official list of licensed gambling operators in Spain ([DGOJ](https://www.ordenacionjuego.es/operadores-juego/operadores-licencia/operadores)) | 131 domains |
| `hagezi` | [HaGeZi](https://github.com/hagezi/dns-blocklists#gambling) gambling list, *medium* variant | ~144,500 domains |
| `marcas` | Brands of the DGOJ operators | 104 regular expressions, one per brand |

- Domain rules also block all subdomains; brand rules catch clones such as `betfair1.es` or `betfair-de.com`.
- Pages and iframes are blocked. The only permission is `declarativeNetRequest`: the extension cannot read the websites you visit.

Content analysis (DOM) is planned for the next phase.

## Requirements

Tested with:

- Node.js 24.21.0 and npm 11.19.0 (extension, built with [WXT](https://wxt.dev) 0.21.5)
- Python 3.12.3 (scripts that generate the block lists)
- Google Chrome 157 (minimum supported version: Chrome 101)

## Build and install

```bash
npm install      # download the tools the project needs (WXT, TypeScript...)
npm run build    # build the extension into the .output/chrome-mv3 folder
```

Then, in Chrome: open `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select the `.output/chrome-mv3` folder.

For development, `npm run dev` opens a temporary Chrome profile with the extension loaded and reloads it on every change.

## Updating the block lists

The generated rules are already included in the repository, so this is only needed to refresh them:

```bash
python3 -m venv .venv                               # create an isolated Python environment (once)
.venv/bin/pip install -r scripts/requirements.txt   # install the libraries the scripts need (once)

.venv/bin/python scripts/fetch_dgoj.py     # DGOJ list (takes a few minutes)
.venv/bin/python scripts/fetch_hagezi.py   # HaGeZi list
.venv/bin/python scripts/build_rules.py    # generates public/rules/*.json
```

Then rebuild the extension with `npm run build`.

## Project structure

```
data/
  sources/dgoj.txt            domains downloaded from the DGOJ
  sources/hagezi_medium.txt   domains downloaded from HaGeZi
  allowlist.txt               domains that are never blocked (reviewed false positives)
  brands.txt                  brands used for the regular expressions
scripts/                      Python scripts that download the sources and generate the rules
public/rules/                 generated Chrome rules (dgoj.json, hagezi.json, marcas.json)
wxt.config.ts                 extension manifest configuration
```

## License

Licensed under the [GNU GPL v3.0](LICENSE). The HaGeZi list is also distributed under the GPL-3.0.
