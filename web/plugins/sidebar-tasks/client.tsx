// Fork (nishitpatel92, FORK.md): a space's live tasks under it in the list. Under each space, the tasks its Tasks panel
// shows under Needs you and Working, then those of Up next that are Queued (waiting on another task or the machine's
// limits); never To do, Scheduled, Done or archived ones. Which tasks, their groups and order are the panel's own
// (view.ts taskInSpace, nowGroups with taskAlerts: a stopped or alerting task is under Needs you), each row has the
// panel's status icon, dimmed as the panel's when its machine can't be reached, and a tap opens the task as the panel's
// row does: the list never says other than the panel. Drawn through views.spaceTasks, which list.tsx's space row draws
// after itself (one hook in upstream's code); switched off in Settings › Plugins, it's gone.
import { definePlugin, useUI } from '@client/kernel.ts'
import { Row } from '@client/ui.tsx'
import type { Snapshot, Task } from '@shared/types.ts'
import { taskAlerts } from '@shared/needs-you.ts'
import { nowGroups, placeDown, taskInSpace, type Space } from '@shared/view.ts'
import { open } from '../tasks/client.tsx'
import { StatusIcon } from '../tasks/icon.tsx'
import './sidebar-tasks.css'

/** a space's live tasks, as its Tasks panel groups and orders them: Needs you, Working, then Up next's Queued ones */
export function liveTasks(snap: Snapshot, placeId: string): Task[] {
  const groups = nowGroups(snap.tasks.filter((t) => taskInSpace(t, placeId)), taskAlerts(snap))
  const of = (name: string) => groups.find((g) => g.name === name)?.tasks ?? []
  return [...of('Needs you'), ...of('Working'), ...of('Up next').filter((t) => t.status === 'queued')]
}

/** section: its space's group's id. The rows carry their space's drag marks (data-project, -machine, -section), so they
 *  move with it, its group and its machine (drag.ts). Not data-drop: that would light a task row as the place a dragged
 *  space lands before; over them, a space dragged from another group stays in its own (drop it on a space or a heading). */
export function SpaceTasks({ snap, place, sub, section }: { snap: Snapshot; place: Space; sub?: boolean; under: string; section?: string }) {
  const at = useUI((u) => u.task ?? u.max)
  const tasks = liveTasks(snap, place.id)
  return (
    <>
      {tasks.map((t) => {
        // the task's own space's machine, as the panel's row (a task listed through also may be another's)
        const down = !!placeDown(snap, t.place)
        return (
        <div className="rowx" key={t.id} data-space-task={t.id} data-project={place.id} data-machine={place.machine} data-section={section}>
          <Row lead={<StatusIcon t={t} time="none" dim={down} />} label={t.name} className={['stask', sub ? 'sub2' : '', down ? 'dim' : ''].join(' ')} current={at === t.id} title={t.id} onClick={() => open(t)} />
        </div>
        )
      })}
    </>
  )
}

export default definePlugin({
  name: 'sidebar-tasks',
  setup(reg) {
    reg.views.spaceTasks = SpaceTasks
  },
})
