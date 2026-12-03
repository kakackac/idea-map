# 웹 베타 1단계 (기기 안 저장) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port the single-file prototype into a real web app that stores notes on the device, and add the landing screen with example notes, PNG/PDF export, and privacy/terms pages.

**Architecture:** A Vite + React + TypeScript single-page app in `app/`. All note logic (calculator, rich-text markup, table sums, chart parsing, geometry, layout, ink, mind-map layout) lives in pure TypeScript modules under `app/src/lib/` with unit tests; a zustand store holds sectors and ideas and persists them to localStorage; React components render the store. Login and sync are a separate later plan and must not be needed for anything here.

**Tech Stack:** Vite, React, TypeScript (strict), zustand, react-router-dom, Vitest + @testing-library/react + jsdom, Playwright (one smoke test), html-to-image, jspdf.

**Spec:** `docs/design.md`. Behaviour reference: `prototype/index.html` (when the spec is silent on a detail, match the prototype).

## Global Constraints

- All user-facing text is Korean, copied from the prototype where the prototype has it.
- Works at 400px wide with no sideways page scroll; the canvas itself scrolls inside its frame.
- Light and dark themes via `prefers-color-scheme`; colours are the prototype's CSS variables.
- Fonts: Gaegu, Nanum Pen Script, IBM Plex Sans KR (Google Fonts), each with a fallback.
- Pointer Events only (no separate mouse/touch handlers) so finger, pen and mouse share one path.
- User text is never inserted as HTML except through `richToHtml`, which escapes first.
- Only `http:` and `https:` URLs become links.
- localStorage key `idea-map-v1`; shape `{ sectors: Sector[], ideas: Idea[] }`.
- No network calls in this plan. No account, no analytics.
- Default sectors in order: 자유, 컨텐츠, 개발, 창업, 예술.

## Review Focus

1. Stored data is missing, malformed, or from an older shape: the app starts with the sample data instead of a blank or crashed screen. (Task 5)
2. localStorage is full or unavailable (private mode, large photos): editing keeps working in memory and a one-line notice says saving failed. (Task 5)
3. Empty states: a sector with no ideas, an idea with every block deleted, a table with one cell, a chart with no numeric rows all render without errors. (Tasks 3, 6, 7)
4. Hostile text: `<img onerror>` in a memo, `javascript:` in a link block, `==` markers left unbalanced render as plain text and run nothing. (Task 2, 7)
5. Calculator edge input: division by zero, unbalanced parentheses, a lone number, Korean text mixed in return no result rather than `Infinity`/`NaN`. (Task 2)

---

### Task 1: Scaffold and data model

**Files:**
- Create: `app/` (Vite React TS project), `app/src/model/types.ts`, `app/src/model/templates.ts`, `app/src/model/sample.ts`
- Test: `app/src/model/sample.test.ts`

**Interfaces:**
- Produces:
  - `type BlockType = 'text'|'math'|'chart'|'table'|'image'|'link'`
  - `type ColorKey = 'y'|'p'|'g'|'b'|'o'|'v'`, `type FontKey = 'hand'|'pen'|'sans'`, `type ChartKind = 'bar'|'line'|'pie'`
  - `interface Block { id: number; type: BlockType; title: string; lines: string[]; c: ColorKey; x: number|null; y: number|null; w: number; h?: number; mh?: number; fs?: number; ff?: FontKey; hint?: string; src?: string; cells?: string[][]; sum?: boolean; kind?: ChartKind; rows?: [string,string][] }`
  - `interface Link { a: number; b: number }`
  - `type Point = [number, number] | [number, number, number]` (third value is pen pressure 0–1)
  - `interface Stroke { p: Point[]; c: 'ink'|'red'|'blue'|'green'; s: number }`
  - `interface Idea { id: number; s: string; t: string; blocks: Block[]; links: Link[]; strokes: Stroke[]; auto?: boolean }`
  - `interface Sector { k: string; name: string; c: string; tpl: TemplateKey }`
  - `type TemplateKey = 'free'|'content'|'dev'|'biz'|'art'|'study'|'plan'`
  - `TEMPLATES: Record<TemplateKey, { name: string; secs: [title: string, color: ColorKey, hint: string][] }>` — values copied from the prototype's `TPL`
  - `PRESETS: { table: Preset[]; chart: Preset[] }` — copied from the prototype's `PRESET`
  - `SECTOR_COLORS: string[]`, `blocksFromTemplate(tpl: TemplateKey, nextId: () => number): Block[]`
  - `sampleData(): { sectors: Sector[]; ideas: Idea[] }` — the prototype's `sample()`

