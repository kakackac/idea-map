import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { AppRoutes } from '../App'
import { sampleData } from '../model/sample'
import { useStore } from '../store/store'

beforeEach(() => {
  useStore.setState({ ...sampleData(), saveFailed: false, hist: null })
})

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  )
const sectorButtons = () => within(screen.getByRole('navigation', { name: '섹터' })).getAllByRole('button').filter((b) => !b.classList.contains('edit')).map((b) => b.textContent)

test('sector buttons show names and note counts in order', () => {
  open('/app/dev')
  expect(sectorButtons()).toEqual(['자유 1', '컨텐츠 1', '개발 2', '창업 1', '예술 1', '+ 섹터'])
  expect(screen.getByRole('button', { name: '개발 2' })).toHaveAttribute('aria-current', 'page')
})

test('a new sector can be added with a template and becomes current', async () => {
  const user = userEvent.setup()
  const { container } = open('/app/dev')
  await user.click(screen.getByRole('button', { name: '+ 섹터' }))
  await user.type(screen.getByLabelText('섹터 이름'), '여행')
  await user.selectOptions(screen.getByLabelText('질문 템플릿'), 'study')
  await user.click(screen.getByRole('button', { name: '저장' }))
  expect(screen.getByRole('button', { name: '여행 0' })).toHaveAttribute('aria-current', 'page')
  expect(useStore.getState().sectors.at(-1)).toMatchObject({ name: '여행', tpl: 'study' })
  const cards = container.querySelectorAll('.card')
  expect(cards).toHaveLength(1)
  expect(cards[0]).toHaveTextContent('+ 새 아이디어')
})

test('deleting a sector that has notes warns how many go with it, and then removes them', async () => {
  const user = userEvent.setup()
  open('/app/dev')
  await user.click(screen.getByRole('button', { name: '개발 섹터 편집' }))
  await user.click(screen.getByRole('button', { name: '섹터 삭제' }))
  expect(screen.getByText('"개발" 섹터와 그 안의 노트 2개가 함께 지워지고 되돌릴 수 없어요.')).toBeInTheDocument()
  expect(useStore.getState().sectors.some((s) => s.k === 'dev')).toBe(true)
  await user.click(screen.getByRole('button', { name: '노트 2개와 함께 삭제' }))
  expect(useStore.getState().sectors.some((s) => s.k === 'dev')).toBe(false)
  expect(useStore.getState().ideas.some((i) => i.s === 'dev')).toBe(false)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('button', { name: '자유 1' })).toHaveAttribute('aria-current', 'page')
})

test('the sector in view has an edit button beside it, also while a note is open', async () => {
  const user = userEvent.setup()
  open('/app/dev/1')
  await user.click(screen.getByRole('button', { name: '개발 섹터 편집' }))
  expect(screen.getByRole('dialog', { name: '섹터 편집' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '섹터 삭제' }))
  await user.click(screen.getByRole('button', { name: '취소' }))
  expect(useStore.getState().sectors.some((s) => s.k === 'dev')).toBe(true)
})

test('the question templates of a sector are listed by name only', async () => {
  const user = userEvent.setup()
  open('/app/dev')
  await user.click(screen.getByRole('button', { name: '+ 섹터' }))
  expect(within(screen.getByLabelText('질문 템플릿')).getAllByRole('option').map((o) => o.textContent)).toEqual(['자유 (빈 노트)', '컨텐츠', '개발 (게임·앱)', '창업', '예술', '공부·리서치', '일반 기획'])
})

test('the overview lists the notes of the sector', () => {
  const { container } = open('/app/dev')
  expect(container.querySelectorAll('.card')).toHaveLength(3)
  expect(screen.getAllByText('중력을 돌리는 퍼즐 게임').length).toBeGreaterThan(0)
})

