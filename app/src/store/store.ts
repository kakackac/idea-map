import { create } from 'zustand'
import { newId } from '../lib/id'
import { masonry } from '../lib/layout'
import { COLORS, SECTOR_COLORS, TYPES, blocksFromTemplate, makeBlock } from '../model/templates'
import type { Block, BlockType, Idea, Sector, Stroke, TemplateKey } from '../model/types'
import { KEY, load, parseStored, save } from './persist'

interface State {
  sectors: Sector[]
  ideas: Idea[]
  /** True when the last write to this device's storage failed. */
  saveFailed: boolean
  /** True when notes found on this device could not be read and were copied aside before the examples replaced them. */
  setAside: boolean
  addSector(name: string, tpl: TemplateKey): string
  updateSector(k: string, patch: Partial<Pick<Sector, 'name' | 'tpl'>>): void
  moveSector(k: string, dir: -1 | 1): void
  removeSector(k: string): boolean
  addIdea(sectorKey: string, title: string): number
  renameIdea(id: number, title: string): void
  removeIdea(id: number): void
  addBlock(ideaId: number, type: BlockType, at: { x: number; y: number }, preset?: Partial<Block>): number
  updateBlock(ideaId: number, blockId: number, patch: Partial<Block>): void
  removeBlock(ideaId: number, blockId: number): void
  /** Ticks or unticks one line of a checklist memo. */
  toggleCheck(ideaId: number, blockId: number, line: number): void
  /** The block deleted last, kept (for this visit only) so the deletion can be undone. */
  removed: { ideaId: number; block: Block; links: Idea['links']; index: number } | null
  restoreBlock(): void
  forgetRemoved(): void
  toggleLink(ideaId: number, a: number, b: number): void
  setStrokes(ideaId: number, strokes: Stroke[]): void
  placeBlocks(ideaId: number, heights: number[], force?: boolean): void
}

const MANUAL: (keyof Block)[] = ['x', 'y', 'w', 'mh', 'fs']

