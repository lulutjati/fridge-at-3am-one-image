// One Image: The Fridge at 3 A.M.
// Deterministic, dependency-free PNG renderer (Node 22).
// The gag: the fridge food is caught mid-poker-game at 3 a.m. —
// every player freezes and stares straight at whoever opened the door.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const S = 2;                 // supersampling factor for smooth edges
const W = 1024, H = 1024;    // final size (gate: at most 1024x1024)
const w = W * S, h = H * S;
const px = new Uint8Array(w * h * 3);

type C = [number, number, number];
const hex = (s: string): C => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];

function blend(x: number, y: number, c: C, a: number) {
  if (x < 0 || y < 0 || x >= w || y >= h) return;
  const i = (y * w + x) * 3;
  px[i] = px[i] + (c[0] - px[i]) * a;
  px[i + 1] = px[i + 1] + (c[1] - px[i + 1]) * a;
  px[i + 2] = px[i + 2] + (c[2] - px[i + 2]) * a;
}
// All drawing helpers take final-image coordinates and scale internally.
function rect(x: number, y: number, rw: number, rh: number, c: C, a = 1) {
  for (let j = Math.floor(y * S); j < (y + rh) * S; j++)
    for (let i = Math.floor(x * S); i < (x + rw) * S; i++) blend(i, j, c, a);
}
function rrect(x: number, y: number, rw: number, rh: number, r: number, c: C, a = 1) {
  for (let j = Math.floor(y * S); j < (y + rh) * S; j++)
    for (let i = Math.floor(x * S); i < (x + rw) * S; i++) {
      const cx = Math.max(x + r, Math.min(x + rw - r, i / S));
      const cy = Math.max(y + r, Math.min(y + rh - r, j / S));
      const dx = i / S - cx, dy = j / S - cy;
      if (dx * dx + dy * dy <= r * r) blend(i, j, c, a);
    }
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: C, a = 1) {
  for (let j = Math.floor((cy - ry) * S); j < (cy + ry) * S; j++)
    for (let i = Math.floor((cx - rx) * S); i < (cx + rx) * S; i++) {
      const dx = (i / S - cx) / rx, dy = (j / S - cy) / ry;
      if (dx * dx + dy * dy <= 1) blend(i, j, c, a);
    }
}
const circle = (cx: number, cy: number, r: number, c: C, a = 1) => ellipse(cx, cy, r, r, c, a);
function poly(pts: [number, number][], c: C, a = 1) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  for (let j = Math.floor(y0 * S); j < y1 * S; j++)
    for (let i = Math.floor(x0 * S); i < x1 * S; i++) {
      const X = i / S, Y = j / S;
      let inside = false;
      for (let k = 0, m = pts.length - 1; k < pts.length; m = k++) {
        const [xk, yk] = pts[k], [xm, ym] = pts[m];
        if ((yk > Y) !== (ym > Y) && X < ((xm - xk) * (Y - yk)) / (ym - yk) + xk) inside = !inside;
      }
      if (inside) blend(i, j, c, a);
    }
}
function line(x1: number, y1: number, x2: number, y2: number, thick: number, c: C, a = 1) {
  const r = thick / 2, len2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
  const x0 = Math.min(x1, x2) - r, x3 = Math.max(x1, x2) + r;
  const y0 = Math.min(y1, y2) - r, y3 = Math.max(y1, y2) + r;
  for (let j = Math.floor(y0 * S); j < y3 * S; j++)
    for (let i = Math.floor(x0 * S); i < x3 * S; i++) {
      const X = i / S, Y = j / S;
      let t = len2 ? ((X - x1) * (x2 - x1) + (Y - y1) * (y2 - y1)) / len2 : 0;
      t = Math.max(0, Math.min(1, t));
      const dx = X - (x1 + t * (x2 - x1)), dy = Y - (y1 + t * (y2 - y1));
      if (dx * dx + dy * dy <= r * r) blend(i, j, c, a);
    }
}
function ring(cx: number, cy: number, r: number, thick: number, c: C, a = 1) {
  for (let j = Math.floor((cy - r - thick) * S); j < (cy + r + thick) * S; j++)
    for (let i = Math.floor((cx - r - thick) * S); i < (cx + r + thick) * S; i++) {
      const d = Math.hypot(i / S - cx, j / S - cy);
      if (Math.abs(d - r) <= thick / 2) blend(i, j, c, a);
    }
}
// Rotated rectangle (for playing cards), centred at cx,cy.
function card(cx: number, cy: number, cw: number, ch: number, ang: number, face: C, pip: C) {
  const cos = Math.cos(ang), sin = Math.sin(ang);
  const pts: [number, number][] = [[-cw / 2, -ch / 2], [cw / 2, -ch / 2], [cw / 2, ch / 2], [-cw / 2, ch / 2]]
    .map(([dx, dy]) => [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos]);
  poly(pts, hex("#2b2440"), 0.25); // soft shadow offset handled by caller order
  poly(pts, face);
  circle(cx, cy, cw * 0.16, pip);
  circle(cx - cw * 0.28 * cos, cy - cw * 0.28 * sin, cw * 0.09, pip);
  circle(cx + cw * 0.28 * cos, cy + cw * 0.28 * sin, cw * 0.09, pip);
}
// Wide guilty eyes staring at the viewer + a small "o" mouth.
function face(cx: number, cy: number, eyeGap: number, eyeR: number, mouthY: number, brow = hex("#33272a")) {
  for (const s of [-1, 1]) {
    circle(cx + s * eyeGap, cy, eyeR, hex("#ffffff"));
    ring(cx + s * eyeGap, cy, eyeR, 3, hex("#cbb9a8"), 0.7); // keeps white eyes readable on milk/egg
    circle(cx + s * eyeGap, cy + eyeR * 0.12, eyeR * 0.52, hex("#1d1a26"));
    circle(cx + s * eyeGap + eyeR * 0.18, cy - eyeR * 0.18, eyeR * 0.17, hex("#ffffff"));
    line(cx + s * eyeGap - eyeR * 0.95, cy - eyeR * 1.7, cx + s * eyeGap, cy - eyeR * 2.15, eyeR * 0.34, brow);
    line(cx + s * eyeGap, cy - eyeR * 2.15, cx + s * eyeGap + eyeR * 0.95, cy - eyeR * 1.7, eyeR * 0.34, brow);
  }
  ellipse(cx, mouthY, eyeR * 0.52, eyeR * 0.68, hex("#5b2a2a"));
  ellipse(cx, mouthY + eyeR * 0.28, eyeR * 0.34, eyeR * 0.3, hex("#c96f6f"));
}
function sweat(x: number, y: number, r: number) {
  poly([[x, y - r * 1.7], [x - r * 0.85, y + r * 0.35], [x + r * 0.85, y + r * 0.35]], hex("#7fd4ff"));
  circle(x, y + r * 0.35, r * 0.85, hex("#7fd4ff"));
  circle(x - r * 0.3, y + r * 0.15, r * 0.28, hex("#e8f9ff"));
}
function chips(x: number, y: number, n: number, c: C) {
  for (let i = 0; i < n; i++) {
    ellipse(x, y - i * 11, 30, 11, hex("#241d33"), 0.35);
    ellipse(x, y - i * 11 - 3, 30, 11, c);
    ellipse(x, y - i * 11 - 5, 19, 6.5, hex("#ffffff"), 0.85);
    ellipse(x, y - i * 11 - 5, 11, 4, c);
  }
}

