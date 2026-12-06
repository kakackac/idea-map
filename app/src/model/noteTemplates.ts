import { COLORS, TEMPLATES, makeBlock } from './templates'
import type { Block, BlockType, TemplateKey } from './types'

/** One block a template lays down. */
interface Part {
  type: BlockType
  title: string
  hint?: string
  lines?: string[]
  extra?: Partial<Block>
}

export interface NoteTemplate {
  k: string
  name: string
  /** One line on when to use it. */
  d: string
  /** The kind of sector it suits. */
  group: TemplateKey
  parts: Part[]
}

const memo = (title: string, hint: string): Part => ({ type: 'text', title, hint })
const steps = (title: string, hint: string): Part => ({ type: 'text', title, hint, extra: { list: 'num' } })
const check = (title: string, lines: string[]): Part => ({ type: 'text', title, lines, extra: { list: 'check' } })
const table = (title: string, cells: string[][], sum?: boolean): Part => ({ type: 'table', title, extra: { cells, ...(sum ? { sum: true } : {}) } })
const math = (title: string, lines: string[]): Part => ({ type: 'math', title, lines })
const rows = (head: string[], n: number) => [head, ...Array.from({ length: n }, () => head.map(() => ''))]

export const GROUP_NAMES: Record<TemplateKey, string> = {
  free: '자유',
  content: '컨텐츠',
  dev: '개발 (게임·앱)',
  biz: '창업',
  art: '예술',
  study: '공부·리서치',
  plan: '일반 기획',
}

const BASE_NOTES: Record<TemplateKey, [name: string, d: string]> = {
  free: ['빈 노트', '블록 하나로 가볍게 시작'],
  content: ['컨텐츠 기획', '메시지, 타깃, 형식, 차별점을 차례로'],
  dev: ['게임·앱 아이디어', '핵심, 타깃, 기능, 구현을 차례로'],
  biz: ['창업 아이디어', '고객과 문제에서 검증까지'],
  art: ['작품 아이디어', '주제, 분위기, 영감, 매체'],
  study: ['공부 주제 정리', '아는 것, 궁금한 것, 자료, 정리'],
  plan: ['간단 기획', '무엇을, 왜, 필요한 것, 다음 단계'],
}

/** The seven templates sectors have always had, under their own keys. */
const base: NoteTemplate[] = (Object.keys(TEMPLATES) as TemplateKey[]).map((k) => ({
  k,
  name: BASE_NOTES[k][0],
  d: BASE_NOTES[k][1],
  group: k,
  parts: TEMPLATES[k].secs.map(([title, , hint]) => memo(title, hint)),
}))