export const useStore = create<State>()((set, get) => {
  /** Applies a change, writes it to the device and records whether the write worked. */
  const commit = (next: Partial<Pick<State, 'sectors' | 'ideas'>>) => {
    set(next)
    const ok = save(get())
    if (get().saveFailed === ok) set({ saveFailed: !ok })
  }
  const editIdea = (id: number, fn: (i: Idea) => Idea) => {
    const ideas = get().ideas
    if (!ideas.some((i) => i.id === id)) return
    commit({ ideas: ideas.map((i) => (i.id === id ? fn(i) : i)) })
  }
  /** A maker of block ids unused anywhere in the notes (and not handed out twice by the same maker). */
  const nextBlockId = () => {
    const used = new Set<number>()
    for (const i of get().ideas) for (const b of i.blocks) used.add(b.id)
    return () => {
      const id = newId((n) => used.has(n))
      used.add(id)
      return id
    }
  }

  const first = load()

  return {
    ...first.data,
    saveFailed: false,
    setAside: first.setAside,

    addSector(name, tpl) {
      const { sectors } = get()
      let k = 's' + Date.now()
      while (sectors.some((s) => s.k === k)) k += 'x'
      commit({ sectors: [...sectors, { k, name, c: SECTOR_COLORS[sectors.length % SECTOR_COLORS.length], tpl }] })
      return k
    },
    updateSector(k, patch) {
      commit({ sectors: get().sectors.map((s) => (s.k === k ? { ...s, ...patch } : s)) })
    },
    moveSector(k, dir) {
      const sectors = [...get().sectors]
      const ix = sectors.findIndex((s) => s.k === k)
      const to = ix + dir
      if (ix < 0 || to < 0 || to >= sectors.length) return
      const [s] = sectors.splice(ix, 1)
      sectors.splice(to, 0, s)
      commit({ sectors })
    },
    removeSector(k) {
      const { sectors, ideas } = get()
      if (sectors.length < 2 || ideas.some((i) => i.s === k) || !sectors.some((s) => s.k === k)) return false
      commit({ sectors: sectors.filter((s) => s.k !== k) })
      return true
    },

    addIdea(sectorKey, title) {
      const { sectors, ideas } = get()
      const sector = sectors.find((s) => s.k === sectorKey) ?? sectors[0]
      const id = newId((n) => ideas.some((i) => i.id === n))
      const idea: Idea = { id, s: sector.k, t: title, blocks: blocksFromTemplate(sector.tpl, nextBlockId()), links: [], strokes: [] }
      commit({ ideas: [...ideas, idea] })
      return id
    },
    renameIdea(id, title) {
      editIdea(id, (i) => ({ ...i, t: title }))
    },
    removeIdea(id) {
      commit({ ideas: get().ideas.filter((i) => i.id !== id) })
    },

    addBlock(ideaId, type, at, preset) {
      const id = nextBlockId()()
      const extra: Partial<Block> = preset ? structuredClone(preset) : {}
      editIdea(ideaId, (i) => ({
        ...i,
        auto: false,
        blocks: [
          ...i.blocks,
          makeBlock(id, type, extra.title ?? TYPES[type].title, [], COLORS[i.blocks.length % COLORS.length], {
            ...extra,
            x: at.x,
            y: at.y,
            w: type === 'table' ? 320 : 246,
          }),
        ],
      }))
      return id
    },
    updateBlock(ideaId, blockId, patch) {
      const manual = MANUAL.some((k) => k in patch)
      editIdea(ideaId, (i) => ({
        ...i,
        auto: manual ? false : i.auto,
        blocks: i.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
      }))
    },
    toggleCheck(ideaId, blockId, line) {
      editIdea(ideaId, (i) => ({
        ...i,
        blocks: i.blocks.map((b) =>
          b.id === blockId && line >= 0 && line < b.lines.length ? { ...b, checks: b.lines.map((_, k) => (k === line ? !b.checks?.[k] : !!b.checks?.[k])) } : b,
        ),
      }))
    },
    removed: null,
    restoreBlock() {
      const r = get().removed
      if (!r) return
      set({ removed: null })
      editIdea(r.ideaId, (i) =>
        i.blocks.some((b) => b.id === r.block.id)
          ? i
          : {
              ...i,
              blocks: [...i.blocks.slice(0, r.index), r.block, ...i.blocks.slice(r.index)],
              // Arrows to blocks deleted since then stay gone.
              links: [...i.links, ...r.links.filter((l) => [l.a, l.b].every((id) => id === r.block.id || i.blocks.some((b) => b.id === id)))],
            },
      )
    },
    forgetRemoved() {
      if (get().removed) set({ removed: null })
    },
    removeBlock(ideaId, blockId) {
      const idea = get().ideas.find((i) => i.id === ideaId)
      const index = idea?.blocks.findIndex((b) => b.id === blockId) ?? -1
      if (idea && index >= 0) set({ removed: { ideaId, block: idea.blocks[index], links: idea.links.filter((l) => l.a === blockId || l.b === blockId), index } })
      editIdea(ideaId, (i) => ({
        ...i,
        blocks: i.blocks.filter((b) => b.id !== blockId),
        links: i.links.filter((l) => l.a !== blockId && l.b !== blockId),
      }))
    },
    toggleLink(ideaId, a, b) {
      if (a === b) return
      editIdea(ideaId, (i) => {
        const same = (l: { a: number; b: number }) => (l.a === a && l.b === b) || (l.a === b && l.b === a)
        return { ...i, links: i.links.some(same) ? i.links.filter((l) => !same(l)) : [...i.links, { a, b }] }
      })
    },
    setStrokes(ideaId, strokes) {
      editIdea(ideaId, (i) => ({ ...i, strokes }))
    },
    placeBlocks(ideaId, heights, force) {
      const idea = get().ideas.find((i) => i.id === ideaId)
      if (!idea) return
      const lay = force || idea.blocks.some((b) => b.x == null || b.y == null)
      if (!lay && idea.blocks.every((b, k) => !heights[k] || b.h === heights[k])) return
      const at = lay ? masonry(idea.blocks, heights) : null
      editIdea(ideaId, (i) => ({
        ...i,
        blocks: i.blocks.map((b, k) => ({ ...b, h: heights[k] || b.h, ...(at ? at[k] : {}) })),
      }))
    },
  }
})

/** True while the notes are being replaced by what another tab saved: sync must not take that for an edit made here. */
export const otherTab = { applying: false }

// Another tab saved: take its notes, so this tab's next save does not undo them.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return
    const data = parseStored(e.newValue)
    if (!data) return
    otherTab.applying = true
    try {
      useStore.setState(data)
    } finally {
      otherTab.applying = false
    }
  })
}
