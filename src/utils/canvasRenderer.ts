import {
  type FilterId,
  type FrameStyleId,
  type LayoutId,
  type PrintFormatId,
  type ThemeId,
  getFilterOption,
  getThemeOption,
  isStripLayout,
} from '../types/booth';
import type { FrameTemplateId } from '../types/frames';

export interface RenderFrameOptions {
  layout: LayoutId;
  theme: ThemeId;
  filter: FilterId;
  frameStyle: FrameStyleId;
  printFormat?: PrintFormatId;
  photos: (HTMLCanvasElement | null)[];
  customCaption: string;
  frameTemplateId?: FrameTemplateId;
  customFrameOverlay?: HTMLImageElement | null;
  showFooterWithOverlay?: boolean;
}

/**
 * Draws an image/video centered with object-fit: cover cropping into target rectangle.
 */
function drawCover(
  ctx: CanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  mirrored = false
): void {
  const sw =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source instanceof HTMLImageElement
        ? source.naturalWidth
        : source.width;
  const sh =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source instanceof HTMLImageElement
        ? source.naturalHeight
        : source.height;

  if (!sw || !sh) return;

  const sourceAspect = sw / sh;
  const targetAspect = dw / dh;

  let sx = 0;
  let sy = 0;
  let cropW = sw;
  let cropH = sh;

  if (sourceAspect > targetAspect) {
    cropW = sh * targetAspect;
    sx = (sw - cropW) / 2;
  } else {
    cropH = sw / targetAspect;
    sy = (sh - cropH) / 2;
  }

  ctx.save();
  if (mirrored) {
    ctx.translate(dx + dw, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(source, sx, sy, cropW, cropH, 0, 0, dw, dh);
  } else {
    ctx.drawImage(source, sx, sy, cropW, cropH, dx, dy, dw, dh);
  }
  ctx.restore();
}

/**
 * Captures a raw unfiltered frame from the webcam so users can switch filters
 * after taking photos without needing to reshoot!
 */
export function captureRawShotFromVideo(
  video: HTMLVideoElement,
  mirrored: boolean
): HTMLCanvasElement {
  const targetW = 1200;
  const targetH = 900;
  const c = document.createElement('canvas');
  c.width = targetW;
  c.height = targetH;
  const ctx = c.getContext('2d');
  if (ctx) {
    drawCover(ctx, video, 0, 0, targetW, targetH, mirrored);
  }
  return c;
}

/**
 * Loads a user-selected image file into a normalized 4:3 raw canvas.
 */
export async function loadImageFileToCanvas(file: File): Promise<HTMLCanvasElement> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      el.src = objectUrl;
    });

    const targetW = 1200;
    const targetH = 900;
    const c = document.createElement('canvas');
    c.width = targetW;
    c.height = targetH;
    const ctx = c.getContext('2d');
    if (ctx) {
      drawCover(ctx, img, 0, 0, targetW, targetH, false);
    }
    return c;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Loads a user-selected transparent PNG frame overlay keeping its original alpha channel.
 */
export async function loadOverlayFrameImage(file: File): Promise<HTMLImageElement> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file frame PNG.'));
    reader.readAsDataURL(file);
  });

  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar frame PNG.'));
    img.src = dataUrl;
  });
}

