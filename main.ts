// The Fridge at 3 A.M. — the secret limbo championship.
// A sausage bends under a celery stalk held by the milk and the ketchup,
// while the cheese and the egg cheer it on. One frame, no words.
// Deterministic: flat shapes on a pixel buffer, hand-rolled PNG encoder.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const W = 1024;
const H = 1024;
const buf = new Uint8Array(W * H * 3);

type RGB = [number, number, number];
const hex = (s: string): RGB => [
  parseInt(s.slice(1, 3), 16),
  parseInt(s.slice(3, 5), 16),
  parseInt(s.slice(5, 7), 16),
];

const INK = hex("#1d2b3a"); // outline navy
const NIGHT = hex("#101c2e"); // dark kitchen around the fridge
const WALL = hex("#dff3f7"); // fridge interior
const WALL_D = hex("#bfe3ec");
const SHELF = hex("#8fc3d4");
const GLOW = hex("#fff3b0");

function px(x: number, y: number, c: RGB): void {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}
function blend(x: number, y: number, c: RGB, a: number): void {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = Math.round(buf[i] * (1 - a) + c[0] * a);
  buf[i + 1] = Math.round(buf[i + 1] * (1 - a) + c[1] * a);
  buf[i + 2] = Math.round(buf[i + 2] * (1 - a) + c[2] * a);
}

function rect(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  for (let y = Math.round(y0); y < Math.round(y1); y++)
    for (let x = Math.round(x0); x < Math.round(x1); x++) px(x, y, c);
}
function rrect(x0: number, y0: number, x1: number, y1: number, r: number, c: RGB): void {
  for (let y = Math.round(y0); y < Math.round(y1); y++)
    for (let x = Math.round(x0); x < Math.round(x1); x++) {
      const cx = Math.max(x0 + r, Math.min(x, x1 - r - 1));
      const cy = Math.max(y0 + r, Math.min(y, y1 - r - 1));
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) px(x, y, c);
    }
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) px(x, y, c);
}
function circle(cx: number, cy: number, r: number, c: RGB): void {
  ellipse(cx, cy, r, r, c);
}
function poly(pts: [number, number][], c: RGB): void {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++)
    for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
          inside = !inside;
      }
      if (inside) px(x, y, c);
    }
}
// Thick round-capped segment.
function capsule(x0: number, y0: number, x1: number, y1: number, r: number, c: RGB): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = dx * dx + dy * dy || 1;
  for (let y = Math.floor(Math.min(y0, y1) - r); y <= Math.max(y0, y1) + r; y++)
    for (let x = Math.floor(Math.min(x0, x1) - r); x <= Math.max(x0, x1) + r; x++) {
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / len2));
      const qx = x0 + t * dx;
      const qy = y0 + t * dy;
      if ((x - qx) ** 2 + (y - qy) ** 2 <= r * r) px(x, y, c);
    }
}
function stroke(pts: [number, number][], r: number, c: RGB, closed = false): void {
  for (let i = 0; i + 1 < pts.length; i++)
    capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], r, c);
  if (closed && pts.length > 2)
    capsule(pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1], r, c);
}
// Quadratic bezier as a thick stroke; returns sampled points.
function bezier(
  p0: [number, number], p1: [number, number], p2: [number, number],
  r: number, c: RGB,
): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const u = 1 - t;
    pts.push([
      u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
      u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
    ]);
  }
  stroke(pts, r, c);
  return pts;
}
function shadow(cx: number, cy: number, rx: number): void {
  for (let y = Math.floor(cy - 16); y <= cy + 16; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
      if (((x - cx) / rx) ** 2 + ((y - cy) / 16) ** 2 <= 1) blend(x, y, INK, 0.18);
}

// A face: two eyes looking (lx, ly), and a mouth style.
function face(
  cx: number, cy: number, gap: number, eyeR: number,
  lx: number, ly: number, mouth: "grin" | "o" | "cheer",
): void {
  for (const s of [-1, 1]) {
    circle(cx + s * gap, cy, eyeR, hex("#ffffff"));
    circle(cx + s * gap + lx * eyeR * 0.45, cy + ly * eyeR * 0.45, eyeR * 0.52, INK);
    circle(cx + s * gap + lx * eyeR * 0.45 + eyeR * 0.18,
      cy + ly * eyeR * 0.45 - eyeR * 0.18, eyeR * 0.16, hex("#ffffff"));
  }
  const my = cy + eyeR * 2.1;
  if (mouth === "o") {
    ellipse(cx, my, eyeR * 0.62, eyeR * 0.8, INK);
    ellipse(cx, my + eyeR * 0.3, eyeR * 0.34, eyeR * 0.34, hex("#e56b7f"));
  } else if (mouth === "cheer") {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI * (0.08 + (0.84 * i) / 16);
      pts.push([cx + Math.cos(a) * gap * 0.95, my - eyeR * 0.5 + Math.sin(a) * eyeR * 1.5]);
    }
    poly([...pts, [cx + gap * 0.95, my - eyeR * 0.5], [cx - gap * 0.95, my - eyeR * 0.5]], INK);
    ellipse(cx, my + eyeR * 0.72, gap * 0.5, eyeR * 0.42, hex("#e56b7f"));
  } else {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI * (0.12 + (0.76 * i) / 16);
      pts.push([cx + Math.cos(a) * gap * 0.85, my - eyeR * 0.6 + Math.sin(a) * eyeR * 1.05]);
    }
    stroke(pts, Math.max(3, eyeR * 0.22), INK);
  }
  // blush
  for (const s of [-1, 1])
    for (let y = -8; y <= 8; y++)
      for (let x = -14; x <= 14; x++)
        if ((x / 14) ** 2 + (y / 8) ** 2 <= 1)
          blend(cx + s * gap * 1.75 + x, my - eyeR * 0.4 + y, hex("#ff9db0"), 0.55);
}
function arm(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  capsule(x0, y0, x1, y1, 13, INK);
  capsule(x0, y0, x1, y1, 8, c);
  circle(x1, y1, 15, INK);
  circle(x1, y1, 10, c);
}
function musicNote(x: number, y: number, s: number, c: RGB): void {
  ellipse(x, y, 17 * s, 12 * s, c);
  capsule(x + 15 * s, y - 2 * s, x + 15 * s, y - 58 * s, 5 * s, c);
  poly(
    [[x + 15 * s, y - 58 * s], [x + 44 * s, y - 44 * s],
     [x + 44 * s, y - 24 * s], [x + 15 * s, y - 38 * s]],
    c,
  );
}

