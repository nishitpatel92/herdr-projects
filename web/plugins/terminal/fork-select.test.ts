import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import type { Terminal } from '@xterm/xterm'
import type { LinkLayer } from './linklayer.ts'

// Fork (FORK.md): selecting and copying a terminal's text with the mouse, and its prompt's icons (fork-select.ts).

const { cellAt, copyKey, ICONS, span, withSelect } = await import('./fork-select.ts')

test('a point on the page is the cell under it, a point off the grid the nearest one, in buffer rows', () => {
  const box = { left: 100, top: 50 }, cell = { width: 8, height: 18 }
  expect(cellAt(100, 50, box, cell, 80, 24, 0)).toEqual({ col: 0, row: 0 })
  expect(cellAt(100 + 8 * 3 + 7, 50 + 18 * 2 + 17, box, cell, 80, 24, 0)).toEqual({ col: 3, row: 2 })
  // scrolled up through the history: the grid's first row is buffer row 40
  expect(cellAt(100, 50 + 18, box, cell, 80, 24, 40)).toEqual({ col: 0, row: 41 })
  expect(cellAt(0, 0, box, cell, 80, 24, 0)).toEqual({ col: 0, row: 0 })
  expect(cellAt(5000, 5000, box, cell, 80, 24, 10)).toEqual({ col: 79, row: 33 })
})

test('a drag marks the cells between its ends, both included, whichever way it went', () => {
  expect(span({ col: 2, row: 1 }, { col: 5, row: 1 }, 80)).toEqual({ col: 2, row: 1, length: 4 })
  expect(span({ col: 5, row: 1 }, { col: 2, row: 1 }, 80)).toEqual({ col: 2, row: 1, length: 4 })
  // across rows: to the end of the first, the whole middle one, the start of the last
  expect(span({ col: 78, row: 3 }, { col: 1, row: 5 }, 80)).toEqual({ col: 78, row: 3, length: 2 + 80 + 2 })
  expect(span({ col: 1, row: 5 }, { col: 78, row: 3 }, 80)).toEqual({ col: 78, row: 3, length: 84 })
})

test('Cmd+C and Ctrl+Shift+C copy; plain Ctrl+C stays the terminal interrupt', () => {
  const k = (key: string, m: Partial<Record<'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey', boolean>>) => copyKey({ key, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...m })
  expect(k('c', { metaKey: true })).toBe(true)
  expect(k('C', { ctrlKey: true, shiftKey: true })).toBe(true)
  expect(k('c', { ctrlKey: true })).toBe(false)
  expect(k('c', {})).toBe(false)
  expect(k('v', { metaKey: true })).toBe(false)
  expect(k('c', { metaKey: true, altKey: true })).toBe(false)
})

/** a terminal and the box over it, as far as withSelect touches them */
function rig() {
  const sel: { select?: [number, number, number]; cleared: number } = { cleared: 0 }
  let marked = ''
  const screen = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 240 }) }
  const term = {
    cols: 80,
    rows: 10,
    element: { querySelector: () => screen },
    buffer: { active: { viewportY: 0 } },
    _core: { _renderService: { dimensions: { css: { cell: { width: 10, height: 24 } } } } },
    select(c: number, r: number, l: number) { sel.select = [c, r, l]; marked = `${c},${r},${l}` },
    clearSelection() { sel.cleared++; marked = '' },
    hasSelection: () => marked !== '',
    getSelection: () => marked,
    options: { fontFamily: 'mono, icons' },
    refreshed: 0,
    refresh() { (this as unknown as { refreshed: number }).refreshed++ },
  } as unknown as Terminal & { refreshed: number }
  const fonts = new EventTarget()
  const cap = Object.assign(new EventTarget(), { ownerDocument: { activeElement: null, fonts }, focused: 0, captured: 0, focus() { this.focused++ }, setPointerCapture() { this.captured++ } })
  let disposed = 0
  const layer = { at: () => null, hover() {}, rect: () => null, redraw() {}, dispose: () => { disposed++ } } as LinkLayer
  const copies: string[] = []
  const wrapped = withSelect(layer, term, cap as unknown as HTMLElement, async (t) => { copies.push(t); return true })
  const fire = <E extends Event>(type: string, x: object = {}, make = () => new Event(type, { cancelable: true }) as E) => {
    const e = Object.assign(make(), x)
    cap.dispatchEvent(e)
    return e
  }
  const mouse = (type: string, x: number, y: number, more: object = {}) => fire(type, { pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, pointerId: 1, clientX: x, clientY: y, ...more })
  return { term, fonts, sel, cap, wrapped, copies, fire, mouse, disposed: () => disposed, marked: () => marked }
}

test('a mouse drag selects from the cell it went down on to the one it is over, and its click is swallowed', () => {
  const r = rig()
  r.mouse('pointerdown', 15, 30)
  r.mouse('pointermove', 16, 31) // under 3 px: still a click
  expect(r.sel.select).toBeUndefined()
  r.mouse('pointermove', 55, 78)
  expect(r.sel.select).toEqual([1, 1, 80 * 3 + 5 - (80 + 1) + 1])
  expect(r.cap.captured).toBe(1)
  r.mouse('pointerup', 55, 78)
  expect(r.sel.cleared).toBe(0)
  expect(r.cap.focused).toBe(1)
  // the click the drag ends with reaches nothing else (a link under the mouse doesn't open)
  let reached = false
  r.cap.addEventListener('click', () => { reached = true })
  expect(r.fire('click').defaultPrevented).toBe(true)
  expect(reached).toBe(false)
  // the next plain click does, and clears the selection
  r.mouse('pointerdown', 15, 30)
  r.mouse('pointerup', 15, 30)
  expect(r.fire('click').defaultPrevented).toBe(false)
  expect(reached).toBe(true)
  expect(r.sel.cleared).toBe(1)
})

