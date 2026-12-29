# Sumera Ruhi — portfolio site

A one-page portfolio for graphic designer Sumera Ruhi (New Delhi). Plain HTML, CSS and JavaScript: no build step, no libraries. It runs by opening `index.html` directly, or from any static host.

## Files

| File | What it does |
|---|---|
| `index.html` | All content. Each project's text and gallery live inside its card (`.card__detail`). |
| `css/style.css` | Layout and styling. Base rules are the plain static page; everything that pins or moves is under `html.motion`. |
| `js/main.js` | Navigation, mobile menu, in-page jumps, the services filter, the project panel, the message card in Contact. |
| `js/scroll.js` | Scroll engine, the scroll scenes and the custom cursor. |
| `assets/img/` | WebP images taken from the PDF portfolio, at their original pixel size. |
| `assets/fonts/` | Bodoni Moda and Instrument Sans (self-hosted, with their OFL licence texts). |

## Page order

1. **Hero** — a ring of pieces built with CSS 3D. Scrolling pulls the camera back and steps the ring from piece to piece. Left alone, the ring settles after about four seconds.
2. **Statement** — one sentence from the portfolio, and six "What do you need?" links that open Services already filtered.
3. **Logo design** — five sheets that stack like a swatch book; each leaves a strip with its name showing.
4. **Made for print** — two visiting cards are dealt face up, then the tri-fold brochure opens on its creases.
5. **Services** — the six services are the filter for all sixteen projects (a list beside the grid on wide screens, tabs on narrow ones).
6. **About** and the five-step design process.
7. **Contact** — ticking what you need writes the message on a card; the card turns over to show Sumera's details. WhatsApp, email, "Save to contacts".

Numbers for each scene (ranges, angles) are in the matching `frame…` function in `js/scroll.js`; pin lengths are the `--scrub` and `--pin` variables in the CSS.

## Fallbacks

- **Reduced motion**, **no JavaScript**, **printing**, or a **window under 521px tall**: no pinning; the same content as a normal page.
- If a pinned scene would not fit the window, that scene alone falls back to the static layout (`.is-static`, `.stack--flat`).
- The custom cursor is for a mouse only, and is off in forced-colours and increased-contrast modes.

## Editing content

- **Add a project:** copy an `<article class="card">` block in `index.html`, give it a new `data-id` and a `data-cat` (`logo`, `cards`, `docs`, `social`, `editorial`, `gifts`). Counts update by themselves.
- **Images** are shown at their real size or smaller, never enlarged. Set `--w` and `--h` on the `.piece` to the image's pixel size.
- **Contact details:** the `#contact` section, the vCard link (`#vcf`), the WhatsApp links, and the JSON-LD block in `<head>`.
- **Hero ring images:** the `.ring__item` blocks. Items marked `ring__item--wide` are skipped on phones.

## Preview

Open `index.html`, or run `python -m http.server 8080` in this folder and visit http://localhost:8080.
