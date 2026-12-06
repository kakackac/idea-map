import { fetchLinkTitle } from '../lib/linkTitle'
import { useStore } from './store'

const find = (ideaId: number, blockId: number) => useStore.getState().ideas.find((i) => i.id === ideaId)?.blocks.find((b) => b.id === blockId)

/** Looks up the title for a link block's address and keeps it on the block, unless the address changed meanwhile. */
export async function nameLink(ideaId: number, blockId: number, lookup: (url: string) => Promise<string | null> = fetchLinkTitle): Promise<void> {
  const url = find(ideaId, blockId)?.lines[0]
  if (!url) return
  const name = await lookup(url).catch(() => null)
  const now = find(ideaId, blockId)
  if (name && now && now.type === 'link' && now.lines[0] === url && now.name !== name) useStore.getState().updateBlock(ideaId, blockId, { name })
}
