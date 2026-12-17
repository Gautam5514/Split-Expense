/**
 * Dotted world globe, pure Canvas2D, no dependencies.
 *
 * The land map is real coastline data (Natural Earth, public domain) sampled
 * on an even grid and packed one bit per dot, so nothing is computed from
 * polygons in the browser. The sphere itself is CSS (see Globe.jsx) and is
 * painted once; this canvas only redraws dots, routes and labels.
 *
 * Colours are PRE-INVERT: html.landing-light flips them to indigo on paper.
 */
const D2R = Math.PI / 180;
const TAU = Math.PI * 2;

/* Land mask grid: 89 rows from 57°S, 1.6° apart. Change only with the mask. */
const STEP = 1.6;
const ROWS = 89;
const LAT0 = -57;
const LAND_MASK =
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAFAAAAAAAAAAAAAAAAAAAAAAGAAAAAAAAAAAAAAAAAAAAADAAAAAAAAAAAAAAAAgAAAAAAHAAAAAAAACAAAAAAAAAAAAAAAAcAAAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAADAAAAAAAAAcAAAAAAAAAAAAAAAAQAAAAAAAAPABAAAAAAAAAAAAAAACIAAAAAAAAHgAAAAAAAAAAAAAAAAMgAAAAAAAAIAPAAAAAAAAAAAAAAAAAMAAAAAAAADAPwAAAAAAAAAAAAAAgA8AAQAAAAAAAP4BAAAAAAAAAAAAAADgAwAAAAAAAAAA/wMAAACAAAAAAAAABuAHAAAAAAAAAAD4HwAAAAB8AAAAAADgg/8AAAAAAAAAAAD+BwAAAAB+AAAAAADg//8BAAAAAAAAAAD8HwAAAAD8AQAAAACA//8PAAAAAAAAAADA/wMAAADAfwAAAAAA8P//AQAAAAAAAAAA4P8BAAAA4H8AAAAAAPD//wMAAAAAAAAAAID/DwAAAID/AwMAAACA//8fAAAAAAAAAAAA8P8DAAAA8P9gAAAAAOD//wMAAAAAAAAAAAD4/w8AAADw/2AAAAAAwP//AwAAAAAAAAAAAPD/PwAAAOD/gwMAAAAA+P8fAAAAAAAAAAAAAP//AwAAAP5/cAAAAAAA/P8AAAAAAAAAAAAA8P//AAAAgP9/HAAAAAAA/ncAAAAAAAAAAAAA/P//AAAAgP//MAAAAAAA+GMAAAAAAAAAAAAA+P//AwAAAP7/gwAAAAAAAA8BAAAAAAAAAAAAwP//PwAAAOD/PwAAAAAAAMABAAAAAAAAAAAAAPz//wcAAAD8/wMAAAAAAAAAAAAAAAAAAAAAAMD///8BAACA/38AAAAAAAAQQAYAAAAAAAAAAADw////AAAAwP8/AAAAAAAHAPABAAAAAAAAAAAA+P//fwAAAOD/HwAAAAAAAAD4JgAAAAAAAAAAAPz//x8AAADw/z8AAAAAYIAAfgAAAAAAAAAAAADw/78HAAAA8P9/AAAAAOA8AxgIAAAAAAAAAAAg8P+/AQAAAPD//wEAAABg+AYKAAAAAAAAAAAAAOD//wAAAADA//8HAAAA4PCZAAAAAAAAAAAAAACA//8BAAAAgP//HwAAAEDBAwAAAAAAAAAAAAAAAP7/AwAAAID//38AAABAAgcAAAAAAAAAAAAAAAD8/wEAAPDj////AAAAIAMMAAAAAAAAAAAAAAAA/h8AAAD8/////wAACIAAQAAAAAAAAAAAAAAAcP4DAAAA/////38AgAIgACAAAAAAAAAAAAAAAIJdAAAA4P////8fADAAQEAAAAAAAAAAAAAAAGAAAAAAAP7///8PAAAHQB5QAAAAAAAAAAAAAIAHAAAAAPj///9/AQA4APoAASAAAAAAAAAAAAAfAAAAAOD/////PgDwAPwBAQAAAAAAAAAAAOAHAAAAAML///9//ADwAf4BAQAAAAAAAAAAAPwHkgIAAOD///8//wH8gT+AAAAAAAAAAQAAwIcAAAAAAPz////zP4B/+BMAAAAAAAAAAAAAPggCAAAA4P///+//gf7xXwAAAAAAAAAAAAA+gAAAAADg////5//B////AQAAAAAAAAAAgB8AAAAAAPD////9E/j///8CAAAAAAAAAAD6AQQAAAAA////9w//////BwAAAAAAAAAA+gcIAAAAAP7///fn/////wcAAAAAAAAAgP4TAgAAAAD//////P////8AAAAAAAAAAPT/HwAAAAD4//v///////8DAAAAAAAAAPz/PwAAAAD4/wj8//////8wAAAAAAAAwP//DwAAAAD+AcD//////wMCAAAAAACA//8/AAAAAPABwP//////EQYAAAAAAPD//wcAAADwgMj/+f///x9hAAAAAADg//8fAAAA4AGS//H////HIAAAAAAA+P//DwAAAHxE8z//////DgIAAAAAwP//fwAAAPgpDzj/////DwEAAAAA8P//TwAAAHj6wfn/////MQAAAADA//9/AQAA8P3t+f////8AAAAAAPj//w8BAID/f///////AwAAAADw///PAQDg/////////wMAAADA//8/AQAA/P///////wUABADg/3//AQBg////////PwgAAYD///wDAFj+//////8PBgAA8P/fHwCAIvz/////BxwABPj/hw8AgHD//////4EBgMD/Dz4AAMD4/////4EAMPz/wQEAAI//////fwL4///BwADA+//////vgf//DwwDAPf//////+H//9d4OHD///////H//////wcBAAAAwP//////BwYAAADAdyfGD+CB/f+/////////////A/ATfgAg+wcAwAD8AAB8AADA8AdAcAgAQH8IgAAAsB8CAACAPgAAAEwAAAAAAAA=";