- [ ] **Step 1:** `npm create vite@latest app -- --template react-ts`; add zustand, react-router-dom, vitest, jsdom, @testing-library/react, @testing-library/jest-dom; set `"strict": true`; add `test` script (`vitest run`).
- [ ] **Step 2: Write the failing test** `sample.test.ts`:
  - `sampleData().sectors.map(s => s.name)` equals `['자유','컨텐츠','개발','창업','예술']`
  - every idea's `s` matches a sector `k`; every link's `a` and `b` are ids of blocks in the same idea
  - `blocksFromTemplate('dev', id).map(b => b.title)` equals `['핵심','타깃','핵심 기능·재미','구현','참고작과 차별점','다음 단계']`
  - `Object.keys(TEMPLATES)` has length 7
- [ ] **Step 3:** Run `npm test` — FAIL (modules missing).
- [ ] **Step 4:** Implement the three model files.
- [ ] **Step 5:** Run `npm test` — PASS. Commit.

### Task 2: Text, calculator, table and chart logic

**Files:**
- Create: `app/src/lib/calc.ts`, `richText.ts`, `table.ts`, `chart.ts`, `url.ts`
- Test: one `*.test.ts` beside each

**Interfaces:**
- Produces:
  - `calc(src: string): number | null`
  - `escapeHtml(s: string): string`, `richToHtml(line: string): string`, `plain(line: string): string`, `domToLines(root: HTMLElement): string[]`
  - `parseNum(s: unknown): number | null`, `sumRow(cells: string[][]): string[]`
  - `chartRows(rows: [string,string][] | undefined): [string, number][]`
  - `safeUrl(u: string | undefined): URL | null`
  - `formatNum(n: number): string` (ko-KR, max 4 fraction digits) in `table.ts`

- [ ] **Step 1: Write the failing tests**
  - calc: `'12000 * 3000 * 0.7'`→`25200000`; `'(2+3)^2'`→`25`; `'50%*200'`→`100`; `'-3+5'`→`2`; `'12,000 × 3'`→`36000`; `'12'`, `'abc'`, `'가격 × 3'`, `'2*(3'`, `'1/0'` → `null`
  - richToHtml: `'==a== __b__ ~~c~~'`→`'<mark>a</mark> <u>b</u> <s>c</s>'`; `'<img src=x onerror=1>'` contains `&lt;img` and no `<img`; `'==열린'` unchanged apart from escaping
  - plain: `'__==a==__'`→`'a'`
  - domToLines: a div containing `<div>a<u>b</u></div><div><span style="background-color: rgba(255,214,0,.5)">c</span></div><div><br></div>` → `['a__b__','==c==']`; a span with `background-color: transparent` inside a `<mark>` yields no `==`
  - parseNum: `'12,000'`→`12000`; `'8000원'`→`8000`; `''`, `'상자'` → `null`
  - sumRow: `[['항목','금액'],['서버','12,000'],['도메인','8000'],['','']]` → `['합계','20,000']`; a column with a non-numeric filled cell → `''`
  - chartRows: `[['A','3'],['B','x'],['C','1,200']]` → `[['A',3],['C',1200]]`; `undefined` → `[]`
  - safeUrl: `'https://a.com/x'` → URL; `'javascript:alert(1)'`, `'not a url'`, `undefined` → `null`
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement by porting the prototype functions (`calc`, `rich`, `plain`, `fromDOM`, `num`, `sumRow`, `chartRows`, `safeUrl`, `fmt`). `calc` must return `null` for non-finite results.
- [ ] **Step 4:** Run — PASS. Commit.