// ---------- the room: dark kitchen, open fridge ----------
rect(0, 0, W, H, NIGHT);
// dark kitchen floor the fridge stands on, light spilling out
rect(0, 972, W, H, hex("#0a1420"));
for (let r = 340; r > 60; r -= 28)
  for (let y = 972; y < H; y++)
    for (let x = Math.max(0, 512 - r); x < Math.min(W, 512 + r); x++)
      if (((x - 512) / r) ** 2 + ((y - 972) / 52) ** 2 <= 1) blend(x, y, GLOW, 0.05);

// fridge body: pale frame, then interior
rrect(78, 44, 946, 980, 36, hex("#e8f6fa"));
rrect(78, 44, 946, 980, 36, hex("#e8f6fa"));
rrect(104, 70, 920, 954, 26, WALL);
// side-wall shading
rect(104, 70, 138, 954, WALL_D);
rect(886, 70, 920, 954, WALL_D);
// bulb glow from the top
for (let r = 430; r > 40; r -= 26)
  for (let y = Math.max(70, 120 - r); y < Math.min(954, 120 + r); y++)
    for (let x = Math.max(104, 512 - r); x < Math.min(920, 512 + r); x++)
      if ((x - 512) ** 2 + (y - 120) ** 2 <= r * r) blend(x, y, GLOW, 0.05);
rrect(452, 78, 572, 104, 12, INK);
rrect(460, 84, 564, 100, 8, hex("#ffe98a"));

// bunting across the top shelf
{
  const cols = ["#ff6b6b", "#ffd93d", "#6bcb77", "#4d96ff", "#ff9f45", "#c780fa"].map(hex);
  const pts: [number, number][] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push([150 + t * 560, 128 + Math.sin(t * Math.PI) * 44]);
  }
  stroke(pts, 3, INK);
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const x = 150 + t * 560;
    const y = 128 + Math.sin(t * Math.PI) * 44;
    poly([[x - 26, y], [x + 26, y], [x, y + 52]], cols[i % cols.length]);
  }
}

// wall clock showing exactly 3:00
{
  const cx = 812;
  const cy = 208;
  circle(cx, cy, 82, INK);
  circle(cx, cy, 72, hex("#ffffff"));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    circle(cx + Math.sin(a) * 58, cy - Math.cos(a) * 58, i % 3 === 0 ? 6 : 3.5, INK);
  }
  capsule(cx, cy, cx, cy - 54, 6, INK); // minute hand up
  capsule(cx, cy, cx + 42, cy, 8, INK); // hour hand on 3
  circle(cx, cy, 9, hex("#ff6b6b"));
}