/* side: which side of the marker the label sits on */
const PLACES = {
  india: { name: "India", lon: 77.2, lat: 28.6, hub: true },
  uae: { name: "UAE", lon: 55.3, lat: 25.2, side: -1 },
  uk: { name: "UK", lon: -0.1, lat: 51.5, side: -1 },
  france: { name: "France", lon: 2.35, lat: 48.85, dy: 7 },
  russia: { name: "Russia", lon: 37.6, lat: 55.75 },
  usa: { name: "USA", lon: -74, lat: 40.7 },
  brazil: { name: "Brazil", lon: -46.6, lat: -23.5 },
  southAfrica: { name: "South Africa", lon: 28, lat: -26.2 },
  singapore: { name: "Singapore", lon: 103.8, lat: 1.35 },
  japan: { name: "Japan", lon: 139.7, lat: 35.7 },
  australia: { name: "Australia", lon: 151.2, lat: -33.9 },
};
const ROUTES = [
  ["india", "usa"], ["india", "france"], ["india", "japan"],
  ["india", "australia"], ["india", "uae"], ["usa", "uk"],
  ["usa", "brazil"], ["france", "russia"], ["japan", "singapore"],
  ["uae", "southAfrica"],
];

const LAND = "#8288f9";
const ROUTE = "160,166,255";
const INK = "#e7e7ff";
const OCEAN = "#0a0d26";

const TILT = 0.3; // seen from a little above the equator
const SIN_T = Math.sin(TILT);
const COS_T = Math.cos(TILT);
const START_LON = 62; // opens on India, the Gulf, Europe and Africa
const DRIFT = 3.5; // degrees per second
const SCROLL_SPIN = 200; // degrees over the whole section
const SEG = 48; // samples per route
const TAIL = 12; // samples in a route's moving highlight
const TIERS = 6; // dot size/opacity steps from rim to centre

/* Share of the canvas taken by the globe's radius; Globe.jsx uses it too. */
export const RADIUS = 0.42;

/* Unspun vector: spinning and tilting happen in one step while drawing. */
const unit = (lon, lat) => {
  const c = Math.cos(lat * D2R);
  return [c * Math.sin(lon * D2R), Math.sin(lat * D2R), c * Math.cos(lon * D2R)];
};