### Task 3: Geometry, layout and placement

**Files:**
- Create: `app/src/lib/geometry.ts`, `layout.ts`
- Test: `geometry.test.ts`, `layout.test.ts`

**Interfaces:**
- Produces:
  - `interface Box { x: number; y: number; w: number; h: number }` (centre and half-sizes)
  - `boxOf(b: Block): Box` (half-sizes padded by 7; height falls back to 80)
  - `edgePoint(from: Box, to: {x:number;y:number}): [number, number]`
  - `linkPath(a: Block, b: Block): string` (quadratic curve, control offset 0.1 of the span, perpendicular)
  - `extent(idea: Idea): { w: number; h: number }` (min 700×300, +24 margin, includes strokes)
  - `masonry(blocks: Block[], heights: number[]): { x: number; y: number }[]` — 4 columns, first column x 24, column step 306, start y 92, row gap 34, each block to the shortest column (ties to the left)
  - `findFreeSpot(blocks: Block[], view: { x:number; y:number; w:number; h:number }, w: number): { x: number; y: number }` — scan the view in 36px steps for a `w`×190 area clear of every block by 16px; otherwise below the lowest block at the view's left +24
  - `resize(start: { x:number;y:number;w:number;h:number;fs:number;mh:number }, handle: 'n'|'s'|'e'|'w'|'ne'|'nw'|'se'|'sw', dx: number, dy: number): { w:number; fs:number; mh:number; anchorRight: boolean; anchorBottom: boolean }` — corners scale w, fs and mh together by `clamp((w ± dx)/w, 0.4, 4)`; e/w change w only, clamped 110–1400; n/s set `mh = max(0, h ± dy)`

- [ ] **Step 1: Write the failing tests**
  - edgePoint from box `{x:100,y:100,w:50,h:20}` to `{x:300,y:100}` → `[150,100]`; to `{x:100,y:300}` → `[100,120]`
  - masonry with heights `[100,50,50,50,10]` → positions x `[24,330,636,942,330]`, y `[92,92,92,92,176]`
  - extent of an idea with no blocks and no strokes → `{w:724,h:324}`
  - findFreeSpot with no blocks returns a point inside the view with `y >= 96`; with the view fully covered returns `y` below the lowest block
  - resize `se` with `w:200, fs:1, dx:100` → `w:300, fs:1.5`; `e` with `dx:-500` → `w:110`, fs unchanged; `nw` sets `anchorRight` and `anchorBottom` true
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement (port `boxOf`, `edge`, `linksSVG` path maths, `ext`, `ensure`, `addBlock` placement, the `rz` branch of the pointermove handler).
- [ ] **Step 4:** Run — PASS. Commit.

### Task 4: Ink and mind-map logic

**Files:**
- Create: `app/src/lib/ink.ts`, `mindmap.ts`
- Test: `ink.test.ts`, `mindmap.test.ts`

**Interfaces:**
- Produces:
  - `strokePath(pts: Point[]): string`
  - `strokeSegments(s: Stroke): { d: string; width: number }[]` — one entry for a stroke without pressure; one per segment with `width = s.s * (0.35 + 1.3 * meanPressure)` when any point has pressure
  - `eraseAt(strokes: Stroke[], p: [number, number], r: number): Stroke[] | null` — returns `null` when nothing was hit; otherwise strokes with hit points removed and split into separate strokes (runs of one leftover point are dropped; an original single-dot stroke is removed when hit)
  - `twigs(b: Block): string[]`
  - `layoutMap(idea: Idea): { w: number; h: number; centre: MapNode; branches: (MapNode & { id: number; c: ColorKey; side: 1|-1 })[]; leaves: (MapNode & { align: 'left'|'right' })[]; paths: { d: string; width: number }[] }` with `interface MapNode { x:number; y:number; w:number; text:string }` — constants as in the prototype's `renderMap` (row 30, branch width 180, leaf width 260, gaps 70 and 34, at most 7 leaves per branch, first half of blocks on the right)

