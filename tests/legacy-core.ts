// legacy/typings.html 의 core 스크립트를 잘라 원본 TP 객체를 그대로 평가해 돌려준다.
// 원본 끝의 `if (typeof module ...)` 줄을 위해 module 인자를 넘긴다.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// 원본 TP 는 동적 객체라서 느슨한 타입으로 받는다. 비교 대상은 테스트가 직접 확인한다.
export type LegacyTP = Record<string, any>;

const HTML_PATH = fileURLToPath(new URL('../legacy/typings.html', import.meta.url));

export function loadLegacyTP(): LegacyTP {
  const html = readFileSync(HTML_PATH, 'utf8');
  const m = /<script>(\/\* ===== core[\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error('legacy/typings.html 에서 core 스크립트를 찾지 못했다');
  return new Function('module', m[1] + ';\nreturn TP;')({}) as LegacyTP;
}
