/* Heliopause — scroll is travel.
 * One rAF loop drives: star field (with warp streaks), parallax layers,
 * the receding Sun, the distance readout and the colour-temperature accent. */
(() => {
  "use strict";

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  // ?motion forces the animated version (handy for testing on reduced-motion machines)
  const forceMotion = new URLSearchParams(location.search).has("motion");
  const reduced = () => !forceMotion && reduceMotion.matches;
  const root = document.documentElement;
  const AU_KM = 149597870.7;
  const LIGHT_S_PER_AU = 499.005;

  /* ---------- colour of sunlight by distance (log AU → rgb) ---------- */
  const tempStops = [
    [0.00465, [255, 179, 71]],   // photosphere gold
    [0.39,    [255, 196, 112]],
    [1,       [255, 226, 176]],  // daylight
    [5.2,     [236, 232, 222]],
    [19,      [176, 204, 255]],
    [172,     [127, 168, 255]],  // ice
  ];
  function tempAt(au) {
    const l = Math.log10(au);
    for (let i = 1; i < tempStops.length; i++) {
      const [a0, c0] = tempStops[i - 1], [a1, c1] = tempStops[i];
      const l0 = Math.log10(a0), l1 = Math.log10(a1);
      if (l <= l1 || i === tempStops.length - 1) {
        const t = Math.min(1, Math.max(0, (l - l0) / (l1 - l0)));
        return c0.map((v, k) => Math.round(v + (c1[k] - v) * t));
      }
    }
    return tempStops[0][1];
  }

  /* ---------- formatting ---------- */
  const nf0 = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
  function fmtAU(au) {
    if (au < 0.1) return au.toFixed(3);
    if (au < 10) return au.toFixed(2);
    return au.toFixed(1);
  }
  function fmtKm(au) {
    const km = au * AU_KM;
    if (km < 1e6) return nf0.format(Math.round(km / 1000) * 1000) + " km";
    if (km < 1e9) return nf0.format(km / 1e6) + " million km";
    return (km / 1e9).toFixed(km < 1e10 ? 2 : 1) + " billion km";
  }
  function fmtLight(au) {
    const s = au * LIGHT_S_PER_AU;
    if (s < 60) return s.toFixed(1) + " seconds";
    if (s < 3600) {
      const m = Math.floor(s / 60), r = Math.round(s % 60);
      return `${m} min ${r} s`;
    }
    const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
    return `${h} h ${m} min`;
  }

  /* ---------- DOM ---------- */
  const stops = [...document.querySelectorAll(".stop[data-au]")];
  const $au = document.getElementById("au");
  const $km = document.getElementById("km");
  const $light = document.getElementById("light");
  const $probe = document.getElementById("probe");
  const $ticks = document.getElementById("ticks");
  const $sun = document.querySelector(".sun");
  const $glow = document.querySelector(".sun-glow");
  const $nebula = document.querySelector(".nebula");

  /* track: log scale from the Sun's surface to Voyager */
  const TRACK_MIN = Math.log10(0.25), TRACK_MAX = Math.log10(180);
  const trackX = au => Math.min(1, Math.max(0, (Math.log10(Math.max(au, 0.25)) - TRACK_MIN) / (TRACK_MAX - TRACK_MIN)));

  const minor = new Set(["mercury", "venus", "mars", "belt", "saturn", "uranus", "kuiper"]);
  stops.filter(s => s.id !== "end").forEach(s => {
    const li = document.createElement("li");
    if (minor.has(s.id)) li.className = "is-minor";
    li.style.left = (trackX(+s.dataset.au) * 100) + "%";
    const a = document.createElement("a");
    a.href = "#" + s.id;
    a.innerHTML = `<span>${s.dataset.name}</span>`;
    a.setAttribute("aria-label", `${s.dataset.name}, ${s.dataset.au} AU`);
    li.appendChild(a);
    $ticks.appendChild(li);
    s._tick = a;
  });

  /* ---------- asteroid field ---------- */
  const field = document.querySelector(".asteroids");
  const rand = mulberry32(7);
  const sprites = ["asteroid-1", "asteroid-2", "asteroid-3"];
  for (let i = 0; i < 26; i++) {
    const depth = 0.08 + rand() * 1.15;         // >1 = in front of the copy
    const img = new Image();
    img.src = `assets/${sprites[i % 3]}.webp`;
    img.alt = "";
    img.loading = "lazy";
    img.className = "asteroid";
    img.dataset.depth = depth.toFixed(2);
    img.dataset.spin = ((rand() - .5) * 60).toFixed(1);
    const size = 3 + depth * depth * 16;          // vw: near = big
    img.style.width = size + "vw";
    img.style.left = (rand() * 104 - 6) + "%";
    img.style.top = (rand() * 90 + 2) + "%";
    img.style.zIndex = depth > 1 ? 3 : 1;
    if (depth > 1) img.style.filter = "blur(3px) brightness(.8)";
    else if (depth < .35) img.style.filter = `brightness(${.45 + depth})`;
    field.appendChild(img);
  }
  function mulberry32(a) {
    return () => {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ---------- layout cache ---------- */
  let vh = innerHeight, vw = innerWidth;
  let layers = [];
  let anchors = [];   // [scrollY at which stop is centred, au]

  function measure() {
    vh = innerHeight; vw = innerWidth;
    const sy = scrollY;
    const k = vw < 760 ? 0.5 : 1;   // gentler depth on phones, where bodies sit near their copy
    layers = [...document.querySelectorAll("[data-depth]")].map(el => {
      const sec = el.closest(".stop");
      const r = sec.getBoundingClientRect();
      return {
        el,
        depth: +el.dataset.depth * k,
        spin: +(el.dataset.spin || 0),
        top: r.top + sy,
        h: r.height,
      };
    });
    anchors = stops.map(s => {
      const r = s.getBoundingClientRect();
      const centre = r.top + sy + r.height / 2 - vh / 2;
      return [s.id === "sun" ? 0 : centre, +s.dataset.au, s];
    });
    resizeStars();
  }

  /* scrollY → AU, log-interpolated between stop centres */
  function auAt(y) {
    if (y <= anchors[0][0]) return anchors[0][1];
    for (let i = 1; i < anchors.length; i++) {
      const [y0, a0] = anchors[i - 1], [y1, a1] = anchors[i];
      if (y <= y1) {
        const t = (y - y0) / (y1 - y0);
        return Math.pow(10, Math.log10(a0) + (Math.log10(a1) - Math.log10(a0)) * t);
      }
    }
    return anchors[anchors.length - 1][1];
  }

  /* ---------- star field ---------- */
  const canvas = document.getElementById("stars");
  const ctx = canvas.getContext("2d");
  let dpr = 1;
  const starLayers = [
    { n: 260, speed: 0.04, r: 0.55, a: 0.55 },
    { n: 130, speed: 0.12, r: 0.9,  a: 0.75 },
    { n: 45,  speed: 0.32, r: 1.45, a: 0.95 },
  ];
  const tints = ["255,255,255", "255,236,214", "214,228,255", "255,214,180", "190,210,255"];
  starLayers.forEach(L => {
    L.stars = Array.from({ length: L.n }, () => ({
      x: Math.random(), y: Math.random(),
      tw: Math.random() * Math.PI * 2,
      f: .6 + Math.random() * 1.8,
      c: tints[(Math.random() * tints.length) | 0],
      s: .6 + Math.random() * .8,
    }));
  });

  function resizeStars() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = vw * dpr;
    canvas.height = vh * dpr;
  }

  function drawStars(y, vel, t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    ctx.lineCap = "round";
    for (const L of starLayers) {
      const off = y * L.speed;
      const streak = Math.max(-vh * .5, Math.min(vh * .5, vel * L.speed * 5));
      for (const s of L.stars) {
        const px = s.x * vw;
        let py = (s.y * vh - off) % vh;
        if (py < 0) py += vh;
        const tw = reduced() ? 1 : .72 + .28 * Math.sin(t * .001 * s.f + s.tw);
        const r = L.r * s.s;
        ctx.globalAlpha = L.a * tw;
        if (Math.abs(streak) > 1.5) {
          ctx.strokeStyle = `rgb(${s.c})`;
          ctx.lineWidth = r * 1.6;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px, py + streak);
          ctx.stroke();
        } else {
          ctx.fillStyle = `rgb(${s.c})`;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- main loop ---------- */
  let lastY = scrollY, vel = 0, lastAU = -1, activeStop = null;

  function frame(t) {
    const y = scrollY;
    const still = reduced();
    vel += ((y - lastY) - vel) * 0.25;   // smoothed px/frame
    lastY = y;

    drawStars(y, still ? 0 : vel, t);

    if (!still) {
      // parallax: offset from the section's centre, scaled by depth
      const mid = y + vh / 2;
      for (const L of layers) {
        if (L.top > y + vh * 1.6 || L.top + L.h < y - vh * .6) continue;
        const d = (mid - (L.top + L.h / 2)) * L.depth;
        const rot = L.spin ? ` rotate(${((mid - L.top) / vh) * L.spin}deg)` : "";
        L.el.style.transform = `translate3d(0, ${(-d).toFixed(1)}px, 0)${rot}`;
      }

      // the Sun recedes
      if (y < vh * 2) {
        const p = Math.min(1, y / (vh * 1.4));
        const s = 1 - p * .72;
        $sun.style.transform = `translate3d(0, ${(y * .55).toFixed(1)}px, 0) scale(${s.toFixed(3)})`;
        $sun.style.opacity = (1 - p * .55).toFixed(3);
        $glow.style.transform = `translate3d(0, ${(y * .55).toFixed(1)}px, 0) scale(${s.toFixed(3)})`;
      }

      $nebula.style.transform = `translate3d(0, ${(-y * .015).toFixed(1)}px, 0)`;
    }

    // readout + accent temperature
    const au = auAt(y);
    if (Math.abs(au - lastAU) / au > 0.0005) {
      lastAU = au;
      $au.textContent = fmtAU(au);
      $km.textContent = fmtKm(Math.max(au, 0.00465));
      $light.textContent = fmtLight(au);
      $probe.style.left = (trackX(au) * 100) + "%";
      root.style.setProperty("--temp", `rgb(${tempAt(au).join(",")})`);
    }

    // which stop is in view
    let current = anchors[0][2];
    for (const [ay, , s] of anchors) if (y >= ay - vh * .5) current = s;
    if (current !== activeStop) {
      activeStop?._tick?.removeAttribute("aria-current");
      current._tick?.setAttribute("aria-current", "true");
      activeStop = current;
    }

    requestAnimationFrame(frame);
  }

  /* reduced motion: clear transforms we may have set */
  reduceMotion.addEventListener("change", () => {
    if (reduced()) {
      layers.forEach(L => (L.el.style.transform = ""));
      $sun.style.transform = $glow.style.transform = $nebula.style.transform = "";
      $sun.style.opacity = "";
    }
  });

  /* ---------- navigation ---------- */
  function travelTo(target) {
    const r = target.getBoundingClientRect();
    const top = target.id === "sun" ? 0 : scrollY + r.top + r.height / 2 - vh / 2;
    if (reduced()) { scrollTo(0, top); return; }
    fly(top);
  }

  /* an eased flight, long enough for the star streaks to read as a warp.
     Any wheel, touch or key input hands control straight back. */
  let flight = 0;
  function fly(to) {
    const from = scrollY, dist = to - from;
    const dur = Math.min(2600, 500 + Math.abs(dist) / vh * 90);
    const t0 = performance.now(), id = ++flight;
    const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    (function step(now) {
      if (id !== flight) return;
      const t = Math.min(1, (now - t0) / dur);
      scrollTo(0, from + dist * ease(t));
      if (t < 1) requestAnimationFrame(step);
    })(t0);
  }
  ["wheel", "touchstart", "keydown"].forEach(ev =>
    addEventListener(ev, () => { flight++; }, { passive: true }));

  document.addEventListener("click", e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const target = document.querySelector(a.getAttribute("href"));
    if (!target || !target.classList.contains("stop")) return;
    e.preventDefault();
    travelTo(target);
    history.replaceState(null, "", a.getAttribute("href"));
  });

  document.querySelector(".home").addEventListener("click", () => {
    travelTo(document.getElementById("sun"));
    document.querySelector(".wordmark").focus({ preventScroll: true });
  });

  /* ---------- go ---------- */
  addEventListener("resize", measure);
  addEventListener("load", measure);
  measure();
  requestAnimationFrame(frame);
})();