- [ ] **Step 1: Write the failing tests**
  - eraseAt on one horizontal stroke of points x=0..100 step 5 at y=0, erasing at `[50,0]` r=11 → two strokes, neither containing a point with `|x-50| < 11`; erasing at `[50,200]` → `null`
  - strokeSegments for a stroke with pressures `[.5,.5]` and `s:2` → one segment of width `2`; without pressure → one entry of width `s.s`
  - twigs: text block `['__a__','==b==']` → `['a','b']`; chart rows `[['A','3']]` → `['A: 3']`; table cells `[['h1','h2'],['x','y']]` → `['x · y']`; link `['https://www.a.com/z','메모']` → `['a.com','메모']`
  - layoutMap for an idea with 4 blocks → 2 branches with `side 1`, 2 with `side -1`; `paths.length === branches.length + leaves.length`
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement by porting `pathOf`, `strokeInner`, `eraseAt`, `twigs`, `renderMap` (layout only, no DOM).
- [ ] **Step 4:** Run — PASS. Commit.

### Task 5: Store with persistence

**Files:**
- Create: `app/src/store/store.ts`, `app/src/store/persist.ts`
- Test: `store.test.ts`, `persist.test.ts`

**Interfaces:**
- Consumes: Task 1 model, Task 3 `masonry`, `findFreeSpot`, Task 4 `eraseAt`.
- Produces:
  - `load(): { data: Data; recovered: boolean }` — parses `idea-map-v1`; returns `sampleData()` with `recovered: true` when the key is absent, unparsable, or fails `isData`
  - `isData(x: unknown): x is Data` — `sectors` is a non-empty array of objects with string `k` and `name`; `ideas` is an array whose items have numeric `id`, string `s`, array `blocks`
  - `save(data: Data): boolean` — `false` when `setItem` throws
  - `useStore` (zustand) state: `sectors`, `ideas`, `saveFailed: boolean`; actions: `addSector(name, tpl): string`, `updateSector(k, patch)`, `moveSector(k, dir: -1|1)`, `removeSector(k): boolean` (refuses when it has ideas or is the last one), `addIdea(sectorKey, title): number`, `renameIdea(id, title)`, `removeIdea(id)`, `addBlock(ideaId, type, at, preset?): number`, `updateBlock(ideaId, blockId, patch)`, `removeBlock(ideaId, blockId)` (also removes its links), `toggleLink(ideaId, a, b)`, `setStrokes(ideaId, strokes)`, `placeBlocks(ideaId, heights: number[], force?: boolean)`
  - Every action that changes data calls `save` and sets `saveFailed` from its result.

- [ ] **Step 1: Write the failing tests**
  - load with nothing stored → `recovered: true`, 5 sectors; with `'{bad'` → same; with `{"sectors":[],"ideas":[]}` → same; with valid stored data → that data, `recovered: false`
  - save when `Storage.prototype.setItem` throws → `false`, and the store's `saveFailed` becomes `true` after an action while the in-memory change is kept
  - removeSector on a sector with ideas → `false` and sectors unchanged
  - removeBlock removes links that mention the block
  - toggleLink twice on the same pair (either order) leaves no link
  - addIdea in a `dev` sector creates 6 blocks with the dev template titles
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run — PASS. Commit.

### Task 6: App shell — sectors, idea tabs, overview

**Files:**
- Create: `app/src/App.tsx` (routes), `app/src/pages/AppPage.tsx`, `app/src/components/SectorNav.tsx`, `IdeaTabs.tsx`, `Overview.tsx`, `SectorDialog.tsx`, `NewIdeaDialog.tsx`, `app/src/styles.css` (prototype CSS variables and rules)
- Test: `app/src/pages/AppPage.test.tsx`

**Interfaces:**
- Consumes: `useStore`.
- Produces: routes `/` (Landing, Task 11), `/app` and `/app/:sectorKey` and `/app/:sectorKey/:ideaId` (AppPage), `/privacy`, `/terms` (Task 13). `Overview` renders each idea with `<NoteStatic idea={idea} />` (Task 7) scaled to the card width.

