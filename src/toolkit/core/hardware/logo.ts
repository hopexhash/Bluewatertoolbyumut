import { BRAND } from '../../../shared/brand';
import { BRAND_LOGO } from '../../../shared/brandLogo';
/**
 * Default Bluewater mark (a blue circle with two waves) + the company name from brand.ts, drawn on a
 * canvas so it can be used in the preview and embedded in the PDF. An official logo image can be uploaded
 * in the form settings and is then used instead.
 */
export function drawDefaultLogo(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  const H = h * 0.62;
  const top = (h - H) / 2;
  const cx = H / 2 + h * 0.04;
  const cy = top + H / 2;
  const g = ctx.createLinearGradient(cx - H / 2, top, cx + H / 2, top + H);
  g.addColorStop(0, '#5cc6f2');
  g.addColorStop(1, '#2a5fd8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, H / 2, 0, Math.PI * 2);
  ctx.fill();
  // two waves
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = H * 0.085;
  ctx.lineCap = 'round';
  for (const dy of [-0.08, 0.16]) {
    const y = cy + dy * H;
    const x0 = cx - H * 0.3;
    const x1 = cx + H * 0.3;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.bezierCurveTo(x0 + H * 0.15, y - H * 0.12, x0 + H * 0.15, y + H * 0.12, cx, y);
    ctx.bezierCurveTo(x1 - H * 0.15, y - H * 0.12, x1 - H * 0.15, y + H * 0.12, x1, y);
    ctx.stroke();
  }
  // name
  ctx.fillStyle = '#1b3a8f';
  ctx.textBaseline = 'middle';
  let size = H * 0.62;
  const font = (s: number) => `600 ${s}px "ITSMTK Inter", Inter, Arial, sans-serif`;
  ctx.font = font(size);
  const maxW = w - (cx + H / 2 + H * 0.28) - h * 0.04;
  while (size > 8 && ctx.measureText(BRAND.name).width > maxW) ctx.font = font((size -= 1));
  ctx.fillText(BRAND.name, cx + H / 2 + H * 0.28, cy + H * 0.03);
}

/** Renders the logo (custom image or default wordmark) to a canvas of the given pixel size. */
export async function renderLogo(pxW: number, pxH: number, customDataUrl?: string | null): Promise<HTMLCanvasElement> {
  const cv = document.createElement('canvas');
  cv.width = pxW;
  cv.height = pxH;
  const ctx = cv.getContext('2d')!;
  if (customDataUrl) {
    try {
      const img = new Image();
      img.src = customDataUrl;
      await img.decode();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, pxW, pxH);
      const s = Math.min(pxW / img.naturalWidth, pxH / img.naturalHeight);
      const dw = img.naturalWidth * s;
      const dh = img.naturalHeight * s;
      ctx.drawImage(img, (pxW - dw) / 2, (pxH - dh) / 2, dw, dh);
      return cv;
    } catch {
      /* fall back to the default wordmark */
    }
  }
  // Default: the Bluewater logo image (contained, left-aligned on white).
  try {
    const img = new Image();
    img.src = BRAND_LOGO.src;
    await img.decode();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pxW, pxH);
    const pad = pxH * 0.06;
    const s = Math.min((pxW - pad) / img.naturalWidth, (pxH - 2 * pad) / img.naturalHeight);
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    ctx.drawImage(img, 0, (pxH - dh) / 2, dw, dh);
    return cv;
  } catch {
    /* fall back to the drawn mark */
  }
  drawDefaultLogo(ctx, pxW, pxH);
  return cv;
}
