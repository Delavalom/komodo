# Komodo brand cards

Komodo has no screen to show, so the number is the picture. These cards use the
Labs style: near-black background, one salmon tint for all type, numbers and key
words in white bold, one white pill per card, film grain, and liquid "lava" only
at the edges, kept out from behind the text.

| Card | Size | Lava | Use |
| --- | --- | --- | --- |
| `banner` | 1280×640 | glow | Top of the README and the GitHub social preview (`banner.png`) |
| `price` | 900×260 | ribbon | Social post: $0 per person |
| `approve` | 900×260 | marble | Social post: the AI can approve 0 changes |
| `tests` | 900×260 | drops | Social post: 1,000+ tests on every change |
| `portrait` | 1080×1350 | ribbon | Social post with all three numbers |

- `cards.html`: all cards. Open it in a browser to see them; `?card=<id>` shows one.
- `render.sh`: `sh brand/render.sh` renders each card to a 2x PNG in `brand/out/`
  (not committed) with headless Chrome, and writes `banner.png` at 1280×640,
  the size GitHub's social preview wants and under its 1 MB limit.
- `labs.css`, `lava.js`: the Labs style, vendored. Change them at the source, not here.
- `NUMBERS.md`: where every number on the cards comes from. No number goes on a
  card without a line there.

Copy rules: short, plain words a non-engineer follows, one idea per line. No
tilted or moving type, no gradient text, no mock screenshots of other apps.