- [ ] **Step 1: Write the failing tests** (testing-library, memory router at `/app/dev`)
  - the sector buttons read `자유 1`, `컨텐츠 1`, `개발 2`, `창업 1`, `예술 1` in that order, followed by `+ 섹터`
  - clicking `+ 섹터`, typing `여행`, choosing `공부·리서치`, saving → a `여행 0` button exists and is current
  - a sector with no ideas shows only the `+ 새 아이디어` card
  - `이 섹터 편집` → `섹터 삭제` is disabled for a sector that has ideas
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement. Sector and idea selection come from the URL, not component state.
- [ ] **Step 4:** Run — PASS. Commit.

### Task 7: Canvas — block rendering, move, resize, zoom

**Files:**
- Create: `app/src/components/Canvas.tsx`, `BlockView.tsx`, `BlockBody.tsx`, `ChartView.tsx`, `NoteStatic.tsx`, `Toolbar.tsx`, `app/src/hooks/usePointerDrag.ts`
- Test: `BlockBody.test.tsx`, `ChartView.test.tsx`

**Interfaces:**
- Consumes: Tasks 2–5.
- Produces:
  - `<BlockBody block={b} />` — the read-only inside of a block for every type
  - `<NoteStatic idea={idea} />` — non-interactive render of a whole note (title, links, blocks, ink) at natural size, with `data-w`/`data-h`; used by Overview, export and Landing
  - `<Canvas idea={idea} mode={mode} zoom={z} … />` — scroll frame + scaled world; reports measured block heights back through `updateBlock(…, { h })`
  - `type Mode = 'edit'|'pen'|'erase'|'link'`
  - `usePointerDrag(onMove, onEnd)` — window-level pointermove/pointerup tracking without pointer capture (so a click on a link inside a block still works)

- [ ] **Step 1: Write the failing tests**
  - BlockBody text with `['<b>x</b>']` renders the literal text `<b>x</b>` and no `b` element
  - BlockBody text with no lines renders the block's `hint`
  - BlockBody table `[['']]` renders one `th` and no error; with `sum: true` and the budget cells from Task 2 renders a footer cell `20,000`
  - BlockBody link with `['javascript:alert(1)']` renders no `a` element
  - ChartView with no numeric rows renders the hint text `왼쪽 칸에 이름, 오른쪽 칸에 숫자를 적어요.`; kind `pie` with one row renders a `circle`; kind `line` with 4 rows renders 4 `circle`
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement rendering, then interaction in `Canvas`: drag a block to move (5px threshold; below it, pointerup opens the editor), 8 resize handles using `resize()`, title click to rename, − / + zoom in 0.1 steps between 0.4 and 2, initial zoom `clamp(frameWidth / 1230, 0.6, 1)`. First open of an idea whose blocks have `x == null` measures heights and calls `placeBlocks`.
- [ ] **Step 4:** Run — PASS. Commit.

### Task 8: Block editor

**Files:**
- Create: `app/src/components/BlockEditor.tsx`, `RichEditor.tsx`, `GridEditor.tsx`, `PresetDialog.tsx`, `app/src/lib/image.ts`
- Test: `GridEditor.test.tsx`

**Interfaces:**
- Consumes: `domToLines`, `richToHtml`, `PRESETS`, `updateBlock`, `removeBlock`.
- Produces:
  - `<BlockEditor idea={idea} block={b} onClose={…} />` — title, 가 − / 가 +, 글꼴, per-type body, 색 바꾸기, 삭제, 완료; saves on 완료, on Escape, and on a click outside
  - `shrinkImage(file: File, max = 720): Promise<string>` — JPEG data URL, quality 0.8, longest side ≤ `max`

