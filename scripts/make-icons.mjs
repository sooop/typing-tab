// 아이콘 원본 SVG(글자는 path)와 PNG 를 public/ 에 만든다. 실행: npm run icons
import { createRequire } from 'node:module';
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import opentype from 'opentype.js';
import { brand } from './brand.mjs';

const require = createRequire(import.meta.url);
const fontPath = require.resolve('pretendard/dist/public/static/Pretendard-Bold.otf');
const font = opentype.parse(readFileSync(fontPath).buffer.slice(0));
const out = (f) => fileURLToPath(new URL(`../public/${f}`, import.meta.url));

const S = 1024;
// 마스크 안전영역은 지름 80% 원(반지름 410). 키캡은 그 안에 든다.
const CAP = 560, CAP_R = 130, SIDE = 28;
const capX = (S - CAP) / 2, capY = (S - CAP - SIDE) / 2;

// '가'(큰 글자)와 'A'를 한 줄로 이어 붙여 키캡 윗면 중앙에 맞춘다.
function glyphPath() {
  const sizeKo = 300, sizeEn = 330, gap = 14;
  const ko = font.getPath('가', 0, 0, sizeKo), en = font.getPath('A', 0, 0, sizeEn);
  const kb = ko.getBoundingBox(), eb = en.getBoundingBox();
  const w = (kb.x2 - kb.x1) + gap + (eb.x2 - eb.x1);
  const x0 = S / 2 - w / 2, cy = capY + CAP / 2;
  // 같은 기준선에 두 글자를 놓고, 전체 높이의 중앙을 윗면 세로 중앙에 맞춘다.
  const base = Math.max(kb.y2, eb.y2), top = Math.min(kb.y1, eb.y1);
  const dy = cy - (base + top) / 2;
  const p1 = font.getPath('가', x0 - kb.x1, dy, sizeKo);
  const p2 = font.getPath('A', x0 + (kb.x2 - kb.x1) + gap - eb.x1, dy, sizeEn);
  return p1.toPathData(2) + ' ' + p2.toPathData(2);
}

function svg({ rounded }) {
  const bg = rounded
    ? `<rect width="${S}" height="${S}" rx="224" fill="${brand.iconBg}"/>`
    : `<rect width="${S}" height="${S}" fill="${brand.iconBg}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">
${bg}
<rect x="${capX}" y="${capY + SIDE}" width="${CAP}" height="${CAP}" rx="${CAP_R}" fill="${brand.keycapSide}"/>
<rect x="${capX}" y="${capY}" width="${CAP}" height="${CAP}" rx="${CAP_R}" fill="${brand.keycap}"/>
<path d="${glyphPath()}" fill="${brand.glyph}"/>
</svg>
`;
}

const anySvg = svg({ rounded: true });
const fullSvg = svg({ rounded: false });
writeFileSync(out('icon.svg'), anySvg);
writeFileSync(out('icon-maskable.svg'), fullSvg);

const png = (src, size, file) => sharp(Buffer.from(src)).resize(size, size).png({ compressionLevel: 9 }).toFile(out(file));
await Promise.all([
  png(fullSvg, 180, 'apple-touch-icon.png'), // iOS 가 직접 마스크하므로 꽉 찬 정사각형
  png(anySvg, 192, 'icon-192.png'),
  png(anySvg, 512, 'icon-512.png'),
  png(fullSvg, 192, 'icon-maskable-192.png'),
  png(fullSvg, 512, 'icon-maskable-512.png'),
  png(anySvg, 32, 'favicon-32.png'),
]);
console.log('icons ok');
