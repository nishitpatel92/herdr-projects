// Fork (nishitpatel92, FORK.md): a space's live tasks under it in the list. Under each space, its tasks that need you,
// are at work or wait on something other than a start (Needs you, Ready, Merging, Working, Queued); never To do,
// Scheduled, Done or archived ones. Each row has the Tasks panel's own status icon and its order, so the list never says
// other than the panel; a tap opens the task as the panel's row does. Drawn through views.spaceTasks, which list.tsx's
// space row draws after itself (one hook in upstream's code); switched off in Settings › Plugins, it's gone.
import { definePlugin, useUI } from '@client/kernel.ts'
import { Row } from '@client/ui.tsx'
import { GROUPS, type Snapshot, type Task, type TaskStatus } from '@shared/types.ts'
import type { Space } from '@shared/view.ts'
import { open } from '../tasks/client.tsx'
import { StatusIcon } from '../tasks/icon.tsx'
import './sidebar-tasks.css'

/** the statuses shown, in the Tasks panel's order (types.ts GROUPS) */
export const LIVE: TaskStatus[] = ['need', 'ready', 'merging', 'work', 'queued']
const rank = (s: TaskStatus) => GROUPS.findIndex(([g]) => g === s)

/** a space's live tasks: the ones it started (task.place), live and not archived, needs-you first, then the panel's
 *  order, each group by name */
export function liveTasks(snap: Snapshot, placeId: string): Task[] {
  return snap.tasks
    .filter((t) => t.place === placeId && !t.archived && LIVE.includes(t.status))
    .sort((a, b) => rank(a.status) - rank(b.status) || a.name.localeCompare(b.name, undefined, { numeric: true }))
}

/** under: the group (or machine, "m:<key>") its space is in, section: its group's id. The rows carry their space's
 *  drag marks (data-project, -machine, -section, -drop), so they move with it, its group and its machine (drag.ts). */
export function SpaceTasks({ snap, place, sub, under, section }: { snap: Snapshot; place: Space; sub?: boolean; under: string; section?: string }) {
  const at = useUI((u) => u.task ?? u.max)
  const tasks = liveTasks(snap, place.id)
  return (
    <>
      {tasks.map((t) => (
        <div className="rowx" key={t.id} data-space-task={t.id} data-project={place.id} data-machine={place.machine} data-section={section} data-drop={under}>
          <Row lead={<StatusIcon t={t} time="none" />} label={t.name} className={sub ? 'stask sub2' : 'stask'} current={at === t.id} title={t.id} onClick={() => open(t)} />
        </div>
      ))}
    </>
  )
}

export default definePlugin({
  name: 'sidebar-tasks',
  setup(reg) {
    reg.views.spaceTasks = SpaceTasks
  },
})
