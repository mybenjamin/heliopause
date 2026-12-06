# Heliopause — design direction

**Subject.** A scroll-driven trip outward from the surface of the Sun to Voyager 1.
**Audience.** Curious people of any age who have seen planet posters but never felt the distances.
**Primary job.** Make the emptiness and the scale of the solar system felt through scrolling.

## The one memorable thing

Scrolling *is* travel. A fixed instrument at the bottom reads the distance from the Sun
(AU and km) and how long sunlight takes to reach you. The page's accent colour is the
colour of sunlight at that distance: warm photosphere gold at the start, cooling to a
thin ice blue past Neptune. Everything else stays quiet.

## Tokens

| Name       | Hex       | Role                                                    |
|------------|-----------|---------------------------------------------------------|
| Void       | `#000000` | Background. True black: space is black, and it lets the generated art sit cleanly. |
| Starlight  | `#F2F4F8` | Headings, readout numbers                                |
| Regolith   | `#C9C2B8` | Body text (warm grey, like lunar dust)                   |
| Dust       | `#8A8590` | Secondary text, track ticks                              |
| Photosphere| `#FFB347` | Accent at the Sun (start of `--temp`)                    |
| Ice        | `#7FA8FF` | Accent at the heliopause (end of `--temp`)              |

`--temp` is interpolated on a log-distance scale by JS. Each body also carries its own
`--tint` used only for its giant name.

**Type.** Big Shoulders Display (condensed, civic-signage grotesque; reads like mission
stencilling without sci-fi clichés) for names and the readout. Newsreader (a text serif
with optical sizes) for everything you read. Sentence case everywhere, no all-caps labels,
no monospace.

Scale (body 18px, ratio ~1.333): 14 / 18 / 24 / 32 / display set in `vw`.
Body line-height 1.65 (serif), measure ≤ 34rem.

## Layout

```
┌──────────────────────────────────────────────┐
│                          ┌──────────┐        │
│ MARS (giant, behind)     │  planet  │        │  name parallaxes slower than the planet,
│                          └──────────┘        │  so the body drifts across its own name
│ copy column, left aligned                    │
│ facts (dl)                                   │
├──────────────────────────────────────────────┤
│ 1.52 AU   12 min 40 s of light   ●──•──•──•  │  fixed instrument + log-scale track
└──────────────────────────────────────────────┘
```

Planets alternate sides; text is always left aligned. On mobile the body sits above the copy.

## Principles

- Distances are honest, sizes are not. Say so on the page.
- Motion answers the scroll: parallax depth, star streaks scale with scroll speed (a "warp"
  when you jump home). No ambient fade-ins on sections.
- `prefers-reduced-motion`: no parallax, no warp, no orbits; the readout still updates.
- One page-load moment only: the Sun receding as you leave it.

## Assets

All imagery generated locally with ComfyUI (Z-Image Turbo) on black, then keyed to alpha
(`tools/key_black.py`) and saved as WebP.
