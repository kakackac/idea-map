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
