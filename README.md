# breakingBread

A sourdough bakery site with a rules-driven order builder, built for a one-person
operation who was taking orders off a PDF form and copying them out by hand.

**[Live demo →](https://kfcbandit.github.io/breakingbread/)**

No framework, no build step, no dependencies. One stylesheet, three scripts,
four HTML files.

---

## The problem

The bakery is one person who bakes and handles every order. Orders arrived as
free-text WhatsApp messages against a printed PDF menu, which meant two failure
modes: customers picked combinations that aren't actually on the menu, and every
order had to be transcribed by hand before it could be baked.

The menu isn't a simple list, either. Each of the six loaves has a flour base
that sets the price, then a set of fillings with its own rules — *up to two*,
*up to three*, *pick exactly one* — plus per-filling surcharges, one base with a
two-loaf minimum, and one base that takes no fillings at all.

## What it does

- **Order builder** that encodes those rules, so an invalid order can't be
  submitted. Live per-loaf pricing, multi-item cart, running total.
- **Orders arrive already written out.** The finished order opens in WhatsApp
  as formatted text, and simultaneously posts to a Google Sheet that aggregates
  a per-date bake list — so the baker gets a mixing list instead of a stack of
  chat threads.
- **Mobile first**, since almost all traffic is a phone: sticky order bar,
  single-open accordion, thumb-reachable controls.

---

## Notable decisions

**One source of truth for the whole menu.** Every price, filling, constraint and
piece of category copy lives in [`assets/js/menu-data.js`](assets/js/menu-data.js).
The homepage cards and the order builder both render from it. Changing a price
is a one-line edit in one file, and it's impossible for the two pages to
disagree — which matters when the person maintaining it isn't a developer.

**The constraints are data, not code.** `addonMax`, `addonMin`, `surcharge`,
`minQty` and a per-base `addons: false` flag express every rule on the original
paper form. Adding a seventh loaf category is a data entry, not a code change.

**Order capture is deliberately ordered.** The order is written to the sheet
*before* WhatsApp is handed control, and neither step can block the other. If
the customer builds an order and never presses send in WhatsApp — a real and
invisible loss in the original process — the order still exists.

**Working around a CORS constraint.** Google Apps Script web apps can't answer a
CORS preflight, so the POST goes out via `sendBeacon` with a `text/plain` body
to stay a simple request, falling back to `fetch(…, {keepalive: true})`. It's
fire-and-forget by design: the WhatsApp message is the backup record.

**Degrades in layers.** No photos yet? Image slots fall back to a warm gradient
placeholder rather than a broken-image icon. Sheet not configured? Orders go via
WhatsApp only, zero network calls. JavaScript off? Both pages explain themselves
and point at Instagram.

**Motion that survives a mid-range phone.** The nav overlay animates `opacity`
and `transform` only — an earlier `clip-path` reveal looked good and repainted
the entire viewport every frame. Scroll locking pins `body` with a restored
offset, because iOS Safari ignores `overflow: hidden`. Everything respects
`prefers-reduced-motion`.

---

## Built with

Plain HTML, CSS and JavaScript. Google Fonts (Fraunces + Inter) and a Google
Apps Script endpoint are the only external pieces.

CSS uses custom properties for the design system, `clamp()` for fluid type,
container-less fluid grids, and `IntersectionObserver` for scroll reveals.

---

## Structure

```
index.html                    Homepage
order.html                    Order builder
journal.html                  Blog index
journal-french-butter.html    Post
assets/
  css/style.css               Whole design system + all components
  js/menu-data.js             Menu, prices, rules, config — the source of truth
  js/site.js                  Header, nav, reveals, menu card rendering
  js/order.js                 Cart, constraint enforcement, WhatsApp + Sheet handoff
```

## Run it locally

```bash
python3 -m http.server 4321
```

Then open <http://localhost:4321>.

---

## Notes

The WhatsApp number in this repo is a **deliberate placeholder** (`6500000000`,
not a valid number) so the demo doesn't route to a real phone. The live site
carries the real one.

Photography slots are intentionally empty here, so image areas fall back to
their gradient placeholders.

Body copy is **draft** — process details, ferment times and the journal post
were written as plausible placeholder pending the bakery's own facts.

Deployment notes and the order-logging backend are kept out of this repo.

Built for MaDiff (<https://www.madiff.com.sg>). Code is here as a portfolio
piece; the breakingBread name, copy and branding are not.
