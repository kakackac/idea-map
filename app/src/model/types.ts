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

export interface Stroke {
  p: Point[]
  c: PenColor
  s: number
}

export interface Idea {
  id: number
  s: string
  t: string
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