const more: NoteTemplate[] = [
  // 자유
  {
    k: 'free-storm', name: '브레인스토밍', d: '쏟아 내고, 묶고, 고르기', group: 'free',
    parts: [memo('주제', '무엇에 대해 떠올려 볼까?'), memo('떠오르는 대로', '좋고 나쁨을 따지지 말고 전부 적기'), memo('비슷한 것끼리', '묶어 보면 보이는 방향'), memo('골라낸 것', '지금 가장 끌리는 세 가지'), memo('다음 단계', '바로 해 볼 수 있는 일')],
  },
  {
    k: 'free-todo', name: '할 일 목록', d: '오늘, 이번 주, 언젠가로 나눈 체크리스트', group: 'free',
    parts: [check('오늘', ['가장 중요한 일 하나', '']), check('이번 주', ['', '']), check('언젠가', ['']), memo('메모', '하다가 떠오른 것')],
  },
  {
    k: 'free-compare', name: '장단점 비교', d: '고민되는 선택지를 표로', group: 'free',
    parts: [memo('고민', '무엇을 정해야 하나?'), table('비교', [['선택지', '장점', '단점'], ['A', '', ''], ['B', '', '']]), memo('가장 중요한 기준', '이것만은 놓칠 수 없는 것'), memo('결론', '그래서 어느 쪽?')],
  },
  {
    k: 'free-meeting', name: '회의·대화 메모', d: '안건, 나온 이야기, 결정, 할 일', group: 'free',
    parts: [memo('안건', '오늘 이야기할 것'), memo('나온 이야기', '누가 무슨 말을 했나'), memo('결정한 것', '합의한 내용'), check('할 일', ['누가 · 무엇을 · 언제까지', ''])],
  },
  // 컨텐츠
  {
    k: 'content-script', name: '영상 대본', d: '훅부터 마무리까지 한 편의 흐름', group: 'content',
    parts: [memo('제목과 썸네일', '누르고 싶게 만드는 한 줄과 한 장면'), memo('첫 10초', '왜 끝까지 봐야 하는지'), steps('본문 흐름', '장면이나 단락을 순서대로'), memo('마무리', '정리 한마디와 다음 영상 예고'), check('촬영 준비', ['장소', '장비', '소품'])],
  },
  {
    k: 'content-series', name: '연재 계획', d: '컨셉과 회차, 올리는 일정', group: 'content',
    parts: [memo('컨셉', '이 시리즈를 한 문장으로'), table('일정', rows(['회차', '주제', '올리는 날', '상태'], 4)), memo('회차 아이디어', '떠오르는 대로 모아 두기'), memo('반응 기록', '조회수, 댓글, 배운 점')],
  },
  {
    k: 'content-post', name: '블로그 글', d: '제목 후보, 목차, 자료', group: 'content',
    parts: [memo('제목 후보', '세 가지쯤 적고 고르기'), memo('읽는 사람이 얻는 것', '다 읽고 나면 무엇을 알게 되나'), steps('목차', '소제목을 순서대로'), memo('자료와 인용', '링크, 숫자, 사례'), check('올리기 전', ['맞춤법', '대표 이미지', '태그'])],
  },
  {
    k: 'content-channel', name: '채널 점검', d: '숫자로 보는 지금 상태와 다음 실험', group: 'content',
    parts: [table('이번 달 숫자', [['항목', '지난달', '이번 달'], ['구독자', '', ''], ['조회수', '', ''], ['올린 편수', '', '']]), memo('잘된 컨텐츠', '무엇이 왜 통했나'), memo('안된 컨텐츠', '무엇을 바꿔 볼까'), memo('다음 실험', '한 가지만 바꿔서 해 보기')],
  },
  // 개발
  {
    k: 'dev-game', name: '게임 기획서', d: '핵심 루프, 조작, 스테이지, 일정', group: 'dev',
    parts: [memo('한 줄 소개', '어떤 게임인가?'), steps('핵심 루프', '플레이어가 되풀이하는 행동을 순서대로'), memo('조작', '버튼과 손맛'), table('스테이지 구성', rows(['월드', '새 장치', '방 수'], 3), true), memo('아트·사운드', '분위기와 참고작'), table('개발 일정', rows(['할 일', '기간', '상태'], 4))],
  },
  {
    k: 'dev-app', name: '앱 기능 명세', d: '문제, 사용자 흐름, 화면, 꼭 필요한 기능', group: 'dev',
    parts: [memo('풀려는 문제', '누가 어떤 상황에서 불편한가'), steps('사용자 흐름', '처음 열고 목표를 이루기까지'), table('화면 목록', rows(['화면', '보여 주는 것', '할 수 있는 것'], 4)), check('꼭 필요한 기능', ['', '', '']), memo('나중에', '첫 버전에서 빼는 것'), memo('기술 메모', '플랫폼, 저장 방식, 걱정되는 부분')],
  },
  {
    k: 'dev-bug', name: '버그·개선 기록', d: '증상, 다시 일으키는 방법, 원인, 해결', group: 'dev',
    parts: [memo('증상', '무엇이 어떻게 잘못되나'), steps('다시 일으키는 방법', '이 순서대로 하면 생긴다'), memo('원인 추측', '의심 가는 곳'), memo('해결', '무엇을 바꿨나'), check('확인', ['같은 순서로 다시 해 봄', '다른 기기에서도 확인'])],
  },
  {
    k: 'dev-launch', name: '출시 체크리스트', d: '스토어에 올리기 전에 챙길 것', group: 'dev',
    parts: [check('앱', ['처음 켰을 때 흐름 확인', '오류 없이 닫히고 열림', '여러 화면 크기 확인']), check('스토어', ['이름과 설명', '화면 캡처', '아이콘', '개인정보처리방침 주소']), check('알리기', ['소개 글', '주변에 먼저 써 보게 하기']), memo('출시 후 볼 숫자', '설치, 다시 찾는 비율, 후기')],
  },
  // 창업
  {
    k: 'biz-lean', name: '린 캔버스', d: '사업 모델을 아홉 칸으로', group: 'biz',
    parts: [memo('문제', '고객의 가장 큰 문제 세 가지'), memo('고객군', '가장 먼저 쓸 사람'), memo('고유 가치', '왜 이것이어야 하나, 한 문장'), memo('해결책', '문제마다 하나씩'), memo('채널', '고객에게 닿는 길'), memo('수익원', '누가 무엇에 돈을 내나'), memo('비용', '고정비와 변동비'), memo('핵심 지표', '잘되고 있는지 보는 숫자'), memo('경쟁 우위', '쉽게 따라 할 수 없는 것')],
  },
  {
    k: 'biz-interview', name: '고객 인터뷰', d: '질문, 들은 말, 알게 된 것', group: 'biz',
    parts: [memo('만난 사람', '누구인가, 어떤 상황인가'), steps('질문', '지금은 어떻게 해결하고 있나요?'), memo('들은 말 그대로', '해석하지 말고 받아 적기'), memo('알게 된 것', '예상과 달랐던 점'), memo('다음 행동', '무엇을 바꾸거나 더 물어볼까')],
  },
  {
    k: 'biz-money', name: '손익 계산', d: '매출과 비용을 숫자로', group: 'biz',
    parts: [memo('가정', '가격, 고객 수, 다시 사는 비율'), math('월 매출', ['9900 * 300']), table('월 비용', [['항목', '금액'], ['서버', ''], ['광고', ''], ['기타', '']], true), memo('손익분기', '몇 명이면 본전인가'), memo('가장 불확실한 숫자', '먼저 확인해야 할 것')],
  },
  {
    k: 'biz-rivals', name: '경쟁사 비교', d: '비슷한 서비스와 나란히 놓고 보기', group: 'biz',
    parts: [table('비교', [['이름', '가격', '강점', '약점'], ['우리', '', '', ''], ['A', '', '', ''], ['B', '', '', '']]), memo('고객이 고르는 기준', '무엇을 보고 결정하나'), memo('우리가 이길 곳', '한 가지에 집중한다면'), memo('피할 곳', '정면으로 붙지 않을 영역')],
  },
  // 예술
  {
    k: 'art-piece', name: '작품 구상', d: '한 작품을 처음부터 끝까지', group: 'art',
    parts: [memo('제목(가제)', '부르기 쉬운 이름'), memo('말하고 싶은 것', '이 작품의 한 문장'), memo('구성', '화면, 장면, 악장'), memo('색과 질감', '떠오르는 팔레트와 재료'), memo('참고', '작품, 사진, 기억'), steps('작업 순서', '스케치부터 마감까지')],
  },
  {
    k: 'art-show', name: '전시·공모전 준비', d: '일정, 출품작, 준비물', group: 'art',
    parts: [memo('행사', '이름, 장소, 마감일'), table('일정', rows(['할 일', '기한', '상태'], 4)), table('출품작', rows(['제목', '크기·분량', '상태'], 3)), check('준비물', ['작가 노트', '작품 사진', '포장과 운반']), memo('작가 노트', '작품을 소개하는 글')],
  },
  {
    k: 'art-practice', name: '연습 기록', d: '오늘 한 것과 다음에 고칠 것', group: 'art',
    parts: [memo('오늘 한 것', '무엇을 얼마나'), memo('잘된 점', '지난번보다 나아진 것'), memo('고칠 점', '어디서 막혔나'), memo('다음 연습', '한 가지만 정하기')],
  },
  {
    k: 'art-moodboard', name: '무드보드', d: '사진과 색, 낱말로 분위기 모으기', group: 'art',
    parts: [memo('한 낱말', '이 분위기를 부른다면'), { type: 'image', title: '이미지 1', lines: [] }, { type: 'image', title: '이미지 2', lines: [] }, memo('색', '주된 색과 포인트 색'), memo('피할 것', '이 느낌은 아니다')],
  },
  // 공부·리서치
  {
    k: 'study-cornell', name: '코넬식 노트', d: '핵심어, 필기, 요약', group: 'study',
    parts: [memo('핵심어·질문', '나중에 이것만 보고 떠올리기'), memo('필기', '수업이나 책 내용'), memo('요약', '내 말로 세 줄')],
  },
  {
    k: 'study-book', name: '독서 노트', d: '인상 깊은 문장과 내 생각', group: 'study',
    parts: [memo('책', '제목, 지은이, 읽은 날'), memo('한 줄 평', '이 책을 한 문장으로'), memo('인상 깊은 문장', '쪽수와 함께'), memo('내 생각', '동의하는 점, 의문이 드는 점'), memo('해 볼 것', '읽고 나서 바꿔 볼 한 가지')],
  },
  {
    k: 'study-exam', name: '시험 계획', d: '범위, 일정, 약한 부분', group: 'study',
    parts: [memo('시험', '과목, 날짜, 범위'), table('공부 일정', rows(['날짜', '범위', '했는지'], 5)), memo('약한 부분', '자꾸 틀리는 곳'), check('시험 전날', ['틀린 문제 다시 보기', '준비물 챙기기', '일찍 자기'])],
  },
  {
    k: 'study-research', name: '리서치 질문', d: '질문에서 근거와 결론까지', group: 'study',
    parts: [memo('질문', '알아내려는 것을 한 문장으로'), memo('가설', '아마 이럴 것이다'), table('자료', rows(['출처', '말하는 것', '믿을 만한가'], 3)), memo('알아낸 것', '근거와 함께'), memo('아직 모르는 것', '다음에 찾아볼 것')],
  },
  // 일반 기획
  {
    k: 'plan-trip', name: '여행 계획', d: '일정, 예산, 준비물', group: 'plan',
    parts: [memo('어디로, 언제', '장소와 날짜, 함께 가는 사람'), table('일정', rows(['날', '오전', '오후', '저녁'], 3)), table('예산', [['항목', '금액'], ['교통', ''], ['숙소', ''], ['식비', ''], ['기타', '']], true), check('준비물', ['신분증', '충전기', '상비약']), memo('가 보고 싶은 곳', '맛집, 풍경, 가게')],
  },
  {
    k: 'plan-event', name: '행사 준비', d: '모임이나 행사를 빠짐없이', group: 'plan',
    parts: [memo('행사', '무엇을, 언제, 어디서, 몇 명'), steps('순서', '당일 진행을 시간대로'), table('맡은 일', rows(['할 일', '맡은 사람', '기한'], 4)), table('예산', [['항목', '금액'], ['장소', ''], ['음식', ''], ['기타', '']], true), check('당일 확인', ['장소 열쇠', '장비', '안내문'])],
  },
  {
    k: 'plan-goal', name: '목표와 습관', d: '이루고 싶은 것과 매주 확인', group: 'plan',
    parts: [memo('목표', '언제까지 무엇을'), memo('왜', '이루고 나면 달라지는 것'), memo('방해하는 것', '미리 떠올리고 대비하기'), check('이번 주', ['월', '화', '수', '목', '금', '토', '일']), memo('돌아보기', '잘된 것과 바꿀 것')],
  },
  {
    k: 'plan-week', name: '주간 계획', d: '이번 주에 할 일과 일정', group: 'plan',
    parts: [check('꼭 할 세 가지', ['', '', '']), table('요일별', [['요일', '할 일'], ['월', ''], ['화', ''], ['수', ''], ['목', ''], ['금', ''], ['주말', '']]), memo('약속', '날짜와 시간이 정해진 것'), memo('지난주에서 넘어온 것', '미룬 일')],
  },
]

export const NOTE_TEMPLATES: NoteTemplate[] = [...base, ...more]

/** The templates that suit a sector's kind, its own first, and all the others. */
export function templatesFor(group: TemplateKey): { fit: NoteTemplate[]; rest: NoteTemplate[] } {
  return { fit: NOTE_TEMPLATES.filter((t) => t.group === group), rest: NOTE_TEMPLATES.filter((t) => t.group !== group) }
}

/** The blocks a template starts a note with, or null when there is no such template. */
export function blocksFromNoteTemplate(k: string, nextId: () => number): Block[] | null {
  const t = NOTE_TEMPLATES.find((x) => x.k === k)
  if (!t) return null
  return t.parts.map((p, n) =>
    makeBlock(nextId(), p.type, p.title, p.lines ? [...p.lines] : [], COLORS[n % COLORS.length], {
      ...(p.hint ? { hint: p.hint } : {}),
      ...(p.type === 'table' ? { w: 290 } : {}),
      ...structuredClone(p.extra ?? {}),
    }),
  )
}