// top shelf + its audience
rect(120, 338, 904, 356, SHELF);
rect(120, 356, 904, 364, hex("#6ea9bc"));

// pickle jar, leaning in
{
  shadow(238, 340, 74);
  rrect(172, 176, 304, 340, 18, INK);
  rrect(180, 184, 296, 332, 14, hex("#cdeef2"));
  for (const [x, y] of [[214, 262], [262, 252], [238, 300]] as [number, number][]) {
    ellipse(x, y, 24, 52, hex("#4e9b47"));
    ellipse(x - 7, y - 12, 7, 26, hex("#79c46f"));
  }
  rrect(164, 150, 312, 186, 10, INK);
  rrect(172, 157, 304, 180, 7, hex("#e8452c"));
  face(238, 226, 26, 13, 0.7, 0.5, "o");
}
// tomato, cheering with both arms up
{
  shadow(420, 340, 78);
  arm(362, 262, 318, 196, hex("#e8452c"));
  arm(478, 262, 524, 196, hex("#e8452c"));
  circle(420, 268, 74, INK);
  circle(420, 268, 66, hex("#f0523a"));
  ellipse(392, 232, 20, 13, hex("#ff8a70"));
  poly(
    [[420, 196], [396, 216], [368, 206], [386, 230], [420, 220],
     [454, 230], [472, 206], [444, 216]],
    hex("#3e8e41"),
  );
  capsule(420, 206, 428, 182, 7, hex("#3e8e41"));
  face(420, 262, 27, 14, 0, 0.6, "cheer");
}
// yogurt cup, fast asleep through the whole party
{
  shadow(612, 340, 70);
  poly([[552, 228], [672, 228], [656, 338], [568, 338]], INK);
  poly([[560, 236], [664, 236], [650, 330], [574, 330]], hex("#f6c6e3"));
  rrect(544, 208, 680, 234, 10, INK);
  rrect(552, 214, 672, 229, 7, hex("#ff8fc7"));
  // closed eyes
  for (const s of [-1, 1]) {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (0.15 + (0.7 * i) / 10);
      pts.push([612 + s * 26 + Math.cos(a) * 13, 272 + Math.sin(a) * 8]);
    }
    stroke(pts, 4, INK);
  }
  circle(612, 302, 7, INK);
  // floating Zzz as three little strokes
  for (const [zx, zy, zs] of [[682, 198, 0.85], [700, 166, 1.1], [722, 126, 1.4]] as [number, number, number][]) {
    stroke(
      [[zx, zy], [zx + 20 * zs, zy], [zx, zy + 22 * zs], [zx + 20 * zs, zy + 22 * zs]],
      4.5 * zs, hex("#4d96ff"),
    );
  }
}

// main floor shelf + crisper drawer below
rect(120, 856, 904, 878, SHELF);
rect(120, 878, 904, 886, hex("#6ea9bc"));
rrect(150, 896, 874, 948, 14, hex("#c4e6d2"));
// sleepy vegetables silhouetted inside the crisper drawer
for (const [vx, vy] of [[268, 930], [300, 922], [332, 932]] as [number, number][])
  circle(vx, vy, 20, hex("#7fb98e")); // broccoli crowns
poly([[640, 948], [676, 904], [700, 948]], hex("#e8a05c")); // a carrot
poly([[676, 904], [662, 892], [690, 892]], hex("#7fb98e"));
rrect(442, 912, 582, 928, 8, hex("#6ea9bc"));

// confetti in the party air (seeded, deterministic)
{
  let seed = 123456789;
  const rnd = (): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const cols = ["#ff6b6b", "#ffd93d", "#6bcb77", "#4d96ff", "#ff9f45", "#c780fa"].map(hex);
  for (let i = 0; i < 90; i++) {
    const x = 150 + rnd() * 724;
    const y = 386 + rnd() * 440;
    const c = cols[Math.floor(rnd() * cols.length)];
    if (rnd() < 0.5) circle(x, y, 5 + rnd() * 4, c);
    else rect(x, y, x + 12 + rnd() * 8, y + 5, c);
  }
}
musicNote(330, 452, 1, hex("#4d96ff"));
musicNote(716, 430, 0.85, hex("#c780fa"));

