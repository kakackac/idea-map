import { Component, type ErrorInfo, type ReactNode } from 'react'

/** If a screen fails to draw, say so and offer a way on, instead of leaving a blank page. Notes in storage are not touched. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="legal" role="alert">
        <h1>화면을 그리다가 문제가 생겼어요</h1>
        <p>저장된 노트는 지워지지 않았어요. 다시 시도하거나 첫 화면으로 돌아가 주세요. 같은 문제가 계속되면 알려 주세요.</p>
        <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="go" onClick={() => this.setState({ failed: false })}>다시 시도</button>
          <button
            type="button"
            onClick={() => {
              location.hash = '#/'
              this.setState({ failed: false })
            }}
          >
            첫 화면으로
          </button>
        </p>
      </div>
    )
  }
}