test("a drag whose click never came doesn't swallow the next tap's", () => {
  const r = rig()
  r.mouse('pointerdown', 15, 30)
  r.mouse('pointermove', 200, 100)
  r.mouse('pointerup', 200, 100)
  // no click: the button went up outside the window; then a finger taps
  r.mouse('pointerdown', 15, 30, { pointerType: 'touch' })
  expect(r.fire('click').defaultPrevented).toBe(false)
})

test('a mouse-down whose release the box never heard arms no drag: the next plain move selects nothing', () => {
  const r = rig()
  r.mouse('pointerdown', 15, 30)
  // no pointerup (a Ctrl+click's context menu took it); the mouse moves on with no button held
  r.mouse('pointermove', 200, 100, { buttons: 0 })
  r.mouse('pointermove', 300, 150, { buttons: 1 })
  expect(r.sel.select).toBeUndefined()
  expect(r.cap.focused).toBe(0)
  // a drag under way whose release was lost: what it marked stays, and the keys come to the box to copy it
  r.mouse('pointerdown', 15, 30)
  r.mouse('pointermove', 200, 100)
  r.mouse('pointermove', 210, 100, { buttons: 0 })
  expect(r.sel.select).toBeDefined()
  expect(r.cap.focused).toBe(1)
})

test('the icon font arriving makes xterm measure its characters again', () => {
  const r = rig()
  const load = (family: string) => r.fonts.dispatchEvent(Object.assign(new Event('loadingdone'), { fontfaces: [{ family }] }))
  load('Inter')
  expect(r.term.options.fontFamily).toBe('mono, icons')
  load(`"${ICONS}"`)
  expect(r.term.options.fontFamily).toBe('mono, icons ')
  expect(r.term.refreshed).toBe(1)
  load(ICONS)
  expect(r.term.options.fontFamily).toBe('mono, icons')
  r.wrapped.dispose()
  load(ICONS)
  expect(r.term.refreshed).toBe(2)
})

test('a finger or a right button never selects', () => {
  const r = rig()
  r.mouse('pointerdown', 15, 30, { pointerType: 'touch' })
  r.mouse('pointermove', 200, 200, { pointerType: 'touch' })
  r.mouse('pointerup', 200, 200, { pointerType: 'touch' })
  r.mouse('pointerdown', 15, 30, { button: 2 })
  r.mouse('pointermove', 200, 200, { button: 2 })
  r.mouse('pointerup', 200, 200, { button: 2 })
  expect(r.sel.select).toBeUndefined()
  expect(r.sel.cleared).toBe(0)
})

test('the copy keys copy the selection and reach no one else; without one they pass', async () => {
  const r = rig()
  let reached = 0
  r.cap.addEventListener('keydown', () => { reached++ })
  const key = (k: object) => r.fire('keydown', { key: 'c', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...k })
  // nothing selected: Cmd+C goes on as before; Ctrl+Shift+C stops (it never becomes the shell's Ctrl+C)
  expect(key({ metaKey: true }).defaultPrevented).toBe(false)
  expect(reached).toBe(1)
  expect(key({ ctrlKey: true, shiftKey: true }).defaultPrevented).toBe(true)
  expect(reached).toBe(1)
  expect(r.copies).toEqual([])
  r.mouse('pointerdown', 0, 0)
  r.mouse('pointermove', 50, 0)
  r.mouse('pointerup', 50, 0)
  expect(key({ metaKey: true }).defaultPrevented).toBe(true)
  expect(key({ ctrlKey: true, shiftKey: true }).defaultPrevented).toBe(true)
  expect(reached).toBe(1)
  expect(r.copies).toEqual([r.marked(), r.marked()])
  // plain Ctrl+C is the shell's interrupt, selection or not
  expect(key({ ctrlKey: true }).defaultPrevented).toBe(false)
  expect(reached).toBe(2)
  // the Edit menu's Copy
  const data = new Map<string, string>()
  const e = r.fire('copy', { clipboardData: { setData: (t: string, v: string) => data.set(t, v) } })
  expect(e.defaultPrevented).toBe(true)
  expect(data.get('text/plain')).toBe(r.marked())
})

test('it ends with the link layer: no more listening once disposed', () => {
  const r = rig()
  r.wrapped.dispose()
  expect(r.disposed()).toBe(1)
  r.mouse('pointerdown', 0, 0)
  r.mouse('pointermove', 50, 0)
  expect(r.sel.select).toBeUndefined()
})

test("the terminal's font list ends with the symbols font, declared for the private use areas only", () => {
  const client = readFileSync(new URL('./client.tsx', import.meta.url), 'utf8')
  expect(client).toContain("monospace, '${ICONS}'`")
  const css = readFileSync(new URL('./fork-select.css', import.meta.url), 'utf8')
  expect(css).toContain(`font-family:'${ICONS}'`)
  // only the bundled file, whose size the 60% below is for
  expect(css).toContain("src:url('./fork-symbols.woff2') format('woff2');")
  expect(css).toContain('unicode-range:U+E000-F8FF,U+F0000-FFFFD')
  // an icon is one cell wide (a whole em in the font itself)
  expect(css).toContain('size-adjust:60%')
  // the file is there, and is a woff2
  expect(readFileSync(new URL('./fork-symbols.woff2', import.meta.url)).subarray(0, 4).toString('latin1')).toBe('wOF2')
})
