import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const React = require('react');
const { ImageResponse } = require('next/og');

const ROOT_DIR = process.cwd();
const APP_DIR = path.join(ROOT_DIR, 'app');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const ICONS_DIR = path.join(PUBLIC_DIR, 'icons');

/**
 * SALGES Desktop ERP emblem in 512x512 coordinate space:
 * - Widescreen desktop monitor + dark viewport + window controls
 * - Rising 3-bar analytics chart (mint, emerald, warm gold)
 * - Gold monitor neck & crisp white pedestal stand
 */
const EMBLEM_SHAPES = [
  { type: 'rect', props: { x: 68, y: 86, width: 376, height: 258, rx: 30, fill: '#FFFFFF' } },
  { type: 'rect', props: { x: 90, y: 108, width: 332, height: 202, rx: 16, fill: '#0F172A' } },
  { type: 'circle', props: { cx: 118, cy: 132, r: 7, fill: '#FBBF24' } },
  { type: 'circle', props: { cx: 140, cy: 132, r: 7, fill: '#34D399' } },
  { type: 'rect', props: { x: 162, y: 127, width: 92, height: 10, rx: 5, fill: '#334155' } },
  { type: 'rect', props: { x: 136, y: 226, width: 52, height: 62, rx: 10, fill: '#99F6E4' } },
  { type: 'rect', props: { x: 230, y: 184, width: 52, height: 104, rx: 10, fill: '#34D399' } },
  { type: 'rect', props: { x: 324, y: 136, width: 52, height: 152, rx: 10, fill: '#FBBF24' } },
  { type: 'circle', props: { cx: 256, cy: 327, r: 7, fill: '#0F766E' } },
  { type: 'rect', props: { x: 222, y: 344, width: 68, height: 46, rx: 6, fill: '#FBBF24' } },
  { type: 'rect', props: { x: 156, y: 386, width: 200, height: 30, rx: 15, fill: '#FFFFFF' } },
];

