// Fork (FORK.md): selecting and copying a terminal's text with the mouse, and its prompt's icons.
//
// Select and copy. The box over the terminal (.tcap) takes every pointer, so xterm never sees a drag and its own
// selection never starts (linklayer.ts). This does it for xterm, on the box: a mouse drag marks the cells from where it
// started to where it is (term.select, drawn by xterm), Cmd+C (Ctrl+Shift+C off a Mac, or the Edit menu's Copy) puts
// them on the clipboard, and a plain click clears them. Only a mouse: a finger still scrolls, taps and holds links as
// before. A click that ends a drag is the drag's alone, so a drag that ends over a link doesn't open it.
//
// Icons. A Nerd Font prompt (powerlevel10k, starship and the rest) draws its icons from Unicode's private use area,
// which no font in the terminal's list has, so the browser draws empty boxes. ICONS is Nerd Fonts' symbols-only font
// (MIT, fork-symbols-LICENSE.txt), last in the list: fetched only for a character in that area (fork-select.css's
// unicode-range). The Herdr window bundles the same font.
import type { Terminal } from '@xterm/xterm'
import { notice } from '@client/kernel.ts'
import { copyText } from '@client/copy.ts'
import type { LinkLayer } from './linklayer.ts'
import './fork-select.css'

/** the family fork-select.css declares, to end the terminal's font list with */
export const ICONS = 'Shepherdr Symbols'

/** a mouse moved this far (px) from where it went down is a drag, not a click */
const DRAG = 3

type Core = { _core?: { _renderService?: { dimensions?: { css?: { cell?: { width: number; height: number } } } } } }

export type Cell = { col: number; row: number }

/** the cell under a point of the page: `box` is the drawn grid's place, `cell` one cell's size, `top` the buffer row
 *  at the grid's first row; a point off the grid takes the nearest cell */
export function cellAt(x: number, y: number, box: { left: number; top: number }, cell: { width: number; height: number }, cols: number, rows: number, top: number): Cell {
  const clamp = (n: number, hi: number) => Math.max(0, Math.min(hi, n))
  return { col: clamp(Math.floor((x - box.left) / cell.width), cols - 1), row: clamp(Math.floor((y - box.top) / cell.height), rows - 1) + top }
}

/** the run of cells from one end of a drag to the other, whichever came first, both ends included, as term.select
 *  takes it */
export function span(a: Cell, b: Cell, cols: number): { col: number; row: number; length: number } {
  const [from, to] = a.row * cols + a.col <= b.row * cols + b.col ? [a, b] : [b, a]
  return { col: from.col, row: from.row, length: to.row * cols + to.col - (from.row * cols + from.col) + 1 }
}

/** the copy keys: Cmd+C on a Mac, Ctrl+Shift+C anywhere (plain Ctrl+C stays the terminal's own interrupt) */
export const copyKey = (e: { key: string; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }) =>
  e.key.toLowerCase() === 'c' && !e.altKey && ((e.metaKey && !e.ctrlKey) || (e.ctrlKey && e.shiftKey && !e.metaKey))

/** mouse selection on the box over `term`; it ends with the link layer it wraps (whose dispose the terminal's own
 *  cleanup already calls) */
export function withSelect(layer: LinkLayer, term: Terminal, cap: HTMLElement | null, copy = copyText): LinkLayer {
  if (!cap) return layer
  const screen = term.element?.querySelector<HTMLElement>('.xterm-screen')
  let start: { x: number; y: number; cell: Cell; id: number } | null = null
  let dragged = false

  const cellOf = (x: number, y: number) => {
    const r = screen!.getBoundingClientRect()
    const c = (term as unknown as Core)._core?._renderService?.dimensions?.css?.cell
    const size = c && c.width > 0 && c.height > 0 ? c : { width: r.width / term.cols || 8, height: r.height / term.rows || 17 }
    return cellAt(x, y, r, size, term.cols, term.rows, term.buffer.active.viewportY)
  }
  // the keys come here, so Cmd+C copies what was just marked (a drag from a link never focused the box)
  const focus = () => {
    if (cap.ownerDocument?.activeElement !== cap) cap.focus({ preventScroll: true })
  }
  const down = (e: PointerEvent) => {
    // a drag whose click never came (let go outside the window) doesn't swallow this one's
    dragged = false
    if (e.pointerType !== 'mouse' || e.button !== 0 || !screen) return
    start = { x: e.clientX, y: e.clientY, cell: cellOf(e.clientX, e.clientY), id: e.pointerId }
  }
  const move = (e: PointerEvent) => {
    if (!start || e.pointerId !== start.id) return
    // the button went up where the box never heard it (a Ctrl+click's menu, a menu over the box): no drag
    if (!(e.buttons & 1)) {
      start = null
      if (dragged) focus()
      dragged = false
      return
    }
    if (!dragged) {
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < DRAG) return
      dragged = true
      // the moves keep coming here when the mouse leaves the box mid-drag
      cap.setPointerCapture?.(e.pointerId)
    }
    const s = span(start.cell, cellOf(e.clientX, e.clientY), term.cols)
    term.select(s.col, s.row, s.length)
  }
  const up = (e: PointerEvent) => {
    if (!start || e.pointerId !== start.id) return
    start = null
    if (!dragged) return term.clearSelection()
    focus()
  }
  const click = (e: MouseEvent) => {
    if (!dragged) return
    dragged = false
    e.preventDefault()
    e.stopImmediatePropagation()
  }
  const key = (e: KeyboardEvent) => {
    if (!copyKey(e)) return
    // Ctrl+Shift+C with nothing marked copies nothing, never an interrupt (Cmd+C sends no key either way)
    if (!term.hasSelection()) {
      if (e.ctrlKey) {
        e.preventDefault()
        e.stopImmediatePropagation()
      }
      return
    }
    e.preventDefault()
    e.stopImmediatePropagation()
    void copy(term.getSelection(), cap).then((ok) => ok && notice('Copied'))
  }
  // the Edit menu's Copy (and any copy the keys above didn't take)
  const copied = (e: ClipboardEvent) => {
    if (!term.hasSelection() || !e.clipboardData) return
    e.preventDefault()
    e.clipboardData.setData('text/plain', term.getSelection())
  }
  // xterm measures each character's width once and keeps it; the icon font arrives only once an icon shows, so the
  // icons it measured before then (with the box drawn for a missing one) are measured again: a changed font list
  // (the same one, a space added or taken off) is what makes xterm forget its widths (its DOM renderer's
  // WidthCache.setFont, xterm's own code: read it again when xterm is updated)
  const fonts = cap.ownerDocument?.fonts
  const loaded = (e: Event) => {
    if (!(e as FontFaceSetLoadEvent).fontfaces?.some((f) => f.family.replace(/["']/g, '') === ICONS)) return
    const f = term.options.fontFamily ?? ''
    term.options.fontFamily = f.endsWith(' ') ? f.trimEnd() : `${f} `
    term.refresh(0, term.rows - 1)
  }
  fonts?.addEventListener('loadingdone', loaded)
  const on: [string, EventListener][] = [['pointerdown', down as EventListener], ['pointermove', move as EventListener], ['pointerup', up as EventListener], ['pointercancel', ((e: PointerEvent) => { up(e); dragged = false }) as EventListener], ['click', click as EventListener], ['keydown', key as EventListener], ['copy', copied as EventListener]]
  for (const [t, f] of on) cap.addEventListener(t, f)
  return {
    ...layer,
    dispose() {
      for (const [t, f] of on) cap.removeEventListener(t, f)
      fonts?.removeEventListener('loadingdone', loaded)
      layer.dispose()
    },
  }
}