function decodeLand() {
  const bytes = atob(LAND_MASK);
  const out = [];
  let bit = 0;
  for (let r = 0; r < ROWS; r++) {
    const lat = LAT0 + r * STEP;
    const count = Math.round((360 * Math.cos(lat * D2R)) / STEP);
    for (let i = 0; i < count; i++, bit++) {
      if (bytes.charCodeAt(bit >> 3) & (1 << (bit & 7))) {
        out.push(...unit(-180 + ((i + 0.5) * 360) / count, lat));
      }
    }
  }
  return new Float32Array(out);
}

/* Great-circle route, lifted off the surface in proportion to its length. */
function buildRoute(from, to) {
  const a = unit(from.lon, from.lat);
  const b = unit(to.lon, to.lat);
  const angle = Math.acos(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
  const s = Math.sin(angle);
  const pts = new Float32Array((SEG + 1) * 3);
  for (let k = 0; k <= SEG; k++) {
    const t = k / SEG;
    const lift = 1 + (0.02 + 0.1 * angle) * Math.sin(Math.PI * t);
    const wa = (Math.sin((1 - t) * angle) / s) * lift;
    const wb = (Math.sin(t * angle) / s) * lift;
    for (let j = 0; j < 3; j++) pts[k * 3 + j] = wa * a[j] + wb * b[j];
  }
  return { to, pts, screen: new Float32Array((SEG + 1) * 3) };
}

/**
 * Draws the globe on `canvas` until the returned function is called.
 * getProgress: scroll position through the section, 0 to 1.
 */
export function mountGlobe(canvas, getProgress) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const land = decodeLand();
  const places = Object.values(PLACES).map((p) => ({ ...p, v: unit(p.lon, p.lat) }));
  const routes = ROUTES.map(([a, b]) => buildRoute(PLACES[a], PLACES[b]));
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  let size = 0;
  let c = 0;
  let R = 0;
  let dpr = 1;

  const resize = () => {
    const next = canvas.clientWidth;
    if (!next) return;
    size = next;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvas.height = Math.round(size * dpr);
    c = size / 2;
    R = size * RADIUS;
  };

  const p = [0, 0, 0]; // screen x, screen y, depth (positive faces the viewer)

  const draw = (now, lon) => {
    const sin = Math.sin(lon * D2R);
    const cos = Math.cos(lon * D2R);
    const project = (x, y, z) => {
      const depth = z * cos + x * sin;
      p[0] = c + (x * cos - z * sin) * R;
      p[1] = c - (y * COS_T - depth * SIN_T) * R;
      p[2] = y * SIN_T + depth * COS_T;
    };

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    // Land. The far side is skipped: the sphere is solid.
    // Dots are grouped by depth so the whole map takes one fill per tier.
    const tiers = Array.from({ length: TIERS }, () => new Path2D());
    for (let i = 0; i < land.length; i += 3) {
      project(land[i], land[i + 1], land[i + 2]);
      if (p[2] <= 0.03) continue;
      const t = Math.min(TIERS - 1, (p[2] * TIERS) | 0);
      const r = (R / 378) * (0.95 + (1.15 * (t + 1)) / TIERS);
      tiers[t].moveTo(p[0] + r, p[1]);
      tiers[t].arc(p[0], p[1], r, 0, TAU);
    }
    ctx.fillStyle = LAND;
    tiers.forEach((path, t) => {
      ctx.globalAlpha = 0.2 + (0.75 * (t + 1)) / TIERS;
      ctx.fill(path);
    });
    ctx.globalAlpha = 1;

    // Routes: one faint line for all of them...
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (const { pts, screen } of routes) {
      let pen = false;
      for (let k = 0; k <= SEG; k++) {
        const o = k * 3;
        project(pts[o], pts[o + 1], pts[o + 2]);
        const dx = p[0] - c;
        const dy = p[1] - c;
        // behind the globe only if it is inside the disc as well
        const seen = p[2] > 0 || dx * dx + dy * dy > R * R;
        screen[o] = p[0];
        screen[o + 1] = p[1];
        screen[o + 2] = seen ? 1 : 0;
        if (seen && pen) ctx.lineTo(p[0], p[1]);
        else if (seen) ctx.moveTo(p[0], p[1]);
        pen = seen;
      }
    }
    ctx.strokeStyle = `rgba(${ROUTE},0.42)`;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // ...then a highlight that travels along each and rings its destination.
    const trips = routes.map((_, i) => ((now * 0.22 + i * 0.37) % 1) * 1.5);
    for (let j = 0; j < TAIL; j++) {
      ctx.beginPath();
      routes.forEach(({ screen }, i) => {
        const k = Math.floor(trips[i] * (SEG + TAIL)) - TAIL + j;
        if (k < 0 || k >= SEG) return;
        const o = k * 3;
        if (!screen[o + 2] || !screen[o + 5]) return;
        ctx.moveTo(screen[o], screen[o + 1]);
        ctx.lineTo(screen[o + 3], screen[o + 4]);
      });
      const f = (j + 1) / TAIL;
      ctx.strokeStyle = `rgba(206,203,255,${f})`;
      ctx.lineWidth = 1.2 + 1.8 * f;
      ctx.stroke();
    }

    for (let i = 0; i < routes.length; i++) {
      const ring = (trips[i] - 1) / 0.5;
      if (ring <= 0) continue;
      const { to } = routes[i];
      project(...unit(to.lon, to.lat));
      if (p[2] <= 0.1) continue;
      ctx.strokeStyle = `rgba(${ROUTE},${(1 - ring) * 0.8})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p[0], p[1], 5 + ring * 15, 0, TAU);
      ctx.stroke();
    }

    // Places and their names.
    ctx.textBaseline = "middle";
    for (const m of places) {
      project(m.v[0], m.v[1], m.v[2]);
      if (p[2] <= 0.06) continue;
      const r = m.hub ? 5.5 : 3.6;
      ctx.globalAlpha = Math.min(1, p[2] * 3);
      ctx.fillStyle = OCEAN;
      ctx.beginPath();
      ctx.arc(p[0], p[1], r + 2.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = m.hub ? INK : "#a0a6ff";
      ctx.beginPath();
      ctx.arc(p[0], p[1], r, 0, TAU);
      ctx.fill();

      const fade = Math.min(1, (p[2] - 0.3) * 4);
      if (fade <= 0) continue;
      const side = m.side || 1;
      const x = p[0] + side * (r + 7);
      const y = p[1] + (m.dy || 0);
      ctx.globalAlpha = fade;
      ctx.font = `600 ${m.hub ? 14 : 12}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = side < 0 ? "right" : "left";
      ctx.strokeStyle = OCEAN; // keeps the name clear of the dots behind it
      ctx.lineWidth = 4;
      ctx.strokeText(m.name, x, y);
      ctx.fillStyle = INK;
      ctx.fillText(m.name, x, y);
    }
    ctx.globalAlpha = 1;
  };

  /* Loop: 30fps at rest, full rate while scrolling, nothing at all when the
     globe is off screen. Time-based, so speed never depends on frame rate. */
  let raf = 0;
  let last = 0;
  let clock = 0;
  let scroll = getProgress();

  const lonAt = () => START_LON - clock * DRIFT - scroll * SCROLL_SPIN;

  const frame = (ts) => {
    raf = requestAnimationFrame(frame);
    const target = getProgress();
    const moving = Math.abs(target - scroll) > 0.0002;
    const gap = ts - last;
    if (!moving && gap < 31) return; // just under 2 display frames at 60Hz
    const dt = Math.min(gap, 100) / 1000;
    last = ts;
    clock += dt;
    scroll += (target - scroll) * (1 - Math.exp(-dt * 12));
    draw(clock, lonAt());
  };

  let onScreen = false;
  const sync = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    if (!onScreen) return;
    if (still.matches) draw(1.6, START_LON);
    else raf = requestAnimationFrame(frame);
  };

  const ro = new ResizeObserver(() => {
    resize();
    if (size) draw(still.matches ? 1.6 : clock, still.matches ? START_LON : lonAt());
  });
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    sync();
  });
  io.observe(canvas);
  still.addEventListener("change", sync);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    still.removeEventListener("change", sync);
  };
}
