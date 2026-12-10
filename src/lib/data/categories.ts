// 문장 카테고리. 문장 데이터(sentences.ts)와 달리 작아서 처음부터 읽는다. 순서는 설정 화면의 표시 순서다.
export interface Category { id: string; label: string }

export const CATEGORIES: readonly Category[] = [
  { id: 'proverb', label: '속담·격언' },
  { id: 'daily', label: '일상' },
  { id: 'nature', label: '자연·여행' },
  { id: 'work', label: '업무·학교' },
  { id: 'tech', label: '과학·기술' },
  { id: 'thought', label: '생각·교훈' },
  { id: 'symbols', label: '숫자·기호' },
  { id: 'drill', label: '소리·철자' },
  { id: 'growth', label: '자기계발·학습' },
  { id: 'ai', label: 'AI 활용' },
  { id: 'spacing', label: '띄어쓰기' },
];

export const categoryLabel = (id: string): string => CATEGORIES.find((c) => c.id === id)?.label ?? id;