function buildStandaloneSvg() {
  const shapesMarkup = EMBLEM_SHAPES.map(({ type, props }) => {
    const attrs = Object.entries(props)
      .map(([key, val]) => `${key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}="${val}"`)
      .join(' ');
    return `    <${type} ${attrs} />`;
  }).join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" fill="none">
  <defs>
    <linearGradient id="bgGrad" x1="32" y1="20" x2="480" y2="492" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#065F46" />
      <stop offset="50%" stop-color="#0F766E" />
      <stop offset="100%" stop-color="#0F172A" />
    </linearGradient>
    <radialGradient id="topGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(148 104) rotate(45) scale(310)">
      <stop offset="0%" stop-color="#34D399" stop-opacity="0.32" />
      <stop offset="100%" stop-color="#34D399" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="rimGrad" x1="48" y1="24" x2="464" y2="488" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FBBF24" stop-opacity="0.65" />
      <stop offset="55%" stop-color="#FFFFFF" stop-opacity="0.22" />
      <stop offset="100%" stop-color="#FBBF24" stop-opacity="0.45" />
    </linearGradient>
  </defs>
  <rect x="20" y="20" width="472" height="472" rx="112" fill="url(#bgGrad)" />
  <rect x="20" y="20" width="472" height="472" rx="112" fill="url(#topGlow)" />
  <rect x="24" y="24" width="464" height="464" rx="108" fill="none" stroke="url(#rimGrad)" stroke-width="6" />
  <g transform="translate(256 256) scale(0.84) translate(-256 -256)">
${shapesMarkup}
  </g>
</svg>
`;
}

async function renderHighResPng({ maskable = false } = {}) {
  const badgeSize = maskable ? 1024 : 944;
  const svgSize = maskable ? 680 : 790;

  const emblemSvg = React.createElement(
    'svg',
    {
      width: svgSize,
      height: svgSize,
      viewBox: '0 0 512 512',
      fill: 'none',
    },
    ...EMBLEM_SHAPES.map((item, idx) =>
      React.createElement(item.type, { ...item.props, key: idx }),
    ),
  );

  const badge = React.createElement(
    'div',
    {
      style: {
        width: badgeSize,
        height: badgeSize,
        borderRadius: maskable ? 0 : 224,
        background: 'linear-gradient(135deg, #065F46 0%, #0F766E 50%, #0F172A 100%)',
        border: maskable ? 'none' : '12px solid rgba(251, 191, 36, 0.38)',
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden',
      },
    },
    React.createElement('div', {
      style: {
        position: 'absolute',
        top: -150,
        left: -140,
        width: 680,
        height: 680,
        borderRadius: 9999,
        background:
          'radial-gradient(circle, rgba(52, 211, 153, 0.32) 0%, rgba(52, 211, 153, 0) 70%)',
        display: 'flex',
      },
    }),
    React.createElement('div', {
      style: {
        position: 'absolute',
        bottom: -170,
        right: -150,
        width: 620,
        height: 620,
        borderRadius: 9999,
        background:
          'radial-gradient(circle, rgba(251, 191, 36, 0.24) 0%, rgba(15, 23, 42, 0) 72%)',
        display: 'flex',
      },
    }),
    emblemSvg,
  );

  const root = React.createElement(
    'div',
    {
      style: {
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'transparent',
      },
    },
    badge,
  );

  const response = new ImageResponse(root, { width: 1024, height: 1024 });
  return Buffer.from(await response.arrayBuffer());
}

async function main() {
  fs.mkdirSync(ICONS_DIR, { recursive: true });
  fs.writeFileSync(path.join(PUBLIC_DIR, 'icon.svg'), buildStandaloneSvg(), 'utf8');

  const tmpAnyPath = path.join(ICONS_DIR, '_tmp-any-1024.png');
  const tmpMaskablePath = path.join(ICONS_DIR, '_tmp-maskable-1024.png');

  fs.writeFileSync(tmpAnyPath, await renderHighResPng({ maskable: false }));
  fs.writeFileSync(tmpMaskablePath, await renderHighResPng({ maskable: true }));

  const pyScript = `
import os
from PIL import Image

app_dir = ${JSON.stringify(APP_DIR)}
public_dir = ${JSON.stringify(PUBLIC_DIR)}
icons_dir = ${JSON.stringify(ICONS_DIR)}
any_img = Image.open(${JSON.stringify(tmpAnyPath)}).convert('RGBA')
mask_img = Image.open(${JSON.stringify(tmpMaskablePath)}).convert('RGB')

for size in [32, 48, 96, 192, 512]:
    resized = any_img.resize((size, size), Image.Resampling.LANCZOS)
    resized.save(os.path.join(icons_dir, f'icon-{size}x{size}.png'), format='PNG', optimize=True)

for size in [192, 512]:
    any_resized = any_img.resize((size, size), Image.Resampling.LANCZOS)
    any_resized.save(os.path.join(public_dir, f'icon-{size}.png'), format='PNG', optimize=True)
    mask_resized = mask_img.resize((size, size), Image.Resampling.LANCZOS)
    mask_resized.save(os.path.join(icons_dir, f'icon-maskable-{size}x{size}.png'), format='PNG', optimize=True)

apple_icon = mask_img.resize((180, 180), Image.Resampling.LANCZOS)
apple_icon.save(os.path.join(public_dir, 'apple-touch-icon.png'), format='PNG', optimize=True)

ico_sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
any_img.save(os.path.join(public_dir, 'favicon.ico'), format='ICO', sizes=ico_sizes)
if os.path.isdir(app_dir):
    any_img.save(os.path.join(app_dir, 'favicon.ico'), format='ICO', sizes=ico_sizes)
print('Generated SALGES Desktop ERP icons successfully.')
`;

  execFileSync('python', ['-c', pyScript], { stdio: 'inherit' });

  fs.rmSync(tmpAnyPath, { force: true });
  fs.rmSync(tmpMaskablePath, { force: true });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
