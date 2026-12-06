import type { Block, BlockType, ColorKey, FontKey, PaperPattern, PaperTint, PenColor, Preset, TemplateKey } from './types'

export const TEMPLATES: Record<TemplateKey, { name: string; secs: [title: string, color: ColorKey, hint: string][] }> = {
  free: { name: '자유 (빈 노트)', secs: [['아이디어', 'y', '떠오르는 대로 적어보세요']] },
  content: {
    name: '컨텐츠',
    secs: [
      ['핵심 메시지', 'y', '이 컨텐츠로 전하고 싶은 한 가지'],
      ['타깃', 'p', '누가 보고, 왜 끝까지 볼까?'],
      ['형식과 채널', 'b', '유튜브, 블로그, 웹툰, 숏폼…'],
      ['차별점', 'g', '비슷한 채널과 다른 점'],
      ['제작 계획', 'o', '주기, 분량, 필요한 장비'],
      ['다음 단계', 'v', '이번 주에 만들 첫 편'],
    ],
  },
  dev: {
    name: '개발 (게임·앱)',
    secs: [
      ['핵심', 'y', '한 문장으로, 무엇을 만드나?'],
      ['타깃', 'p', '누가 쓰거나 플레이하나?'],
      ['핵심 기능·재미', 'g', '이것만 있으면 되는 3가지'],
      ['구현', 'b', '플랫폼, 기술, 어려운 부분'],
      ['참고작과 차별점', 'o', '비슷한 것과 다른 점'],
      ['다음 단계', 'v', '가장 먼저 만들어 볼 것'],
    ],
  },
  biz: {
    name: '창업',
    secs: [
      ['고객과 문제', 'y', '돈을 낼 만큼 아픈 문제인가?'],
      ['해결책', 'g', '고객이 얻는 결과'],
      ['시장', 'b', '대략 몇 명, 얼마?'],
      ['경쟁과 우위', 'p', '왜 우리가 이길 수 있나?'],
      ['수익 모델', 'o', '누가, 얼마를, 어떻게?'],
      ['검증 첫 단계', 'v', '이번 주에 확인할 것'],
    ],
  },
  art: {
    name: '예술',
    secs: [
      ['주제', 'y', '무엇을 말하고 싶나?'],
      ['감정과 분위기', 'p', '보는 사람이 느낄 것'],
      ['영감', 'o', '참고 작품, 장면, 기억'],
      ['매체와 재료', 'b', '그림, 사진, 음악, 설치…'],
      ['보여줄 곳', 'g', '전시, SNS, 공모전'],
      ['다음 단계', 'v', '첫 스케치나 습작'],
    ],
  },
  study: {
    name: '공부·리서치',
    secs: [
      ['주제', 'y', '무엇을 알고 싶나?'],
      ['이미 아는 것', 'g', '지금 알고 있는 것'],
      ['궁금한 것', 'p', '답을 찾고 싶은 질문'],
      ['자료', 'b', '책, 영상, 링크'],
      ['정리', 'o', '배운 것을 내 말로'],
      ['다음 단계', 'v', '다음에 볼 것'],
    ],
  },
  plan: {
    name: '일반 기획',
    secs: [
      ['무엇인가', 'y', '한 문장으로'],
      ['왜 하고 싶나', 'p', '끌리는 이유'],
      ['필요한 것', 'b', '시간, 돈, 사람, 기술'],
      ['다음 단계', 'v', '오늘 할 수 있는 가장 작은 일'],
    ],
  },
}

