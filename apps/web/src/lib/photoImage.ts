import { localDay } from '@sushi/shared';
import { gapText, replayWindow, zoomedAt, type PhotoData } from './photoFinish';

/** Draws a photo finish to a PNG, entirely in the browser. */

const WIDTH = 1200;
const HEIGHT = 630;
const SUSHI_W = 128;
const SUSHI_H = 96;
const BELT_X = 260;
const LINE_X = 960;
const LANE_H = 104;
const TOP = 140;

export const photoName = (now: Date) => {
  const day = localDay(now).replace(/-/g, '');
  const time = [now.getHours(), now.getMinutes()].map((n) => String(n).padStart(2, '0'));
  return `photo-finish-${day}-${time.join('')}.png`;
};

/** an on-screen sushi as a picture the canvas can draw */
function picture(svg: SVGElement, plate: string): Promise<HTMLImageElement> {
  const text = new XMLSerializer()
    .serializeToString(svg)
    .replaceAll('var(--sr-plate-inner, #FFFFFF)', plate);
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not draw a sushi'));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
  });
}

function themeColours() {
  const style = getComputedStyle(document.documentElement);
  const read = (token: string, fallback: string) =>
    style.getPropertyValue(`--sr-${token}`).trim() || fallback;
  return {
    bg: read('bg', '#ffffff'),
    surface: read('surface-2', '#eeeeee'),
    text: read('text', '#000000'),
    muted: read('text-muted', '#555555'),
    plate: read('plate-inner', '#ffffff'),
  };
}

/** `sushi` holds each racer's SVG, in the order of `data.racers`. Downloads the picture. */
export async function savePhoto(data: PhotoData, sushi: SVGElement[], now = new Date()) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw the picture');
  const colour = themeColours();
  const pictures = await Promise.all(sushi.map((svg) => picture(svg, colour.plate)));

  const text = (value: string, x: number, y: number, size: number, fill = colour.text) => {
    ctx.fillStyle = fill;
    ctx.font = `600 ${size}px Inter, system-ui, sans-serif`;
    ctx.fillText(value, x, y);
  };

  ctx.fillStyle = colour.bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  text('Photo finish', 40, 66, 44);
  text(`${data.title} · ${localDay(now)}`, 40, 108, 24, colour.muted);

  const places = zoomedAt(data, replayWindow(data).photo);
  data.racers.forEach((racer, i) => {
    const y = TOP + i * LANE_H;
    ctx.fillStyle = colour.surface;
    ctx.fillRect(BELT_X, y + 44, LINE_X - BELT_X, 44);
    text(racer.displayName.slice(0, 18), 40, y + 74, 24);
    const x = BELT_X + (places[i] ?? 0) * (LINE_X - BELT_X - SUSHI_W);
    const image = pictures[i];
    if (image) ctx.drawImage(image, x, y, SUSHI_W, SUSHI_H);
    text(`${((racer.durationMs ?? 0) / 1000).toFixed(2)} s`, LINE_X + 50, y + 74, 28);
  });

  // the finish line, two squares wide
  const bottom = TOP + data.racers.length * LANE_H;
  for (let row = 0; TOP + row * 14 < bottom; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillStyle = (row + col) % 2 ? colour.bg : colour.text;
      ctx.fillRect(LINE_X + col * 14, TOP + row * 14, 14, 14);
    }
  }
  text(gapText(data.gapMs), 40, HEIGHT - 40, 40);

  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = photoName(now);
  link.click();
}
