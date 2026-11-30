import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Snapshot, Task, TaskStatus } from '@shared/types.ts'

// Fork (FORK.md): a space's live tasks under it in the list (web/plugins/sidebar-tasks).

const { registry } = await import('@client/kernel.ts')
const { List } = await import('@client/list.tsx')
const plugin = (await import('./client.tsx')).default
const { liveTasks, LIVE } = await import('./client.tsx')
plugin.setup(registry)

const place = (id: string, x = {}) => ({ id, name: id, machine: 'mini', level: 0 as const, status: 'idle' as const, mode: 'regular' as const, chat: id, ...x })
const task = (id: string, status: TaskStatus, placeId: string, x: Partial<Task> = {}): Task => ({ id, name: `${id} title`, status, place: placeId, age: '', ...x }) as Task

const snap: Snapshot = {
  name: '',
  host: 'mini',
  user: '',
  everything: 'home',
  places: [place('home', { home: true }), place('shop'), place('blog'), place('docs')],
  machines: [{ id: 'm:mini', machine: 'mini', name: 'mini', status: 'idle' }],
  tasks: [
    task('SHOP-3', 'work', 'shop'),
    task('SHOP-1', 'need', 'shop'),
    task('SHOP-9', 'queued', 'shop'),
    task('SHOP-2', 'ready', 'shop'),
    task('SHOP-4', 'todo', 'shop'),
    task('SHOP-5', 'scheduled', 'shop'),
    task('SHOP-6', 'done', 'shop'),
    task('SHOP-7', 'work', 'shop', { archived: 1 }),
    task('SHOP-8', 'merging', 'shop'),
    task('SHOP-10', 'work', 'shop'),
    task('BLOG-1', 'work', 'blog', { also: ['shop'] }),
  ],
  automations: {},
  artifacts: [],
  asks: {},
  needs: [],
  settings: [],
  sections: [{ id: 'g1', name: 'Writing', machine: 'mini', spaces: ['docs'] }],
} as unknown as Snapshot

test('a space lists only its own live tasks, in the Tasks panel order (needs you first), each status by name', () => {
  expect(LIVE).toEqual(['need', 'ready', 'merging', 'work', 'queued'])
  // never To do, Scheduled, Done or archived; another space's task working in this folder (also) stays under its own
  expect(liveTasks(snap, 'shop').map((t) => t.id)).toEqual(['SHOP-1', 'SHOP-2', 'SHOP-8', 'SHOP-3', 'SHOP-10', 'SHOP-9'])
  expect(liveTasks(snap, 'blog').map((t) => t.id)).toEqual(['BLOG-1'])
  expect(liveTasks(snap, 'docs')).toEqual([])
})

test('the list draws them right under their space, with the panel status icon and the drag marks of their space', () => {
  const html = renderToStaticMarkup(<List snap={snap} />)
  const at = (s: string) => html.indexOf(s)
  const shop = at('data-project="shop"')
  const blog = at('data-project="blog"')
  expect(shop).toBeGreaterThan(0)
  for (const id of ['SHOP-1', 'SHOP-2', 'SHOP-8', 'SHOP-3', 'SHOP-10', 'SHOP-9']) {
    const i = at(`data-space-task="${id}"`)
    expect(i).toBeGreaterThan(shop)
  }
  // in order, and all before the next space
  const order = ['SHOP-1', 'SHOP-2', 'SHOP-8', 'SHOP-3', 'SHOP-10', 'SHOP-9'].map((id) => at(`data-space-task="${id}"`))
  expect([...order].sort((a, b) => a - b)).toEqual(order)
  const next = Math.min(...[blog, at('data-project="docs"')].filter((i) => i > shop))
  expect(Math.max(...order)).toBeLessThan(next)
  for (const id of ['SHOP-4', 'SHOP-5', 'SHOP-6', 'SHOP-7']) expect(html).not.toContain(`data-space-task="${id}"`)
  const row = html.slice(at('data-space-task="SHOP-1"'), at('data-space-task="SHOP-2"'))
  expect(row).toContain('data-project="shop"')
  expect(row).toContain('data-machine="mini"')
  expect(row).toContain('data-drop="m:mini"')
  expect(row).toContain('class="tring')
  expect(row).toContain('SHOP-1 title')
  expect(row).toContain('stask')
})