export function formatIndonesianDate(date: Date = new Date()): string {
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function drawSlotPlaceholder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  slotIndex: number,
  slotBg: string,
  mutedColor: string
): void {
  ctx.save();
  ctx.fillStyle = slotBg;
  ctx.fillRect(x, y, w, h);

  // Subtle corner framing marks
  const mark = Math.min(w, h) * 0.06;
  const inset = 18;
  ctx.strokeStyle = mutedColor;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 2;

  ctx.beginPath();
  // Top-left
  ctx.moveTo(x + inset, y + inset + mark);
  ctx.lineTo(x + inset, y + inset);
  ctx.lineTo(x + inset + mark, y + inset);
  // Top-right
  ctx.moveTo(x + w - inset - mark, y + inset);
  ctx.lineTo(x + w - inset, y + inset);
  ctx.lineTo(x + w - inset, y + inset + mark);
  // Bottom-left
  ctx.moveTo(x + inset, y + h - inset - mark);
  ctx.lineTo(x + inset, y + h - inset);
  ctx.lineTo(x + inset + mark, y + h - inset);
  // Bottom-right
  ctx.moveTo(x + w - inset - mark, y + h - inset);
  ctx.lineTo(x + w - inset, y + h - inset);
  ctx.lineTo(x + w - inset, y + h - inset - mark);
  ctx.stroke();

  // Slot number label
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = mutedColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 28px "Outfit", system-ui, sans-serif';
  ctx.fillText(`0${slotIndex + 1}`, x + w / 2, y + h / 2);
  ctx.restore();
}

interface SlotRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface LayoutGeometry {
  canvasW: number;
  canvasH: number;
  footerH: number;
  slots: SlotRect[];
}

export function getLayoutGeometry(layout: LayoutId): LayoutGeometry {
  const slots: SlotRect[] = [];

  if (layout === 'strip3') {
    const pad = 54;
    const gap = 32;
    const photoW = 720;
    const photoH = 540;
    const footerH = 166;
    for (let i = 0; i < 3; i++) {
      slots.push({ x: pad, y: pad + i * (photoH + gap), w: photoW, h: photoH });
    }
    return {
      canvasW: photoW + pad * 2,
      canvasH: pad + photoH * 3 + gap * 2 + footerH,
      footerH,
      slots,
    };
  }

  if (layout === 'jepreto3') {
    // Exact 2x scale of classic 600x1650 Jepreto template:
    // slots (40,40,520,460), (40,530,520,460), (40,1020,520,460)
    const scale = 2;
    slots.push(
      { x: 40 * scale, y: 40 * scale, w: 520 * scale, h: 460 * scale },
      { x: 40 * scale, y: 530 * scale, w: 520 * scale, h: 460 * scale },
      { x: 40 * scale, y: 1020 * scale, w: 520 * scale, h: 460 * scale }
    );
    return {
      canvasW: 600 * scale,
      canvasH: 1650 * scale,
      footerH: 170 * scale,
      slots,
    };
  }

  if (layout === 'strip4') {
    const pad = 50;
    const gap = 28;
    const photoW = 680;
    const photoH = 510;
    const footerH = 156;
    for (let i = 0; i < 4; i++) {
      slots.push({ x: pad, y: pad + i * (photoH + gap), w: photoW, h: photoH });
    }
    return {
      canvasW: photoW + pad * 2,
      canvasH: pad + photoH * 4 + gap * 3 + footerH,
      footerH,
      slots,
    };
  }

  if (layout === 'strip6') {
    // Full 4R paper (4×6 in = 1200×1800 px @ 300 DPI) with 2 columns × 3 rows framed layout
    const padX = 50;
    const padTop = 68;
    const gapX = 28;
    const gapY = 26;
    const photoW = 536;
    const photoH = 500;
    const footerH = 180;
    for (let i = 0; i < 6; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      slots.push({
        x: padX + col * (photoW + gapX),
        y: padTop + row * (photoH + gapY),
        w: photoW,
        h: photoH,
      });
    }
    return {
      canvasW: padX * 2 + photoW * 2 + gapX,
      canvasH: padTop + photoH * 3 + gapY * 2 + footerH,
      footerH,
      slots,
    };
  }

  if (layout === 'grid4') {
    const pad = 58;
    const gap = 30;
    const photoW = 640;
    const photoH = 480;
    const footerH = 160;
    for (let i = 0; i < 4; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      slots.push({
        x: pad + col * (photoW + gap),
        y: pad + row * (photoH + gap),
        w: photoW,
        h: photoH,
      });
    }
    return {
      canvasW: pad * 2 + photoW * 2 + gap,
      canvasH: pad + photoH * 2 + gap + footerH,
      footerH,
      slots,
    };
  }

  // single1 portrait/editorial frame
  const pad = 64;
  const photoW = 900;
  const photoH = 1020;
  const footerH = 210;
  slots.push({ x: pad, y: pad, w: photoW, h: photoH });
  return {
    canvasW: photoW + pad * 2,
    canvasH: pad + photoH + footerH,
    footerH,
    slots,
  };
}

