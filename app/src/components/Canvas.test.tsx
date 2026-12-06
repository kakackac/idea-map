import { fireEvent, render } from '@testing-library/react'
import { createRef } from 'react'
import { sampleData } from '../model/sample'
import { useStore } from '../store/store'
import { Canvas } from './Canvas'

beforeEach(() => {
  useStore.setState({ ...sampleData(), saveFailed: false })
})
const idea = () => useStore.getState().ideas[0]

function draw() {
  const d = sampleData()
  const utils = render(
    <Canvas idea={idea()} sector={d.sectors[2]} mode="pen" zoom={1} pen={{ c: 'ink', s: 2.6 }} editing={null} setEditing={() => {}} onInkChange={() => {}} frame={createRef()} />,
  )
  return utils.container.querySelector('.world') as HTMLElement
}

test('a palm resting on the screen does not disturb the pen stroke', () => {
  const world = draw()
  fireEvent.pointerDown(world, { pointerId: 1, pointerType: 'pen', clientX: 10, clientY: 10, pressure: 0.5 })
  fireEvent.pointerMove(window, { pointerId: 1, pointerType: 'pen', clientX: 40, clientY: 10, pressure: 0.5 })
  fireEvent.pointerMove(window, { pointerId: 2, pointerType: 'touch', clientX: 300, clientY: 400 })
  fireEvent.pointerUp(window, { pointerId: 2, pointerType: 'touch', clientX: 300, clientY: 400 })
  expect(idea().strokes).toHaveLength(0)
  fireEvent.pointerMove(window, { pointerId: 1, pointerType: 'pen', clientX: 80, clientY: 10, pressure: 0.5 })
  fireEvent.pointerUp(window, { pointerId: 1, pointerType: 'pen', clientX: 80, clientY: 10 })
  expect(idea().strokes).toHaveLength(1)
  expect(idea().strokes[0].p.map((q) => q[0])).toEqual([10, 40, 80])
})

test('a second pointer pressed during a stroke does not start another', () => {
  const world = draw()
  fireEvent.pointerDown(world, { pointerId: 1, pointerType: 'mouse', clientX: 10, clientY: 10 })
  fireEvent.pointerDown(world, { pointerId: 2, pointerType: 'touch', clientX: 200, clientY: 200 })
  fireEvent.pointerMove(window, { pointerId: 1, pointerType: 'mouse', clientX: 50, clientY: 10 })
  fireEvent.pointerUp(window, { pointerId: 1, pointerType: 'mouse', clientX: 50, clientY: 10 })
  expect(idea().strokes).toHaveLength(1)
  expect(idea().strokes[0].p[0]).toEqual([10, 10])
})

function edit() {
  const d = sampleData()
  const setEditing = vi.fn()
  const utils = render(
    <Canvas idea={idea()} sector={d.sectors[2]} mode="edit" zoom={1} pen={{ c: 'ink', s: 2.6 }} editing={null} setEditing={setEditing} onInkChange={() => {}} frame={createRef()} />,
  )
  return { world: utils.container.querySelector('.world') as HTMLElement, setEditing }
}
const last = () => idea().blocks.at(-1)!
const paste = (data: { text?: string; files?: File[] }) => {
  const e = new Event('paste', { bubbles: true, cancelable: true })
  Object.assign(e, { clipboardData: { getData: (t: string) => (t === 'text/plain' ? (data.text ?? '') : ''), files: data.files ?? [] } })
  document.dispatchEvent(e)
  return e
}

test('double-clicking empty paper starts a memo right there', () => {
  const { world, setEditing } = edit()
  const n = idea().blocks.length
  fireEvent.doubleClick(world, { clientX: 700, clientY: 520 })
  expect(idea().blocks).toHaveLength(n + 1)
  expect(last()).toMatchObject({ type: 'text', x: 700, y: 520, bullets: false })
  expect(setEditing).toHaveBeenCalledWith(last().id)
})

test('double-clicking a block does not add another', () => {
  const { world } = edit()
  const n = idea().blocks.length
  fireEvent.doubleClick(world.querySelector('.blk')!)
  expect(idea().blocks).toHaveLength(n)
})