// ---------- palette ----------
const NAVY = hex("#141b38"), NAVY2 = hex("#1d2750");
const FRAME = hex("#9fb6c9"), FRAME_D = hex("#6e8aa3");
const GLOW = hex("#fdf3d8"), GLOW2 = hex("#f7e3ae"), SHELF = hex("#d9e6ee");
const INK = hex("#33272a");

// ---------- kitchen darkness around the fridge ----------
rect(0, 0, W, H, NAVY);
for (let i = 0; i < 90; i++) { // faint stars / dust in the dark kitchen
  const x = (i * 173) % W, y = (i * 291) % H;
  circle(x, y, 2.2, hex("#8fa3d9"), 0.35);
}
ellipse(512, 990, 470, 60, hex("#0b1026"), 0.8);

// ---------- fridge body ----------
rrect(62, 34, 900, 956, 46, FRAME_D);
rrect(78, 50, 868, 924, 38, FRAME);
rrect(112, 84, 800, 856, 26, GLOW2);
rrect(128, 100, 768, 824, 20, GLOW);
// warm light wash from the top bulb
poly([[430, 108], [594, 108], [880, 924], [144, 924]], hex("#fff7cf"), 0.35);
rrect(452, 96, 120, 22, 11, hex("#fff3b0"), 0.9);

// top shelf: sleepy jars in the back, dim so the poker game owns the frame
rect(128, 252, 768, 14, SHELF);
rect(128, 266, 768, 6, hex("#b9cdd9"));
const jarCols = ["#c96f6f", "#7fae7a", "#d9a441", "#8a7fc9", "#5f9ea8"];
[196, 318, 640, 762].forEach((x, i) => {
  rrect(x - 42, 158, 84, 94, 14, hex(jarCols[i]), 0.75);
  rrect(x - 34, 140, 68, 24, 8, hex("#8a93a3"), 0.9);
  line(x - 22, 196, x - 4, 196, 6, INK, 0.55);   // closed sleepy eyes
  line(x + 4, 196, x + 22, 196, 6, INK, 0.55);
  ellipse(x, 222, 9, 6, INK, 0.45);
});
// wall clock inside, hands on 3:00 — the whole alibi, no text needed
circle(512, 196, 56, hex("#ffffff"));
ring(512, 196, 56, 10, hex("#e4572e"));
for (let k = 0; k < 12; k++) {
  const a = (k / 12) * Math.PI * 2;
  circle(512 + Math.sin(a) * 44, 196 - Math.cos(a) * 44, k % 3 === 0 ? 5 : 3, INK);
}
line(512, 196, 512, 158, 9, INK);        // minute hand straight up
line(512, 196, 544, 196, 11, INK);       // hour hand on 3
circle(512, 196, 8, hex("#e4572e"));