/**
 * Generates and downloads a transparent PNG frame template matching the exact slot cutouts
 * so users can design custom overlays in Canva, Figma, or Photoshop.
 */
export function downloadTransparentTemplate(layout: LayoutId, themeId: ThemeId): void {
  const theme = getThemeOption(themeId);
  const { canvasW, canvasH, slots } = getLayoutGeometry(layout);
  const c = document.createElement('canvas');
  c.width = canvasW;
  c.height = canvasH;
  const ctx = c.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Punch transparent holes for each photo slot
  slots.forEach((slot) => {
    ctx.clearRect(slot.x, slot.y, slot.w, slot.h);
  });

  const link = document.createElement('a');
  link.download = `template-frame-${layout}-${canvasW}x${canvasH}.png`;
  link.href = c.toDataURL('image/png');
  link.click();
}

function drawFrameTemplateDecorations(
  ctx: CanvasRenderingContext2D,
  templateId: FrameTemplateId,
  canvasW: number,
  canvasH: number,
  slots: SlotRect[],
  footerH: number
): void {
  ctx.save();

  if (templateId === 'film-35mm') {
    // 35mm film sprocket holes along left and right edges
    const holeW = 20;
    const holeH = 28;
    const holeGap = 54;
    const edgeOffset = 14;
    ctx.fillStyle = '#050507';
    for (let y = 26; y < canvasH - 26; y += holeGap) {
      // Rounded rect left
      ctx.beginPath();
      ctx.roundRect(edgeOffset, y, holeW, holeH, 5);
      ctx.fill();
      // Rounded rect right
      ctx.beginPath();
      ctx.roundRect(canvasW - edgeOffset - holeW, y, holeW, holeH, 5);
      ctx.fill();
    }

    // Subtle amber edge markings between slots
    ctx.fillStyle = 'rgba(245, 158, 11, 0.72)';
    ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    slots.forEach((slot, idx) => {
      ctx.fillText(`ZUFA 400 · ${idx + 1}A`, slot.x + slot.w / 2, slot.y - 10);
    });
  } else if (templateId === 'checker-mono') {
    // Crisp monochrome retro checkerboard band along top and bottom edges
    const cell = 22;
    const rows = 2;
    const bandH = cell * rows;
    for (let r = 0; r < rows; r++) {
      for (let x = 0; x < canvasW; x += cell) {
        const col = Math.floor(x / cell);
        if ((r + col) % 2 === 0) {
          ctx.fillStyle = '#111113';
          ctx.fillRect(x, r * cell, cell, cell);
          ctx.fillRect(x, canvasH - bandH + r * cell, cell, cell);
        }
      }
    }
    ctx.strokeStyle = '#111113';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, bandH + 10, canvasW - 36, canvasH - (bandH + 10) * 2);
  } else if (templateId === 'midnight-gold') {
    // Double champagne gold framing line with fine corner notches
    const outer = 18;
    const inner = 26;
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(outer, outer, canvasW - outer * 2, canvasH - outer * 2);

    ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(inner, inner, canvasW - inner * 2, canvasH - inner * 2);

    // Tiny corner gold dots
    ctx.fillStyle = 'rgba(212, 175, 55, 0.85)';
    [
      [outer, outer],
      [canvasW - outer, outer],
      [outer, canvasH - outer],
      [canvasW - outer, canvasH - outer],
    ].forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (templateId === 'warm-cream') {
    // Archival warm double border
    ctx.strokeStyle = 'rgba(59, 40, 24, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, canvasW - 36, canvasH - 36);
    ctx.strokeStyle = 'rgba(59, 40, 24, 0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(26, 26, canvasW - 52, canvasH - 52);
  } else if (templateId === 'sage-minimal') {
    // Minimal botanical thin framing border
    ctx.strokeStyle = 'rgba(31, 45, 34, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, canvasW - 44, canvasH - 44);
  } else if (templateId === 'noir-black') {
    // Subtle silver corner viewfinder marks
    const inset = 22;
    const len = 34;
    ctx.strokeStyle = 'rgba(244, 244, 245, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(inset, inset + len);
    ctx.lineTo(inset, inset);
    ctx.lineTo(inset + len, inset);
    ctx.moveTo(canvasW - inset - len, inset);
    ctx.lineTo(canvasW - inset, inset);
    ctx.lineTo(canvasW - inset, inset + len);
    ctx.moveTo(inset, canvasH - inset - len);
    ctx.lineTo(inset, canvasH - inset);
    ctx.lineTo(inset + len, canvasH - inset);
    ctx.moveTo(canvasW - inset - len, canvasH - inset);
    ctx.lineTo(canvasW - inset, canvasH - inset);
    ctx.lineTo(canvasW - inset, canvasH - inset - len);
    ctx.stroke();
  } else if (templateId === 'linen-editorial') {
    // Editorial horizontal rule separating photo area and footer
    const ruleY = canvasH - footerH + 14;
    ctx.strokeStyle = 'rgba(17, 17, 19, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(slots[0].x, ruleY);
    ctx.lineTo(canvasW - slots[0].x, ruleY);
    ctx.stroke();
  }

  ctx.restore();
}