test('typing with nothing selected starts a memo', () => {
  const { setEditing } = edit()
  const n = idea().blocks.length
  fireEvent.keyDown(document.body, { key: 'ㅎ' })
  expect(idea().blocks).toHaveLength(n + 1)
  expect(last()).toMatchObject({ type: 'text', bullets: false })
  expect(setEditing).toHaveBeenCalledWith(last().id)
})

test('shortcuts and keys that are not text do not start a memo', () => {
  edit()
  const n = idea().blocks.length
  fireEvent.keyDown(document.body, { key: 'c', ctrlKey: true })
  fireEvent.keyDown(document.body, { key: 'v', metaKey: true })
  fireEvent.keyDown(document.body, { key: 'Escape' })
  fireEvent.keyDown(document.body, { key: ' ' })
  fireEvent.keyDown(document.body, { key: 'Enter' })
  expect(idea().blocks).toHaveLength(n)
})

test('pasted text lands on the paper as a memo', () => {
  edit()
  const n = idea().blocks.length
  const e = paste({ text: '붙여 넣은 글\n둘째 줄' })
  expect(idea().blocks).toHaveLength(n + 1)
  expect(last()).toMatchObject({ type: 'text', lines: ['붙여 넣은 글', '둘째 줄'], bullets: false })
  expect(e.defaultPrevented).toBe(true)
})

test('a pasted address lands as a link', () => {
  edit()
  paste({ text: 'https://example.com/page' })
  expect(last()).toMatchObject({ type: 'link', lines: ['https://example.com/page'] })
})

test('pasting while typing in a field is left to the field', () => {
  edit()
  const n = idea().blocks.length
  const input = document.createElement('input')
  document.body.append(input)
  input.focus()
  const e = paste({ text: 'x' })
  input.remove()
  expect(idea().blocks).toHaveLength(n)
  expect(e.defaultPrevented).toBe(false)
})

test('nothing is pasted onto the paper in pen mode', () => {
  draw()
  const n = idea().blocks.length
  paste({ text: 'x' })
  expect(idea().blocks).toHaveLength(n)
})

test('pressing a tick box ticks it and does not open the editor', () => {
  useStore.getState().updateBlock(1, 101, { list: 'check', lines: ['우유', '빵'] })
  const { world, setEditing } = edit()
  const box = world.querySelectorAll('[role=checkbox]')[1]
  fireEvent.pointerDown(box, { pointerId: 1, clientX: 50, clientY: 50 })
  fireEvent.pointerUp(window, { pointerId: 1, clientX: 50, clientY: 50 })
  expect(idea().blocks.find((b) => b.id === 101)!.checks).toEqual([false, true])
  expect(setEditing).not.toHaveBeenCalled()
})

test('dragging a block by its tick box moves it without ticking', () => {
  useStore.getState().updateBlock(1, 101, { list: 'check', lines: ['우유', '빵'], x: 10, y: 10 })
  const { world } = edit()
  const box = world.querySelectorAll('[role=checkbox]')[0]
  fireEvent.pointerDown(box, { pointerId: 1, clientX: 50, clientY: 50 })
  fireEvent.pointerMove(window, { pointerId: 1, clientX: 90, clientY: 80 })
  fireEvent.pointerUp(window, { pointerId: 1, clientX: 90, clientY: 80 })
  const b = idea().blocks.find((x) => x.id === 101)!
  expect(b.checks ?? []).not.toContain(true)
  expect([b.x, b.y]).toEqual([50, 40])
})

test('a block whose title was wiped shows no title', () => {
  useStore.getState().updateBlock(1, 101, { title: '' })
  const { world } = edit()
  expect(world.querySelector('.blk[data-b="101"] h3')).toBeNull()
  expect(world.querySelector('.blk[data-b="102"] h3')).not.toBeNull()
})

test('a memo typed straight onto the paper starts without a title', () => {
  edit()
  fireEvent.keyDown(document.body, { key: 'a' })
  expect(last().title).toBe('')
})