// side shelves hint (crisper glow at the bottom)
rect(128, 852, 768, 72, hex("#cfe4d8"), 0.8);
rect(128, 852, 768, 10, SHELF);

// ---------- players behind the table ----------
// MILK CARTON, centre back, the dealer — caught with the deck
(function milk() {
  const cx = 512;
  poly([[cx - 88, 560], [cx - 88, 372], [cx - 34, 300], [cx + 34, 300], [cx + 88, 372], [cx + 88, 560]], hex("#ffffff"));
  poly([[cx - 88, 372], [cx - 34, 300], [cx + 34, 300], [cx + 88, 372]], hex("#dceefb"));
  line(cx - 34, 300, cx + 34, 300, 10, hex("#4a90d9"));
  rect(cx - 88, 486, 176, 74, hex("#4a90d9"));
  ellipse(cx - 46, 522, 26, 17, hex("#ffffff"), 0.9);  // cow spots on the label
  ellipse(cx + 42, 534, 20, 13, hex("#ffffff"), 0.9);
  ellipse(cx + 4, 508, 15, 10, hex("#ffffff"), 0.9);
  face(cx, 424, 34, 19, 472);
  ellipse(cx - 62, 462, 15, 9, hex("#ffb3b3"), 0.8);
  ellipse(cx + 62, 462, 15, 9, hex("#ffb3b3"), 0.8);
  sweat(cx + 104, 356, 15);
  // arms reaching to the table, holding two cards face-down toward us
  line(cx - 84, 500, cx - 146, 566, 26, hex("#ffffff"));
  line(cx + 84, 500, cx + 146, 566, 26, hex("#ffffff"));
  card(cx - 158, 578, 62, 86, -0.35, hex("#e4572e"), hex("#ffffff"));
  card(cx + 158, 578, 62, 86, 0.35, hex("#e4572e"), hex("#ffffff"));
})();

// PIZZA SLICE, left — pepperoni, cheese drip, very guilty
(function pizza() {
  poly([[150, 330], [372, 330], [262, 640]], hex("#f6c453"));            // cheese
  poly([[150, 330], [372, 330], [372, 376], [150, 376]], hex("#e08a3c")); // crust band
  ellipse(261, 330, 118, 34, hex("#f0a04b"));
  ellipse(261, 322, 118, 30, hex("#e08a3c"));
  for (const [x, y, r] of [[186, 424, 20], [338, 424, 20], [292, 572, 17], [222, 566, 14]] as const) {
    circle(x, y, r, hex("#c0392b"));
    circle(x - r * 0.3, y - r * 0.3, r * 0.32, hex("#e0665a"));
  }
  ellipse(238, 600, 13, 30, hex("#f6c453"));  // cheese drip off the tip
  circle(238, 630, 13, hex("#f6c453"));
  face(262, 462, 32, 18, 508);
  sweat(150, 408, 14);
  line(196, 540, 128, 612, 24, hex("#f6c453"));
  line(330, 540, 392, 606, 24, hex("#f6c453"));
  card(118, 626, 58, 80, -0.5, hex("#ffffff"), hex("#c0392b"));
  card(408, 596, 58, 80, 0.45, hex("#ffffff"), hex("#1d1a26"));
})();

// CHEESE WEDGE, right — holes, rind, equally guilty
(function cheese() {
  poly([[660, 640], [884, 640], [884, 360]], hex("#ffd23f"));
  poly([[884, 360], [884, 640], [842, 640], [842, 408]], hex("#f0a04b")); // rind
  for (const [x, y, r] of [[818, 430, 22], [712, 596, 18], [826, 592, 14]] as const)
    ellipse(x, y, r, r * 0.82, hex("#e8b62a"));
  face(782, 516, 32, 18, 562);
  sweat(892, 330, 14);
  line(716, 592, 648, 640, 24, hex("#ffd23f"));
  card(632, 618, 58, 80, -0.4, hex("#ffffff"), hex("#c0392b"));
  card(694, 634, 58, 80, 0.15, hex("#ffffff"), hex("#1d1a26"));
})();

