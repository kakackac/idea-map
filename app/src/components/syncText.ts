import type { SyncStatus } from '../sync/remote'

/** The short label on the account button. */
export function statusLabel(status: SyncStatus, pending: number): string {
  if (status === 'offline') return `오프라인 · ${pending}개 대기`
  if (status === 'error') return `이어지지 않음 · ${pending}개 대기`
  if (status === 'syncing') return '올리는 중…'
  return '모두 저장됨'
}

/** The same, as a sentence for the account dialog. */
export function statusSentence(status: SyncStatus, pending: number): string {
  if (status === 'offline') return `인터넷이 끊겨 있어요. 변경 ${pending}개는 이 기기에 있고, 연결되면 올라가요.`
  if (status === 'error') return `서버에 닿지 못했어요. 변경 ${pending}개는 이 기기에 있고, 잠시 후 다시 시도해요.`
  if (status === 'syncing') return '변경한 내용을 올리는 중이에요.'
  return '모든 노트가 계정에 저장돼 있어요. 다른 기기에서 로그인하면 같은 노트가 보여요.'
}