// disco ball hanging over the dance floor, sparkles and all
{
  capsule(512, 364, 512, 392, 3, INK);
  circle(512, 434, 44, INK);
  circle(512, 434, 38, hex("#c9d8e8"));
  for (const dy of [-24, -8, 8, 24]) {
    const half = Math.sqrt(38 * 38 - dy * dy);
    capsule(512 - half, 434 + dy, 512 + half, 434 + dy, 2.5, hex("#8fa9c4"));
  }
  for (const dx of [-24, -8, 8, 24]) {
    const half = Math.sqrt(38 * 38 - dx * dx);
    capsule(512 + dx, 434 - half, 512 + dx, 434 + half, 2.5, hex("#8fa9c4"));
  }
  circle(496, 416, 9, hex("#ffffff"));
  for (const [sx, sy, ss] of [[448, 404, 1], [578, 396, 0.8], [560, 462, 0.65], [462, 466, 0.7]] as [number, number, number][]) {
    poly(
      [[sx, sy - 16 * ss], [sx + 4 * ss, sy - 4 * ss], [sx + 16 * ss, sy],
       [sx + 4 * ss, sy + 4 * ss], [sx, sy + 16 * ss], [sx - 4 * ss, sy + 4 * ss],
       [sx - 16 * ss, sy], [sx - 4 * ss, sy - 4 * ss]],
      hex("#ffd93d"),
    );
  }
}

// ---------- the limbo bar holders ----------
// milk carton (left), arm up gripping the celery
{
  shadow(218, 858, 92);
  // carton body + gable
  poly([[150, 540], [218, 452], [286, 540]], INK);
  poly([[160, 536], [218, 466], [276, 536]], hex("#ffffff"));
  poly([[218, 466], [276, 536], [218, 536]], hex("#d7ecf7"));
  rrect(142, 532, 294, 858, 10, INK);
  rrect(150, 540, 286, 850, 8, hex("#ffffff"));
  rect(150, 540, 286, 596, hex("#4d96ff")); // blue band, no label text
  circle(218, 660, 44, hex("#dcefff"));
  circle(218, 660, 36, hex("#ffffff"));
  // a little cow spot
  ellipse(178, 792, 26, 17, INK);
  ellipse(258, 822, 19, 13, INK);
  face(218, 652, 27, 14, 0.8, -0.4, "grin");
  // arm up gripping the celery, drawn over the carton so it reads
  arm(278, 636, 300, 516, hex("#4d96ff"));
  // feet
  ellipse(182, 862, 30, 12, INK);
  ellipse(256, 862, 30, 12, INK);
}
// ketchup bottle (right), arm up gripping the other end
{
  shadow(806, 858, 92);
  arm(754, 640, 724, 512, hex("#e8452c"));
  rrect(722, 560, 890, 858, 42, INK);
  rrect(731, 569, 881, 849, 36, hex("#e8452c"));
  poly([[748, 578], [864, 578], [838, 500], [774, 500]], INK);
  poly([[758, 572], [854, 572], [834, 506], [778, 506]], hex("#e8452c"));
  rrect(776, 452, 836, 508, 8, INK);
  rrect(783, 459, 829, 501, 6, hex("#f2f2f2"));
  for (let x = 792; x < 828; x += 9) rect(x, 462, x + 4, 498, hex("#c9d4da"));
  ellipse(806, 668, 58, 66, hex("#fff6e0")); // blank cream label
  ellipse(762, 790, 14, 40, hex("#ff8a70")); // shine, low so it clears the label
  face(806, 648, 27, 14, -0.8, -0.4, "cheer");
  ellipse(768, 862, 30, 12, INK);
  ellipse(846, 862, 30, 12, INK);
}

// ---------- the celery limbo bar ----------
{
  capsule(252, 500, 792, 500, 21, INK);
  capsule(252, 500, 792, 500, 15, hex("#58b368"));
  capsule(262, 493, 782, 493, 5, hex("#8fd694"));
  circle(252, 500, 15, hex("#d9f2c2")); // cut end
  circle(252, 500, 8, hex("#a8d98a"));
  // leafy top flopping past the ketchup's hand
  for (const [lx, ly, a] of [[812, 478, -0.7], [826, 500, -0.15], [812, 522, 0.45]] as [number, number, number][]) {
    poly(
      [[792, 500],
       [lx + Math.cos(a) * 34, ly + Math.sin(a) * 34 - 16],
       [lx + Math.cos(a) * 58, ly + Math.sin(a) * 58],
       [lx + Math.cos(a) * 34, ly + Math.sin(a) * 34 + 16]],
      hex("#3e8e41"),
    );
  }
  // grip hands over the bar
  circle(300, 500, 17, INK);
  circle(300, 500, 12, hex("#ffffff"));
  circle(724, 500, 17, INK);
  circle(724, 500, 12, hex("#e8452c"));
}

