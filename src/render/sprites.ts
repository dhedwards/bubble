/** Pre-rendered bubble images, one per colour and pixel size, blitted each frame. */
const cache = new Map<string, HTMLCanvasElement>();

export function bubbleSprite(colour: string, size: number): HTMLCanvasElement {
  const px = Math.max(2, Math.round(size));
  const key = `${colour}@${px}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const c = document.createElement("canvas");
  c.width = c.height = px;
  const g = c.getContext("2d")!;
  const r = px / 2;

  // Body: light top-left fading to the base colour, darker at the rim.
  const body = g.createRadialGradient(r * 0.7, r * 0.6, r * 0.1, r, r, r);
  body.addColorStop(0, shade(colour, 0.45));
  body.addColorStop(0.55, colour);
  body.addColorStop(1, shade(colour, -0.35));
  g.fillStyle = body;
  g.beginPath();
  g.arc(r, r, r * 0.98, 0, Math.PI * 2);
  g.fill();

  // Specular highlight.
  g.fillStyle = "rgba(255,255,255,0.55)";
  g.beginPath();
  g.ellipse(r * 0.68, r * 0.52, r * 0.26, r * 0.16, -0.6, 0, Math.PI * 2);
  g.fill();

  cache.set(key, c);
  return c;
}

/** Lighten (amount > 0) or darken (amount < 0) a #rrggbb colour. */
function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.round(amount >= 0 ? v + (255 - v) * amount : v * (1 + amount));
  const r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `rgb(${r},${g},${b})`;
}