- [ ] **Step 1: Write the failing tests** (GridEditor)
  - table mode with 2×2 cells: `줄 +` adds a row of empty cells; `칸 −` at one column does nothing; `줄 −` never removes the header row's only body row below 1
  - chart mode: `항목 +` adds `['','']`; pressing Enter in a cell moves focus to the cell below
  - `onChange` receives trimmed strings
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement. Rich text uses a `contenteditable` with `document.execCommand` for underline, strikeThrough and hiliteColor (`rgba(255,214,0,.5)`, toggled to `transparent` when the selection is already highlighted) and reads back through `domToLines`. 표 and 그래프 toolbar buttons open `PresetDialog` first.
- [ ] **Step 4:** Run — PASS. Commit.

### Task 9: Links and ink layers

**Files:**
- Create: `app/src/components/LinksLayer.tsx`, `InkLayer.tsx`
- Modify: `Canvas.tsx`, `Toolbar.tsx`

**Interfaces:**
- Consumes: `linkPath`, `edgePoint`, `strokeSegments`, `eraseAt`, `toggleLink`, `setStrokes`.
- Produces: link mode (drag from a block and drop on another to connect; a press without movement keeps the dashed arrow following the pointer until the next press), pen mode (4 colours, widths `1.6, 2.6, 4.5, 8`, pressure from `PointerEvent.pressure` when `pointerType === 'pen'`, finger input ignored once a pen has been seen), erase mode (partial erase radius `11 / zoom`, 모두 지우기), 되돌리기 with a 40-step history per open note.

- [ ] **Step 1:** Links render in an SVG placed before the blocks in the DOM so blocks cover them; ink renders in an SVG after the blocks.
- [ ] **Step 2:** Implement the three modes as described.
- [ ] **Step 3:** Verified by the Playwright smoke test in Task 14 (steps listed there). Commit.

### Task 10: Mind-map view

**Files:**
- Create: `app/src/components/MindMap.tsx`
- Modify: `Toolbar.tsx`, `AppPage.tsx`
- Test: `MindMap.test.tsx`

**Interfaces:**
- Consumes: `layoutMap`.
- Produces: `<MindMap idea={idea} zoom={z} onPick={(blockId) => …} />`; toolbar `맵 보기` / `맵 보기 끄기`.

- [ ] **Step 1: Write the failing test** — for the sample puzzle-game idea, one button per block with the block's title; clicking `구현` calls `onPick` with that block's id.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement. Entering the map fits zoom to the frame width (floor to 0.1, between 0.4 and 1) and restores the note zoom on leaving. `onPick` returns to the note with that block's editor open and scrolled into view.
- [ ] **Step 4:** Run — PASS. Commit.

### Task 11: Landing screen and example notes

**Files:**
- Create: `app/src/pages/Landing.tsx`
- Test: `Landing.test.tsx`

**Interfaces:**
- Consumes: `sampleData`, `NoteStatic`.
- Produces: route `/`.

Content, top to bottom: the app name `아이디어 정리 맵`; one sentence `떠오른 아이디어를 섹터별로 모으고, 질문에 답하며 구체화하고, 노트 한 장으로 한눈에 봐요.`; a primary button `바로 시작하기` → `/app`; the puzzle-game example note rendered with `NoteStatic` as the main picture; three short steps (`섹터를 고른다` / `질문에 답하며 채운다` / `블록을 잇고 손으로 적는다`) each with one line of explanation; a row of three more example notes (컨텐츠, 창업, 예술) that open the same note in the app; footer links `개인정보처리방침`, `이용약관`. A one-line note says the beta stores notes only on this device.

- [ ] **Step 1: Write the failing test** — the page has a link named `바로 시작하기` pointing to `/app`, links to `/privacy` and `/terms`, and the text `중력을 돌리는 퍼즐 게임`.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run — PASS. Commit.

### Task 12: Export to PNG and PDF

**Files:**
- Create: `app/src/export/exportNote.ts`, `app/src/components/ExportMenu.tsx`
- Modify: `Toolbar.tsx`
- Test: `exportNote.test.ts`

