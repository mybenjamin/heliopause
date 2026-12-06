# Heliopause

A scroll-driven parallax trip from the surface of the Sun to Voyager 1.
Static site: no build step, no dependencies.

**Live site:** https://mybenjamin.github.io/heliopause/

## Run it

```sh
npx http-server -p 5173 -c-1
```

Then open http://localhost:5173. Add `?motion` to force the animated version
on a machine with reduced motion turned on.

## What's in it

- **Scroll is travel.** A fixed instrument reads distance from the Sun in AU and km,
  plus how long sunlight takes to reach you, log-interpolated between real distances.
- **Colour temperature.** The accent colour (`--temp`) shifts from photosphere gold to
  ice blue as you move outward.
- **Parallax.** Giant names sit behind each body and drift slower; bodies move faster;
  the asteroid belt is 26 sprites on depths from far-and-dim to blurred-in-front.
- **Star field.** Three canvas layers at different speeds. Scroll velocity stretches
  stars into streaks, so "Return to the Sun" plays as a warp.
- **Earth's neighbourhood.** Satellites and a station orbit Earth; the Moon floats on
  its own layer.
- **Jump track.** The log-scale track doubles as navigation.
- **Accessible.** Reduced motion turns off parallax, warp and orbits; the readout still
  works. Keyboard focus is visible, and there's a skip link.

## Files

```
index.html          content, one <section class="stop"> per body
css/style.css       tokens and layout
js/main.js          rAF loop: stars, parallax, readout, warp flight
assets/*.webp       sprites, generated with ComfyUI and keyed to alpha
tools/key_black.py  turns renders on black into trimmed transparent WebP
DESIGN.md           design direction and tokens
```

## Regenerating art

Images were generated locally with ComfyUI (Z-Image Turbo), each prompted
"isolated on pure black background". Put new PNGs in `assets/raw/` (git-ignored)
named like the WebP files, then:

```sh
python tools/key_black.py assets/raw assets
```

Needs Pillow and NumPy.
