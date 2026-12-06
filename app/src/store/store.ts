import { create } from 'zustand'
import { newId } from '../lib/id'
import { masonry } from '../lib/layout'
import { noteFromTemplate } from '../model/noteTemplates'
import { COLORS, SECTOR_COLORS, TYPES, blocksFromTemplate, makeBlock } from '../model/templates'
import type { Block, BlockType, Idea, PaperPattern, PaperTint, Sector, Stroke, TemplateKey } from '../model/types'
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
  /** Removes a sector. One that still has notes goes only with `withNotes`, and takes them along. The last sector stays. */
  removeSector(k: string, withNotes?: boolean): boolean
  /** Sets the pattern and colour of one note's paper. */
  setIdeaLook(id: number, look: { bg?: PaperPattern; paper?: PaperTint }): void
  /** Starts a note from the named template, or from the sector's own when none (or an unknown one) is given. */
  addIdea(sectorKey: string, title: string, template?: string): number
  renameIdea(id: number, title: string): void
  removeIdea(id: number): void
  addBlock(ideaId: number, type: BlockType, at: { x: number; y: number }, preset?: Partial<Block>): number
  updateBlock(ideaId: number, blockId: number, patch: Partial<Block>): void
  removeBlock(ideaId: number, blockId: number): void
  /** Ticks or unticks one line of a checklist memo. */
  toggleCheck(ideaId: number, blockId: number, line: number): void
  /** The note being worked on as it was before each recent change, and after each change undone (this visit only). */
  hist: { id: number; past: Idea[]; future: Idea[] } | null
  undo(ideaId: number): void
  redo(ideaId: number): void
  toggleLink(ideaId: number, a: number, b: number): void
  setStrokes(ideaId: number, strokes: Stroke[]): void
  placeBlocks(ideaId: number, heights: number[], force?: boolean): void
}

const STEPS = 60
const MANUAL: (keyof Block)[] = ['x', 'y', 'w', 'mh', 'fs']

export const useStore = create<State>()((set, get) => {
  /** Applies a change, writes it to the device and records whether the write worked. */
  const commit = (next: Partial<Pick<State, 'sectors' | 'ideas'>>) => {
    set(next)
    const ok = save(get())
    if (get().saveFailed === ok) set({ saveFailed: !ok })
  }
  /** Changes one note. Unless `quiet`, the note as it was becomes a step that undo goes back to. */
  const editIdea = (id: number, fn: (i: Idea) => Idea, quiet?: boolean) => {
    const ideas = get().ideas
    const was = ideas.find((i) => i.id === id)
    if (!was) return
    const now = fn(was)
    if (now === was) return
    if (!quiet) {
      const h = get().hist
      set({ hist: { id, past: [...(h?.id === id ? h.past : []).slice(-(STEPS - 1)), was], future: [] } })
    }
    commit({ ideas: ideas.map((i) => (i === was ? now : i)) })
  }
  /** Swaps the note for the nearest step in one direction and keeps what it was for the way back. */
  const step = (id: number, from: 'past' | 'future') => {
    const h = get().hist
    const ideas = get().ideas
    const now = ideas.find((i) => i.id === id)
    const to = h?.id === id ? h[from].at(-1) : undefined
    if (!h || !now || !to) return
    const other = from === 'past' ? 'future' : 'past'
    set({ hist: { ...h, [from]: h[from].slice(0, -1), [other]: [...h[other], now] } })
    commit({ ideas: ideas.map((i) => (i === now ? to : i)) })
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
    removeSector(k, withNotes) {
      const { sectors, ideas, hist } = get()
      const inside = ideas.filter((i) => i.s === k)
      if (sectors.length < 2 || (inside.length && !withNotes) || !sectors.some((s) => s.k === k)) return false
      // Steps kept for a note that is going away would bring nothing back.
      if (hist && inside.some((i) => i.id === hist.id)) set({ hist: null })
      commit({ sectors: sectors.filter((s) => s.k !== k), ideas: inside.length ? ideas.filter((i) => i.s !== k) : ideas })
      return true
    },
    setIdeaLook(id, look) {
      editIdea(id, (i) => {
        const { bg: _bg, paper: _paper, ...rest } = i
        const bg = look.bg ?? i.bg
        const paper = look.paper ?? i.paper
        const next: Idea = { ...rest, ...(bg && bg !== 'grid' ? { bg } : {}), ...(paper && paper !== 'white' ? { paper } : {}) }
        return next.bg === i.bg && next.paper === i.paper ? i : next
      })
    },

    addIdea(sectorKey, title, template) {
      const { sectors, ideas } = get()
      const sector = sectors.find((s) => s.k === sectorKey) ?? sectors[0]
      const id = newId((n) => ideas.some((i) => i.id === n))
      const made = (template && noteFromTemplate(template, nextBlockId())) || { blocks: blocksFromTemplate(sector.tpl, nextBlockId()), links: [] }
      const idea: Idea = { id, s: sector.k, t: title, ...made, strokes: [] }
      commit({ ideas: [...ideas, idea] })
      return id
    },
    renameIdea(id, title) {
      editIdea(id, (i) => (i.t === title ? i : { ...i, t: title }))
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
      editIdea(ideaId, (i) =>
        i.blocks.some((b) => b.id === blockId)
          ? { ...i, auto: manual ? false : i.auto, blocks: i.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)) }
          : i,
      )
    },
    toggleCheck(ideaId, blockId, line) {
      editIdea(ideaId, (i) => {
        const b = i.blocks.find((x) => x.id === blockId)
        if (!b || line < 0 || line >= b.lines.length) return i
        return { ...i, blocks: i.blocks.map((x) => (x === b ? { ...b, checks: b.lines.map((_, k) => (k === line ? !b.checks?.[k] : !!b.checks?.[k])) } : x)) }
      })
    },
    hist: null,
    undo(ideaId) {
      step(ideaId, 'past')
    },
    redo(ideaId) {
      step(ideaId, 'future')
    },
    removeBlock(ideaId, blockId) {
      editIdea(ideaId, (i) =>
        i.blocks.some((b) => b.id === blockId)
          ? { ...i, blocks: i.blocks.filter((b) => b.id !== blockId), links: i.links.filter((l) => l.a !== blockId && l.b !== blockId) }
          : i,
      )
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
      // Measuring is the app's doing, not the person's: it is not a step to undo.
      editIdea(
        ideaId,
        (i) => ({
          ...i,
          blocks: i.blocks.map((b, k) => ({ ...b, h: heights[k] || b.h, ...(at ? at[k] : {}) })),
        }),
        true,
      )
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
      // Steps kept here could undo what the other tab did.
      useStore.setState({ ...data, hist: null })
    } finally {
      otherTab.applying = false
    }
  })
}