// ---------- the star: a sausage doing the limbo ----------
{
  shadow(512, 858, 210);
  // legs mid-shuffle under the far end: bent knees, stepping forward
  for (const [hx, hy, kx, ky, fx, fy] of [
    [640, 700, 596, 762, 612, 828],
    [692, 686, 724, 752, 700, 822],
  ] as [number, number, number, number, number, number][]) {
    capsule(hx, hy, kx, ky, 15, INK);
    capsule(kx, ky, fx, fy, 15, INK);
    capsule(hx, hy, kx, ky, 10, hex("#c65b4e"));
    capsule(kx, ky, fx, fy, 10, hex("#c65b4e"));
    // sneaker: white sole, red upper, toe pointing forward
    ellipse(fx + 8, fy + 16, 36, 13, INK);
    ellipse(fx + 8, fy + 11, 32, 10, hex("#ffffff"));
    ellipse(fx + 4, fy + 2, 28, 13, hex("#e8452c"));
  }
  // motion arcs trailing the shuffle
  for (const [ax, ay, ar] of [[566, 800, 34], [548, 792, 52]] as [number, number, number][]) {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI * (0.65 + (0.7 * i) / 12);
      pts.push([ax + Math.cos(a) * ar, ay + Math.sin(a) * ar * 0.55]);
    }
    stroke(pts, 4, hex("#8fc3d4"));
  }
  // arms thrown out for balance
  arm(420, 668, 336, 742, hex("#c65b4e"));
  arm(596, 640, 676, 578, hex("#c65b4e"));
  // bent body: a thick arc passing just under the bar
  bezier([352, 656], [512, 512], [688, 652], 56, INK);
  bezier([352, 656], [512, 512], [688, 652], 48, hex("#d96a57"));
  bezier([372, 630], [512, 500], [664, 624], 13, hex("#eda08c")); // top shine
  // head at the low end, eyes locked on the bar above
  circle(352, 656, 54, INK);
  circle(352, 656, 47, hex("#d96a57"));
  // party hat, sliding off
  poly([[318, 622], [392, 606], [344, 532]], INK);
  poly([[326, 618], [384, 604], [346, 544]], hex("#ffd93d"));
  poly([[336, 584], [370, 576], [356, 552]], hex("#ff6b6b"));
  circle(344, 532, 14, hex("#ff6b6b"));
  face(356, 648, 24, 13, 0.25, -1, "o");
  // gritted effort: sweat drops flying
  for (const [dx, dy] of [[286, 600], [268, 648], [292, 700]] as [number, number][]) {
    poly([[dx, dy - 20], [dx - 11, dy + 8], [dx + 11, dy + 8]], hex("#57b6e8"));
    circle(dx, dy + 8, 11, hex("#57b6e8"));
  }
}

// ---------- front-row fans ----------
// cheese wedge (front-left), arms up
{
  shadow(196, 858, 86);
  arm(150, 762, 106, 692, hex("#ffc93d"));
  arm(262, 760, 306, 706, hex("#ffc93d"));
  poly([[104, 852], [292, 852], [292, 700]], INK);
  poly([[116, 844], [284, 844], [284, 714]], hex("#ffc93d"));
  poly([[116, 844], [284, 844], [284, 812], [150, 812]], hex("#f5a623"));
  for (const [hx, hy, hr] of [[238, 770, 17], [196, 818, 13], [262, 824, 10]] as [number, number, number][])
    circle(hx, hy, hr, hex("#e08e12"));
  face(228, 792, 22, 12, 0.5, -0.7, "cheer");
}
// egg (front-right), yolk belly, arms up
{
  shadow(848, 858, 70);
  arm(802, 772, 764, 708, hex("#ffffff"));
  arm(894, 772, 926, 708, hex("#ffffff"));
  ellipse(848, 780, 60, 78, INK);
  ellipse(848, 780, 52, 70, hex("#ffffff"));
  circle(848, 806, 31, hex("#ffb02e"));
  ellipse(837, 795, 10, 7, hex("#ffd27a"));
  face(848, 740, 20, 11, -0.5, -0.7, "cheer");
}

// ---------- PNG encode ----------
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++)
    c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0; // filter: none
  raw.set(buf.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // color type RGB
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
mkdirSync("/output", { recursive: true });
writeFileSync("/output/entry.png", png);
console.log(`wrote /output/entry.png ${W}x${H} ${png.length} bytes`);