function renderSingleFrameToCanvas(
  canvas: HTMLCanvasElement,
  options: RenderFrameOptions
): void {
  const {
    layout,
    theme: themeId,
    filter: filterId,
    frameStyle,
    photos,
    customCaption,
    frameTemplateId = 'classic-white',
    customFrameOverlay = null,
    showFooterWithOverlay = false,
  } = options;
  const theme = getThemeOption(themeId);
  const filter = getFilterOption(filterId);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { canvasW, canvasH, footerH, slots } = getLayoutGeometry(layout);

  canvas.width = canvasW;
  canvas.height = canvasH;

  // Frame paper background
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Subtle paper frame border for crisp prints
  ctx.save();
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, canvasW - 2, canvasH - 2);
  ctx.restore();

  // Draw photos or empty slots
  slots.forEach((slot, index) => {
    const photo = photos[index];
    if (photo) {
      ctx.save();
      ctx.filter = filter.css;
      drawCover(ctx, photo, slot.x, slot.y, slot.w, slot.h, false);
      ctx.restore();
    } else {
      drawSlotPlaceholder(ctx, slot.x, slot.y, slot.w, slot.h, index, theme.slotBg, theme.muted);
    }
  });

  // Draw decorative vector frame template when no custom PNG overlay covers it
  if (!customFrameOverlay) {
    drawFrameTemplateDecorations(ctx, frameTemplateId, canvasW, canvasH, slots, footerH);
  }

  // Layer custom transparent PNG frame overlay on top of photos
  if (customFrameOverlay) {
    ctx.save();
    ctx.drawImage(customFrameOverlay, 0, 0, canvasW, canvasH);
    ctx.restore();
  }

  // Footer branding & caption (hidden automatically when a custom PNG overlay is active unless toggled on)
  if (!customFrameOverlay || showFooterWithOverlay) {
    const footerCenterY = canvasH - footerH / 2;
    const captionText = customCaption.trim() || formatIndonesianDate();

    ctx.save();
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (frameStyle === 'editorial') {
      ctx.font = 'italic 600 54px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('Zufa Studio', canvasW / 2, footerCenterY - 18);

      ctx.fillStyle = theme.muted;
      ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(captionText, canvasW / 2, footerCenterY + 30);
    } else if (frameStyle === 'minimal') {
      ctx.textAlign = 'left';
      const sidePad = slots[0].x;
      ctx.font = '700 32px "Outfit", system-ui, sans-serif';
      ctx.fillText('ZUFA STUDIO', sidePad, footerCenterY);

      ctx.textAlign = 'right';
      ctx.fillStyle = theme.muted;
      ctx.font = '500 21px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillText(captionText, canvasW - sidePad, footerCenterY);
    } else {
      // Classic studio stamp
      ctx.font = '800 44px "Outfit", system-ui, sans-serif';
      ctx.fillText('ZUFA STUDIO', canvasW / 2, footerCenterY - 19);

      // Subtle short hairline divider
      ctx.strokeStyle = theme.muted;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(canvasW / 2 - 26, footerCenterY + 9);
      ctx.lineTo(canvasW / 2 + 26, footerCenterY + 9);
      ctx.stroke();

      ctx.globalAlpha = 0.82;
      ctx.fillStyle = theme.muted;
      ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(captionText, canvasW / 2, footerCenterY + 34);
    }

    ctx.restore();
  }
}