test('an unknown sector or note falls back to something that exists', () => {
  open('/app/nope/12345')
  expect(screen.getByRole('button', { name: '개발 2' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('button', { name: '개발 섹터 편집' })).toBeInTheDocument()
})

test('a new idea opens as a note with its first question ready to answer', async () => {
  const user = userEvent.setup()
  open('/app/dev')
  await user.click(screen.getByRole('tab', { name: '+ 새 아이디어' }))
  await user.type(screen.getByLabelText('아이디어 제목'), '리듬 게임')
  await user.click(screen.getByRole('button', { name: '만들기' }))
  expect(screen.getByRole('tab', { name: '리듬 게임' })).toHaveAttribute('aria-selected', 'true')
  expect(screen.getByLabelText('블록 제목')).toHaveValue('핵심')
})

test('a note is deleted from its settings, with a second press; nothing at the foot of the page deletes or edits', async () => {
  const user = userEvent.setup()
  open('/app/dev/2')
  expect(screen.queryByRole('button', { name: '이 아이디어 삭제' })).toBeNull()
  expect(screen.queryByRole('button', { name: '이 섹터 편집' })).toBeNull()
  await user.click(screen.getByRole('button', { name: '아이디어 정리 노트 앱 노트 설정' }))
  await user.click(within(screen.getByRole('dialog', { name: '노트 설정' })).getByRole('button', { name: '이 아이디어 삭제' }))
  expect(useStore.getState().ideas.some((i) => i.id === 2)).toBe(true)
  await user.click(screen.getByRole('button', { name: '한 번 더 누르면 삭제' }))
  expect(useStore.getState().ideas.some((i) => i.id === 2)).toBe(false)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('button', { name: '개발 1' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('tab', { name: '전체 보기' })).toHaveAttribute('aria-selected', 'true')
})

test('deleting from settings a note that is not the one open leaves the open one in view', async () => {
  const user = userEvent.setup()
  open('/app/dev/1')
  await user.click(screen.getByRole('button', { name: '아이디어 정리 노트 앱 노트 설정' }))
  await user.click(screen.getByRole('button', { name: '이 아이디어 삭제' }))
  await user.click(screen.getByRole('button', { name: '한 번 더 누르면 삭제' }))
  expect(useStore.getState().ideas.some((i) => i.id === 2)).toBe(false)
  expect(screen.getByRole('tab', { name: '중력을 돌리는 퍼즐 게임' })).toHaveAttribute('aria-selected', 'true')
})

test('a note whose blocks were all deleted still opens', () => {
  useStore.setState({ ideas: useStore.getState().ideas.map((i) => (i.id === 2 ? { ...i, blocks: [], links: [] } : i)) })
  open('/app/dev/2')
  expect(screen.getByRole('tab', { name: '아이디어 정리 노트 앱' })).toHaveAttribute('aria-selected', 'true')
})

test('a notice appears when saving to the device failed', () => {
  useStore.setState({ saveFailed: true })
  open('/app/dev')
  expect(screen.getByRole('alert')).toHaveTextContent('저장 공간이 부족해 이 기기에 저장하지 못했어요. 사진을 줄이거나 내보내기로 보관해 주세요.')
})

test('a notice says when stored notes could not be read and were set aside', () => {
  useStore.setState({ setAside: true })
  open('/app/dev')
  expect(screen.getByText(/저장돼 있던 노트를 읽지 못해 예시 노트로 시작했어요/)).toBeInTheDocument()
  useStore.setState({ setAside: false })
})

test('a deleted block comes back with undo and goes again with redo; no notice pops up', async () => {
  const user = userEvent.setup()
  const { container } = open('/app/dev/1')
  const count = () => container.querySelectorAll('.sheet .world > .blk').length
  const n = count()
  expect(screen.getByRole('button', { name: '되돌리기' })).toBeDisabled()
  await user.dblClick(container.querySelector('.sheet .world > .blk h3')!)
  await user.click(await screen.findByRole('button', { name: '삭제' }))
  expect(count()).toBe(n - 1)
  expect(screen.queryByRole('status')).toBeNull()
  await user.click(screen.getByRole('button', { name: '되돌리기' }))
  expect(count()).toBe(n)
  await user.click(screen.getByRole('button', { name: '다시 하기' }))
  expect(count()).toBe(n - 1)
})

test('Ctrl+Z undoes and Ctrl+Shift+Z or Ctrl+Y redoes, but not while typing in a field', async () => {
  const user = userEvent.setup()
  open('/app/dev/1')
  const title = () => useStore.getState().ideas.find((i) => i.id === 1)!.t
  const t0 = title()
  act(() => useStore.getState().renameIdea(1, '바꾼 제목'))
  await user.keyboard('{Control>}z{/Control}')
  expect(title()).toBe(t0)
  await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}')
  expect(title()).toBe('바꾼 제목')
  await user.keyboard('{Control>}z{/Control}')
  await user.keyboard('{Control>}y{/Control}')
  expect(title()).toBe('바꾼 제목')
  await user.click(screen.getByRole('button', { name: '검색' }))
  await user.keyboard('{Control>}z{/Control}')
  expect(title()).toBe('바꾼 제목')
})

test('search finds a line in another sector and opens that note at the block', async () => {
  const user = userEvent.setup()
  const { container } = open('/app/free')
  await user.click(screen.getByRole('button', { name: '검색' }))
  await user.type(screen.getByRole('searchbox', { name: '노트 검색' }), '90도')
  const hit = await screen.findByRole('button', { name: /90도씩 돌려/ })
  expect(hit).toHaveTextContent('중력을 돌리는 퍼즐 게임')
  await user.click(hit)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('tab', { name: '중력을 돌리는 퍼즐 게임' })).toHaveAttribute('aria-selected', 'true')
  expect(container.querySelector('.blk[data-b="101"]')).toHaveClass('found')
})

test('a search with no match says so', async () => {
  const user = userEvent.setup()
  open('/app/dev')
  await user.click(screen.getByRole('button', { name: '검색' }))
  await user.type(screen.getByRole('searchbox', { name: '노트 검색' }), '없는말없는말')
  expect(screen.getByText('찾은 것이 없어요.')).toBeInTheDocument()
})

const strokeOn = (world: Element, pts: [number, number][]) => {
  fireEvent.pointerDown(world, { pointerId: 1, pointerType: 'mouse', clientX: pts[0][0], clientY: pts[0][1] })
  for (const q of pts.slice(1)) fireEvent.pointerMove(window, { pointerId: 1, pointerType: 'mouse', clientX: q[0], clientY: q[1] })
  fireEvent.pointerUp(window, { pointerId: 1, pointerType: 'mouse', clientX: pts[pts.length - 1][0], clientY: pts[pts.length - 1][1] })
}
const ink = () => useStore.getState().ideas.find((i) => i.id === 2)!.strokes

test('the drawing tab draws; undo takes a stroke away and redo brings it back', async () => {
  const user = userEvent.setup()
  const { container } = open('/app/dev/2')
  await user.click(screen.getByRole('button', { name: '그리기' }))
  expect(screen.getByRole('button', { name: '펜' })).toHaveAttribute('aria-pressed', 'true')
  const world = container.querySelector('.world')!
  strokeOn(world, [[900, 600], [950, 600]])
  await user.click(screen.getByRole('button', { name: '직선' }))
  strokeOn(world, [[900, 700], [950, 760]])
  expect(ink()).toHaveLength(2)
  await user.click(screen.getByRole('button', { name: '되돌리기' }))
  expect(ink()).toHaveLength(1)
  await user.click(screen.getByRole('button', { name: '다시 하기' }))
  expect(ink()).toHaveLength(2)
  expect(ink()[1].sh).toBe(true)
})

test('each pen remembers its own colour and width', async () => {
  const user = userEvent.setup()
  const { container } = open('/app/dev/2')
  await user.click(screen.getByRole('button', { name: '그리기' }))
  await user.click(screen.getByRole('button', { name: '펜 색 빨강' }))
  await user.click(screen.getByRole('button', { name: '형광펜' }))
  expect(screen.getByRole('button', { name: '펜 색 노랑' })).toHaveAttribute('aria-pressed', 'true')
  strokeOn(container.querySelector('.world')!, [[900, 600], [950, 600]])
  expect(ink()[0]).toMatchObject({ t: 'hl', c: '#facc15' })
  await user.click(screen.getByRole('button', { name: '펜' }))
  expect(screen.getByRole('button', { name: '펜 색 빨강' })).toHaveAttribute('aria-pressed', 'true')
})

test('strokes picked with the lasso can be recoloured, copied and deleted', async () => {
  const user = userEvent.setup()
  useStore.getState().setStrokes(2, [{ p: [[900, 600], [940, 640]], c: 'ink', s: 2 }])
  const { container } = open('/app/dev/2')
  await user.click(screen.getByRole('button', { name: '그리기' }))
  await user.click(screen.getByRole('button', { name: '올가미' }))
  // The note opens at 80% in the test window, so this press lands on the paper at (920, 621): on the stroke.
  strokeOn(container.querySelector('.world')!, [[736, 497]])
  await user.click(screen.getByRole('button', { name: '펜 색 파랑' }))
  expect(ink()[0].c).toBe('blue')
  await user.click(screen.getByRole('button', { name: '선택 복제' }))
  expect(ink()).toHaveLength(2)
  await user.click(screen.getByRole('button', { name: '선택 삭제' }))
  expect(ink()).toHaveLength(1)
  expect(screen.queryByRole('button', { name: '선택 삭제' })).toBeNull()
  await user.click(screen.getByRole('button', { name: '선택' }))
  expect(screen.getByRole('button', { name: '선택' })).toHaveAttribute('aria-pressed', 'true')
})

test('inside the app the name is not shown; a small mark leads back to the first screen', () => {
  open('/app/dev')
  expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
  expect(screen.queryByText('씨앗')).toBeNull()
  expect(screen.queryByText('아이디어를 심고 마인드맵으로 키우는 노트')).toBeNull()
  expect(screen.getByRole('link', { name: '처음 화면' })).toHaveAttribute('href', '/')
})

test('+ 템플릿 shows only this sector’s templates, each as a card with a picture, and starts a note from the one picked', async () => {
  const user = userEvent.setup()
  open('/app/dev')
  await user.click(screen.getByRole('tab', { name: '+ 템플릿' }))
  const dlg = screen.getByRole('dialog', { name: '개발 템플릿' })
  const cards = within(dlg).getAllByRole('button').filter((b) => b.classList.contains('tcard'))
  expect(cards).toHaveLength(6)
  for (const c of cards) expect(c.querySelector('.mini .blk')).not.toBeNull()
  expect(within(dlg).queryByRole('button', { name: /여행 계획/ })).toBeNull()
  expect(within(dlg).getByRole('button', { name: /게임 기획서/ })).toHaveTextContent('핵심 루프, 조작, 스테이지, 일정')
  await user.click(within(dlg).getByRole('button', { name: /게임 기획서/ }))
  // The title starts as the template's name, ready to be typed over.
  expect(screen.getByLabelText('아이디어 제목')).toHaveValue('게임 기획서')
  await user.clear(screen.getByLabelText('아이디어 제목'))
  await user.type(screen.getByLabelText('아이디어 제목'), '리듬 게임')
  await user.click(screen.getByRole('button', { name: '만들기' }))
  expect(screen.getByRole('tab', { name: '리듬 게임' })).toHaveAttribute('aria-selected', 'true')
  const made = useStore.getState().ideas.find((i) => i.t === '리듬 게임')!
  expect(made.s).toBe('dev')
  expect(made.blocks.map((b) => b.title)).toContain('핵심 루프')
})

test('from the title step one can go back and pick another template', async () => {
  const user = userEvent.setup()
  open('/app/art')
  await user.click(screen.getByRole('tab', { name: '+ 템플릿' }))
  await user.click(screen.getByRole('button', { name: /연습 기록/ }))
  await user.click(screen.getByRole('button', { name: '다른 템플릿' }))
  expect(screen.getByRole('button', { name: /전시·공모전 준비/ })).toBeInTheDocument()
})

test('each note tab has a settings button; the paper’s pattern and colour are chosen there, per note', async () => {
  const user = userEvent.setup()
  const { container } = open('/app/dev/1')
  const world = () => container.querySelector('.sheet .world')!
  expect(world()).not.toHaveAttribute('data-bg')
  await user.click(screen.getByRole('button', { name: '중력을 돌리는 퍼즐 게임 노트 설정' }))
  const dlg = screen.getByRole('dialog', { name: '노트 설정' })
  expect(within(dlg).getByRole('radio', { name: '모눈' })).toBeChecked()
  await user.click(within(dlg).getByRole('radio', { name: '줄' }))
  await user.click(within(dlg).getByRole('radio', { name: '크림' }))
  expect(world()).toHaveAttribute('data-bg', 'lines')
  expect(world()).toHaveAttribute('data-paper', 'cream')
  expect(useStore.getState().ideas.find((i) => i.id === 2)!.bg).toBeUndefined()
  await user.click(within(dlg).getByRole('button', { name: '닫기' }))
  await user.click(screen.getByRole('button', { name: '아이디어 정리 노트 앱 노트 설정' }))
  expect(within(screen.getByRole('dialog', { name: '노트 설정' })).getByRole('radio', { name: '모눈' })).toBeChecked()
})

test('the terms and privacy policy are one page, reached from settings and not from the foot of the app', async () => {
  open('/app/dev')
  expect(screen.queryByRole('link', { name: /이용약관|개인정보/ })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: '설정' }))
  await userEvent.click(screen.getByRole('link', { name: '이용약관 및 개인정보처리방침' }))
  expect(screen.getByRole('heading', { level: 1, name: '이용약관 및 개인정보처리방침' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 2, name: '이용약관' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 2, name: '개인정보처리방침' })).toBeInTheDocument()
})

test.each(['/privacy', '/terms', '/legal'])('the old address %s still shows the combined page', (path) => {
  open(path)
  expect(screen.getByRole('heading', { level: 1, name: '이용약관 및 개인정보처리방침' })).toBeInTheDocument()
})