export const SECTOR_COLORS = ['#14a38b', '#ff6b8b', '#3d7bff', '#f0a000', '#9b6bff', '#ef5350', '#0ea5e9', '#84cc16']
export const COLORS: ColorKey[] = ['y', 'p', 'g', 'b', 'o', 'v']
export const FONTS: Record<FontKey, [name: string, css: string]> = {
  hand: ['손글씨', 'Gaegu,cursive'],
  pen: ['펜글씨', "'Nanum Pen Script',Gaegu,cursive"],
  sans: ['또박또박', "'IBM Plex Sans KR',sans-serif"],
}
export const FONT_SIZES = [0.8, 1, 1.25, 1.5, 1.9]
export const PEN_COLORS: Record<PenColor, string> = { ink: 'var(--ink)', red: '#ef4444', blue: '#3d7bff', green: '#16a34a' }
export const PEN_WIDTHS = [1.6, 2.6, 4.5, 8]
export const HL_WIDTHS = [10, 16, 24]
/** The colours offered for pens: the four named ones follow the screen mode's ink, the rest are fixed. */
export const PALETTE: [color: string, name: string][] = [
  ['ink', '검정'],
  ['red', '빨강'],
  ['#f97316', '주황'],
  ['#facc15', '노랑'],
  ['green', '초록'],
  ['blue', '파랑'],
  ['#8b5cf6', '보라'],
  ['#ec4899', '분홍'],
  ['#92400e', '갈색'],
  ['#9ca3af', '회색'],
]
export const PAPER_PATTERNS: [PaperPattern, string][] = [['grid', '모눈'], ['lines', '줄'], ['dots', '점'], ['plain', '무지']]
export const PAPER_TINTS: [PaperTint, string][] = [['white', '기본'], ['cream', '크림'], ['mint', '민트'], ['sky', '하늘'], ['pink', '분홍'], ['gray', '회색']]
export const DEFAULT_WIDTH = 246

export const TYPES: Record<BlockType, { name: string; title: string; tip: string; icon: string }> = {
  text: { name: '메모', title: '새 메모', tip: '글자를 끌어서 고른 뒤 밑줄, 취소선, 형광펜을 누르세요.', icon: 'M4 6h16M4 12h16M4 18h10' },
  math: { name: '수식', title: '계산', tip: '한 줄에 식 하나. 12000 * 300 * 0.7 처럼 숫자만 쓰면 답을 계산해요.', icon: 'M5 7h6M8 4v6M14 7h5M5 17l5-5M5 12l5 5M14 15h5M14 19h5' },
  chart: { name: '그래프', title: '그래프', tip: '왼쪽 칸에 이름, 오른쪽 칸에 숫자를 적어요.', icon: 'M4 20V4M4 20h16M8 20v-6M13 20V8M18 20v-9' },
  table: { name: '표', title: '표', tip: '칸을 눌러 바로 적어요. 첫 줄은 제목 줄이에요.', icon: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14' },
  image: { name: '사진', title: '사진', tip: '아래에 사진 설명을 적을 수 있어요.', icon: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M14 9a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0' },
  link: { name: '영상·링크', title: '참고 영상', tip: '첫 줄에 주소(https://…)를 붙여 넣어요. 둘째 줄부터는 메모예요.', icon: 'M4 6h16v12H4zM10 9.5v5l4.5-2.5z' },
}

export const PRESETS: { table: Preset[]; chart: Preset[] } = {
  table: [
    { n: '빈 표', d: '3칸 × 3줄', x: { cells: [['', '', ''], ['', '', ''], ['', '', '']] } },
    { n: '비교표', d: '항목별 장점과 단점', x: { title: '비교', cells: [['항목', '장점', '단점'], ['A', '', ''], ['B', '', '']] } },
    { n: '일정표', d: '할 일, 기한, 상태', x: { title: '일정', cells: [['할 일', '기한', '상태'], ['', '', ''], ['', '', '']] } },
    { n: '예산표', d: '금액 합계를 자동으로 계산', x: { title: '예산', sum: true, cells: [['항목', '금액'], ['', ''], ['', '']] } },
  ],
  chart: [
    { n: '막대 그래프', d: '항목끼리 크기 비교', x: { kind: 'bar', rows: [['A', '3'], ['B', '5'], ['C', '2']] } },
    { n: '선 그래프', d: '시간에 따른 변화', x: { kind: 'line', rows: [['1월', '10'], ['2월', '14'], ['3월', '12'], ['4월', '18']] } },
    { n: '원 그래프', d: '전체에서 차지하는 비율', x: { kind: 'pie', rows: [['A', '50'], ['B', '30'], ['C', '20']] } },
  ],
}

export function makeBlock(
  id: number,
  type: BlockType,
  title: string,
  lines: string[] = [],
  c: ColorKey = 'y',
  extra: Partial<Block> = {},
): Block {
  return { id, type, title, lines, c, x: null, y: null, w: DEFAULT_WIDTH, ...extra }
}

export function blocksFromTemplate(tpl: TemplateKey, nextId: () => number, answers?: string[][]): Block[] {
  return (TEMPLATES[tpl] ?? TEMPLATES.plan).secs.map(([title, c, hint], k) =>
    makeBlock(nextId(), 'text', title, answers?.[k] ?? [], c, { hint }),
  )
}