function tool(mode: Parameters<typeof Canvas>[0]['mode'], extra: Partial<Parameters<typeof Canvas>[0]> = {}) {
  const d = sampleData()
  const utils = render(
    <Canvas idea={idea()} sector={d.sectors[2]} mode={mode} zoom={1} pen={{ c: '#facc15', s: 16 }} editing={null} setEditing={() => {}} onInkChange={() => {}} frame={createRef()} {...extra} />,
  )
  return utils.container.querySelector('.world') as HTMLElement
}
const stroke = (world: HTMLElement, pts: [number, number][]) => {
  fireEvent.pointerDown(world, { pointerId: 1, pointerType: 'mouse', clientX: pts[0][0], clientY: pts[0][1] })
  for (const q of pts.slice(1)) fireEvent.pointerMove(window, { pointerId: 1, pointerType: 'mouse', clientX: q[0], clientY: q[1] })
  const l = pts[pts.length - 1]
  fireEvent.pointerUp(window, { pointerId: 1, pointerType: 'mouse', clientX: l[0], clientY: l[1] })
}
const seed = (strokes: ReturnType<typeof idea>['strokes']) => useStore.getState().setStrokes(idea().id, strokes)

test('the highlighter and the pencil mark their strokes, in the chosen colour', () => {
  stroke(tool('hl'), [[10, 10], [60, 10]])
  expect(idea().strokes[0]).toMatchObject({ t: 'hl', c: '#facc15', s: 16 })
})

test('dragging with the rectangle tool leaves a rectangle', () => {
  stroke(tool('rect'), [[10, 10], [60, 40], [110, 60]])
  expect(idea().strokes).toHaveLength(1)
  expect(idea().strokes[0]).toMatchObject({ sh: true, p: [[10, 10], [110, 10], [110, 60], [10, 60], [10, 10]] })
})

test('a shape tool pressed without dragging draws nothing', () => {
  stroke(tool('line'), [[10, 10]])
  expect(idea().strokes).toHaveLength(0)
})

test('the stroke eraser removes the whole stroke it touches', () => {
  seed([{ p: Array.from({ length: 21 }, (_, k) => [k * 10, 50] as [number, number]), c: 'ink', s: 2 }, { p: [[0, 300], [200, 300]], c: 'ink', s: 2 }])
  stroke(tool('erase', { eraser: 'stroke' }), [[100, 40], [100, 60]])
  expect(idea().strokes).toEqual([{ p: [[0, 300], [200, 300]], c: 'ink', s: 2 }])
})

test('a lasso drawn round a stroke picks it', () => {
  seed([{ p: [[40, 40], [60, 60]], c: 'ink', s: 2 }, { p: [[400, 400], [460, 460]], c: 'ink', s: 2 }])
  const onPick = vi.fn()
  stroke(tool('lasso', { onPick }), [[10, 10], [100, 10], [100, 100], [10, 100], [10, 14]])
  expect(onPick).toHaveBeenLastCalledWith([0])
  expect(idea().strokes).toHaveLength(2)
})

test('a tap with the lasso picks the stroke under it, and a tap on empty paper lets go', () => {
  seed([{ p: [[40, 40], [60, 60]], c: 'ink', s: 2 }])
  const onPick = vi.fn()
  const world = tool('lasso', { onPick })
  stroke(world, [[50, 51]])
  expect(onPick).toHaveBeenLastCalledWith([0])
  stroke(world, [[300, 300]])
  expect(onPick).toHaveBeenLastCalledWith([])
})

test('picked strokes are boxed, and dragging inside the box moves them', () => {
  seed([{ p: [[40, 40], [60, 60]], c: 'ink', s: 2 }, { p: [[400, 400], [460, 460]], c: 'ink', s: 2 }])
  const before = vi.fn()
  const world = tool('lasso', { picked: [0], onPick: () => {}, onInkChange: before })
  expect(world.querySelector('.ink .picked')).not.toBeNull()
  stroke(world, [[50, 50], [70, 80]])
  expect(idea().strokes[0].p).toEqual([[60, 70], [80, 90]])
  expect(idea().strokes[1].p).toEqual([[400, 400], [460, 460]])
  expect(before).toHaveBeenCalledTimes(1)
})
