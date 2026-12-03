import { render, screen } from '@testing-library/react'
import { ErrorBoundary } from './ErrorBoundary'

function Boom(): never {
  throw new Error('boom')
}

test('a crash shows a way out instead of a blank page', () => {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
  render(
    <ErrorBoundary>
      <Boom />
    </ErrorBoundary>,
  )
  spy.mockRestore()
  expect(screen.getByRole('alert')).toHaveTextContent('화면을 그리다가 문제가 생겼어요')
  expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument()
})
