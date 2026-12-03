import { SECTOR_COLORS, blocksFromTemplate, makeBlock } from './templates'
import type { Block, Data, Idea, TemplateKey } from './types'

/** The example notes a first-time visitor sees. */
export function sampleData(): Data {
  let uid = 100
  const id = () => ++uid
  // Extra blocks are made after the template blocks so that ids rise in the order blocks appear on the note.
  const mk = (n: number, s: TemplateKey, t: string, answers: string[][], extra: () => Block[] = () => []): Idea => ({
    id: n,
    s,
    t,
    blocks: [...blocksFromTemplate(s, id, answers), ...extra()],
    links: [],
    strokes: [],
  })

  const ideas: Idea[] = [
    mk(1, 'dev', '중력을 돌리는 퍼즐 게임', [
      ['방의 중력을 ==90도씩 돌려== 출구로 가는 퍼즐 플랫포머'],
      ['퍼즐 좋아하는 20~30대', 'PC(스팀) 먼저, 나중에 스위치', '~~모바일 동시 출시~~'],
      ['벽이 바닥이 되는 순간의 =="아하!"==', '회전 → 낙하 → 위치 확인 반복', '상자, 물, 적도 함께 떨어짐'],
      ['Unity 2D', '회전 연출 0.3초, 카메라도 같이 회전', '레벨 에디터 필요'],
      ['위아래만 바뀌는 게임은 많지만 4방향은 드묾', '물체끼리 연쇄 낙하'],
      ['회전 + 낙하만 되는 방 1개 만들기', '__친구 3명__에게 테스트'],
    ], () => [
      makeBlock(id(), 'math', '예상 매출', ['가격 12,000원 × 판매 3,000장 × 정산 70%', '12000 * 3000 * 0.7'], 'g'),
      makeBlock(id(), 'chart', '개발 기간 (주)', [], 'b', { kind: 'bar', rows: [['프로토타입', '3'], ['레벨 40개', '10'], ['아트·사운드', '8'], ['출시 준비', '4']] }),
      makeBlock(id(), 'table', '월드 구성', [], 'o', { sum: true, cells: [['월드', '새 장치', '방 수'], ['1 창고', '상자', '10'], ['2 수로', '물', '10'], ['3 공장', '컨베이어', '10'], ['4 탑', '적', '10']] }),
      makeBlock(id(), 'link', '참고: 레벨 디자인 강연', ['https://www.youtube.com/results?search_query=puzzle+level+design+gdc', '퍼즐 난이도 곡선 참고'], 'p'),
    ]),
    mk(2, 'dev', '아이디어 정리 노트 앱', [
      ['섹터별로 아이디어를 노트 한 장에 정리'],
      ['사이드 프로젝트 하는 사람'],
      ['섹터 페이지', '질문 템플릿', '노트필기 화면'],
      [],
      [],
      ['프로토타입 피드백 받기'],
    ]),
    mk(3, 'content', '1분 게임 개발 일지 숏폼', [
      ['혼자 게임 만드는 과정을 매일 1분으로'],
      ['게임 개발 입문자', '인디 게임 팬'],
      ['유튜브 쇼츠, 인스타 릴스'],
      [],
      [],
      [],
    ], () => [
      makeBlock(id(), 'chart', '채널별 예상 비중', [], 'p', { kind: 'pie', rows: [['쇼츠', '60'], ['릴스', '30'], ['틱톡', '10']] }),
    ]),
    mk(4, 'biz', '인디 게임 굿즈 소량 제작', [
      ['소규모 개발사는 굿즈 최소 수량이 부담'],
      ['100개 이하 소량 제작 대행'],
      [],
      ['소량 전문', '디자인 템플릿 제공'],
      ['건당 수수료 15%'],
      ['인디 개발자 5명 인터뷰'],
    ], () => [
      makeBlock(id(), 'chart', '월 주문 목표', [], 'g', { kind: 'line', rows: [['1월', '4'], ['2월', '7'], ['3월', '12'], ['4월', '20']] }),
    ]),
    mk(5, 'art', '도시의 밤 픽셀아트 연작', [
      ['잠든 도시의 작은 불빛들'],
      ['조용함, 약간의 외로움'],
      [],
      ['픽셀아트 64×64'],
      ['인스타 연재'],
      [],
    ]),
    mk(6, 'free', '주말 보드게임 모임', [['친구들과 한 달에 한 번', '장소는 우리 집 또는 보드게임 카페']]),
  ]

  const first = ideas[0]
  const f = (title: string) => first.blocks.find((b) => b.title === title)!.id
  first.links = [
    { a: f('핵심'), b: f('타깃') },
    { a: f('타깃'), b: f('핵심 기능·재미') },
    { a: f('핵심 기능·재미'), b: f('구현') },
    { a: f('구현'), b: f('예상 매출') },
  ]

  return {
    sectors: [
      { k: 'free', name: '자유', c: SECTOR_COLORS[0], tpl: 'free' },
      { k: 'content', name: '컨텐츠', c: SECTOR_COLORS[1], tpl: 'content' },
      { k: 'dev', name: '개발', c: SECTOR_COLORS[2], tpl: 'dev' },
      { k: 'biz', name: '창업', c: SECTOR_COLORS[3], tpl: 'biz' },
      { k: 'art', name: '예술', c: SECTOR_COLORS[4], tpl: 'art' },
    ],
    ideas,
  }
}
