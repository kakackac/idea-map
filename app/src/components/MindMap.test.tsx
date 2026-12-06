import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { sampleData } from '../model/sample'
import { layoutMap } from '../lib/mindmap'
import { MindMap } from './MindMap'

test('there is a branch per block and picking one reports its id', async () => {
  const idea = sampleData().ideas[0]
  const onPick = vi.fn()
  render(<MindMap idea={idea} color="#3d7bff" zoom={1} onPick={onPick} />)
  expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(idea.blocks.map((b) => b.title))
  await userEvent.click(screen.getByRole('button', { name: '구현' }))
  expect(onPick).toHaveBeenCalledWith(idea.blocks.find((b) => b.title === '구현')!.id)
  expect(screen.getByText('중력을 돌리는 퍼즐 게임')).toBeInTheDocument()
})

test('blocks connected from another are shown as its sub-items', () => {
  const idea = sampleData().ideas[0]
  const { container } = render(<MindMap idea={idea} color="#3d7bff" zoom={1} onPick={() => {}} />)
  const m = layoutMap(idea)
  const subs = m.branches.filter((b) => b.depth > 0).length
  expect(subs).toBeGreaterThan(0)
  expect(container.querySelectorAll('.mb.sub')).toHaveLength(subs)
  expect(container.querySelectorAll('path.mlk')).toHaveLength(m.links.length)
})
