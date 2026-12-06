import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Landing } from './Landing'

test('the first screen says what the app is and how to start', () => {
  render(
    <MemoryRouter>
      <Landing />
    </MemoryRouter>,
  )
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^씨앗$/)
  expect(screen.getByText('아이디어를 심고 마인드맵으로 키우는 노트')).toBeInTheDocument()
  expect(screen.getByText('떠오른 아이디어를 섹터별로 모으고, 질문에 답하며 구체화하고, 노트 한 장으로 한눈에 봐요.')).toBeInTheDocument()
  expect(screen.getAllByRole('link', { name: '바로 시작하기' })[0]).toHaveAttribute('href', '/app')
  expect(screen.getByRole('link', { name: '개인정보처리방침' })).toHaveAttribute('href', '/privacy')
  expect(screen.getByRole('link', { name: '이용약관' })).toHaveAttribute('href', '/terms')
  expect(screen.getAllByText('중력을 돌리는 퍼즐 게임').length).toBeGreaterThan(0)
  for (const s of ['섹터를 고른다', '질문에 답하며 채운다', '블록을 잇고 손으로 적는다']) expect(screen.getByText(s)).toBeInTheDocument()
  expect(screen.getByText(/이 기기에만 저장/)).toBeInTheDocument()
})