**Interfaces:**
- Produces:
  - `fileName(title: string, ext: 'png'|'pdf'): string` — strips `\ / : * ? " < > |`, trims, falls back to `아이디어` when empty, appends `.ext`
  - `pdfPageSize(w: number, h: number): { orientation: 'landscape'|'portrait'; format: [number, number] }` — page equals the note's size in px units
  - `exportPng(node: HTMLElement, title: string): Promise<void>`, `exportPdf(node: HTMLElement, title: string): Promise<void>` — render the note's `NoteStatic` node with html-to-image at `pixelRatio: 2` on a white (or dark-theme paper) background, cropped to `extent(idea)`; PDF places that image on one page with jspdf

- [ ] **Step 1: Write the failing tests** — `fileName('a/b:c?', 'png')` → `'abc.png'`; `fileName('  ', 'pdf')` → `'아이디어.pdf'`; `pdfPageSize(1200, 800).orientation` → `'landscape'`, `pdfPageSize(600, 900).orientation` → `'portrait'`.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement. Toolbar gets `내보내기` with `이미지(PNG)` and `PDF`. A failure shows `내보내기에 실패했어요. 다시 시도해 주세요.` and logs the error.
- [ ] **Step 4:** Run — PASS. Commit.

### Task 13: Privacy policy and terms pages

**Files:**
- Create: `app/src/pages/Privacy.tsx`, `Terms.tsx`, `app/src/content/privacy.ko.md`, `terms.ko.md`

Both pages open with a boxed line: `베타용 초안입니다. 정식 공개 전에 전문가 검토를 거쳐 바뀔 수 있습니다.` and the date `2026-12-03`.

Privacy covers, for the current beta: nothing is sent to a server; notes and photos stay in this browser's storage; how to delete them (delete the idea, or clear site data). Then a section `로그인이 추가되면` listing what will be collected (login provider account id, email, the notes and photos the person saves), why (sign-in and syncing across devices), how long (until account deletion), where it is stored (Supabase), and that account deletion removes it. Contact line left as `문의: (운영자 이메일을 넣어 주세요)` — the one place the operator must fill in.

Terms cover: what the service is; beta status and that data may be lost; the person owns what they write; no unlawful content; the service may change or stop; limitation of liability in plain words; governing law Republic of Korea.

- [ ] **Step 1:** Write both documents in plain Korean with the sections above; render them with headings and lists (no markdown library — author as TSX or a tiny heading/list renderer).
- [ ] **Step 2:** Footer links on Landing and AppPage reach both pages; each has a link back.
- [ ] **Step 3:** Commit.

### Task 14: Smoke test, save-failure notice, README

**Files:**
- Create: `app/e2e/smoke.spec.ts`, `app/playwright.config.ts`
- Modify: `AppPage.tsx` (notice), `README.md`

- [ ] **Step 1: Write the Playwright test** against `npm run preview`:
  1. `/` → click `바로 시작하기` → `개발` → open `중력을 돌리는 퍼즐 게임`; no console errors.
  2. Drag the second block by (40, 190); its position changes by that amount ±2.
  3. Drag the `se` handle of the first block by (80, 40); its width grows.
  4. `연결` mode: drag from one block to an unlinked one; the link count grows by 1.
  5. `펜` mode, width 8: draw a 400px horizontal line; `지우개`: drag across its middle; the stroke count is 2; `모두 지우기` → 0; `되돌리기` → 2.
  6. `표` → `예산표`; fill `서버 / 12,000` and `도메인 / 8000`; `완료`; the footer shows `20,000`.
  7. `맵 보기` → click a branch → an editor is open.
  8. Reload; the moved block is still at its new position.
  9. At 400px width `document.documentElement.scrollWidth` is 400.
- [ ] **Step 2:** Run — fix what fails.
- [ ] **Step 3:** When `saveFailed` is true, AppPage shows `저장 공간이 부족해 이 기기에 저장하지 못했어요. 사진을 줄이거나 내보내기로 보관해 주세요.`
- [ ] **Step 4:** README: how to run (`cd app && npm install && npm run dev`), test, build.
- [ ] **Step 5:** `npm test`, `npm run build`, Playwright all pass. Commit.