// ---------- poker table ----------
ellipse(512, 884, 330, 42, hex("#000000"), 0.18);            // floor shadow
poly([[452, 800], [572, 800], [606, 908], [418, 908]], hex("#7a4a2b")); // pedestal
ellipse(512, 912, 150, 24, hex("#5d3820"));
ellipse(512, 742, 392, 128, hex("#5d3820"));                 // rim
ellipse(512, 730, 392, 128, hex("#8a5a33"));
ellipse(512, 724, 356, 108, hex("#1e7a4f"));                 // felt
ellipse(512, 724, 356, 108, hex("#24915e"), 0.55);
// community cards face-up in the middle
card(424, 716, 56, 78, -0.14, hex("#ffffff"), hex("#c0392b"));
card(488, 708, 56, 78, 0.05, hex("#ffffff"), hex("#1d1a26"));
card(552, 716, 56, 78, 0.18, hex("#ffffff"), hex("#c0392b"));
// chip stacks + a scattered pot
chips(300, 748, 5, hex("#e4572e"));
chips(368, 782, 3, hex("#4a90d9"));
chips(724, 748, 6, hex("#4a90d9"));
chips(656, 786, 4, hex("#e4572e"));
chips(512, 792, 3, hex("#ffd23f"));
for (const [x, y, c] of [[452, 782, "#e4572e"], [580, 776, "#4a90d9"], [612, 796, "#ffd23f"], [420, 800, "#ffd23f"]] as const) {
  ellipse(x, y, 26, 10, hex(c));
  ellipse(x, y - 2, 15, 5.5, hex("#ffffff"), 0.85);
}
// tiny pretzel snack bowl — someone brought snacks to poker night
ellipse(512, 672, 58, 15, hex("#dceefb"));
ellipse(512, 666, 58, 13, hex("#ffffff"));
for (const dx of [-28, 0, 28]) ring(512 + dx, 654, 12, 7, hex("#c98a4b"));

// ---------- front-row players, backs partly to us, heads turned ----------
// EGG, front left, wearing a green visor like a serious gambler
(function egg() {
  ellipse(196, 842, 86, 104, hex("#ffffff"));
  ellipse(196, 856, 86, 90, hex("#fdf6e8"));
  poly([[116, 788], [276, 788], [250, 752], [142, 752]], hex("#1e7a4f")); // visor
  ellipse(196, 792, 96, 16, hex("#24915e"));
  face(196, 846, 30, 17, 890);
  sweat(292, 800, 13);
  line(258, 872, 330, 806, 22, hex("#ffffff"));
  card(344, 792, 54, 74, 0.5, hex("#ffffff"), hex("#c0392b"));
})();

// CARROT, front right, leafy hair standing on end
(function carrot() {
  for (const [dx, tilt] of [[-38, -0.5], [0, 0], [38, 0.5]] as const)
    poly([[828 + dx, 742], [828 + dx + tilt * 60, 648], [828 + dx + 26, 742]], hex("#3fae5a"));
  poly([[756, 742], [900, 742], [828, 952]], hex("#f07f2e"));
  line(786, 806, 838, 806, 9, hex("#d96a1e"));
  line(800, 880, 848, 880, 9, hex("#d96a1e"));
  face(828, 800, 30, 17, 844);
  sweat(716, 706, 13);
  line(774, 846, 700, 800, 22, hex("#f07f2e"));
  card(686, 788, 54, 74, -0.5, hex("#ffffff"), hex("#1d1a26"));
})();

// fridge frame highlight + door edge on the left, as if just opened
rrect(78, 50, 26, 924, 13, hex("#ffffff"), 0.35);
rect(896, 84, 8, 856, hex("#ffffff"), 0.25);

// ---------- downscale 2x (box filter) ----------
const out = new Uint8Array(W * H * 3);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < S; dy++)
      for (let dx = 0; dx < S; dx++) {
        const i = ((y * S + dy) * w + x * S + dx) * 3;
        r += px[i]; g += px[i + 1]; b += px[i + 2];
      }
    const o = (y * W + x) * 3, n = S * S;
    out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n;
  }

// ---------- PNG encoder (filter 0 rows, zlib deflate) ----------
const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf: Uint8Array): number {
  let c = -1;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type: string, data: Uint8Array): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit truecolour RGB
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) out.subarray(y * W * 3, (y + 1) * W * 3).forEach((v, i) => { raw[y * (1 + W * 3) + 1 + i] = v; });
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", new Uint8Array(0)),
]);

const target = process.env.OUTPUT_PNG || "/output/entry.png";
try {
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, png);
  console.log(`wrote ${target} (${W}x${H}, ${png.length} bytes)`);
} catch {
  mkdirSync("out", { recursive: true });
  writeFileSync("out/entry.png", png);
  console.log(`wrote out/entry.png (${W}x${H}, ${png.length} bytes)`);
}
