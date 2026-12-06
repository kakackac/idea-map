export type BlockType = 'text' | 'math' | 'chart' | 'table' | 'image' | 'link'
export type ColorKey = 'y' | 'p' | 'g' | 'b' | 'o' | 'v'
export type FontKey = 'hand' | 'pen' | 'sans'
export type ChartKind = 'bar' | 'line' | 'pie'
export type TemplateKey = 'free' | 'content' | 'dev' | 'biz' | 'art' | 'study' | 'plan'
export type ListStyle = 'none' | 'dot' | 'num' | 'dash' | 'check'
export type PenColor = 'ink' | 'red' | 'blue' | 'green'

export interface Block {
  id: number
  type: BlockType
  title: string
  lines: string[]
  c: ColorKey
  x: number | null
  y: number | null
  w: number
  h?: number
  mh?: number
  fs?: number
  ff?: FontKey
  hint?: string
  src?: string
  cells?: string[][]
  sum?: boolean
  kind?: ChartKind
  rows?: [string, string][]
  /** Memo lines start with a dot unless this is false. Kept for memos made before `list`. */
  bullets?: boolean
  /** What stands in front of each memo line. */
  list?: ListStyle
  /** For a checklist: which lines are ticked, by position. */
  checks?: boolean[]
  /** The title of the page a link block points to, when it could be looked up. */
  name?: string
}

export interface Link {
  a: number
  b: number
}

/** x, y and optionally pen pressure (0–1). */
export type Point = [number, number] | [number, number, number]

export type PenKind = 'pen' | 'pencil' | 'hl'
export type ShapeKind = 'line' | 'arrow' | 'rect' | 'oval'

export interface Stroke {
  p: Point[]
  /** A named pen colour, or any colour as #rrggbb. */
  c: PenColor | string
  s: number
  /** Which pen drew it; a plain pen when missing. */
  t?: PenKind
  /** A drawn shape: its points are joined by straight edges instead of a smoothed curve. */
  sh?: boolean
}

export type PaperPattern = 'grid' | 'lines' | 'dots' | 'plain'
export type PaperTint = 'white' | 'cream' | 'mint' | 'sky' | 'pink' | 'gray'

export interface Idea {
  id: number
  s: string
  t: string
  /** The pattern on the note's paper; squared paper when missing. */
  bg?: PaperPattern
  /** The colour of the note's paper; white (dark in dark mode) when missing. */
  paper?: PaperTint
  blocks: Block[]
  links: Link[]
  strokes: Stroke[]
  auto?: boolean
}

export interface Sector {
  k: string
  name: string
  c: string
  tpl: TemplateKey
}

export interface Data {
  sectors: Sector[]
  ideas: Idea[]
}

export interface Preset {
  n: string
  d: string
  x: Partial<Pick<Block, 'title' | 'cells' | 'sum' | 'kind' | 'rows'>>
}