export function renderPhotoFrame(
  canvas: HTMLCanvasElement,
  options: RenderFrameOptions
): void {
  const { printFormat = 'single-strip', layout } = options;

  // When Dual Strip on 4R paper (4×6 in = 1200×1800 px @ 300 DPI) is chosen for a strip layout
  if (printFormat === 'dual-4r' && isStripLayout(layout)) {
    const stripCanvas = document.createElement('canvas');
    renderSingleFrameToCanvas(stripCanvas, options);

    const sheetW = 1200;
    const sheetH = 1800;
    canvas.width = sheetW;
    canvas.height = sheetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clean crisp white 4R photo paper base
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, sheetW, sheetH);

    // Subtle outer sheet margin & gap inside each 600px half
    const halfW = sheetW / 2;
    const sidePad = 24;
    const vertPad = 28;
    const availW = halfW - sidePad * 2;
    const availH = sheetH - vertPad * 2;

    const scale = Math.min(availW / stripCanvas.width, availH / stripCanvas.height);
    const drawW = stripCanvas.width * scale;
    const drawH = stripCanvas.height * scale;
    const drawY = (sheetH - drawH) / 2;

    // Left strip centered inside left half (0..600)
    const leftX = (halfW - drawW) / 2;
    ctx.drawImage(stripCanvas, leftX, drawY, drawW, drawH);

    // Right strip centered inside right half (600..1200)
    const rightX = halfW + (halfW - drawW) / 2;
    ctx.drawImage(stripCanvas, rightX, drawY, drawW, drawH);

    // Subtle vertical dashed cut-line straight down the center (x = 600)
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(halfW, 10);
    ctx.lineTo(halfW, sheetH - 10);
    ctx.stroke();
    ctx.restore();

    // Fine outer border for crisp on-screen preview
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, sheetW - 2, sheetH - 2);
    ctx.restore();

    return;
  }

  renderSingleFrameToCanvas(canvas, options);
}

export function createThumbnailDataUrl(sourceCanvas: HTMLCanvasElement): string {
  const maxDim = 920;
  const ratio = Math.min(1, maxDim / Math.max(sourceCanvas.width, sourceCanvas.height));
  const out = document.createElement('canvas');
  out.width = Math.round(sourceCanvas.width * ratio);
  out.height = Math.round(sourceCanvas.height * ratio);
  const ctx = out.getContext('2d');
  if (ctx) {
    ctx.drawImage(sourceCanvas, 0, 0, out.width, out.height);
  }
  return out.toDataURL('image/jpeg', 0.84);
}
