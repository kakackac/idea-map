import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { sampleData } from '../model/sample'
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

test('connections between blocks are drawn on the map', () => {
  const idea = sampleData().ideas[0]
  const { container } = render(<MindMap idea={idea} color="#3d7bff" zoom={1} onPick={() => {}} />)
  expect(idea.links.length).toBeGreaterThan(0)
  expect(container.querySelectorAll('path.mlk')).toHaveLength(idea.links.length)
})
