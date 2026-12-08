import type { Task } from '../types'
import { TaskItem } from './TaskItem'

interface TaskListProps {
  tasks: Task[]
  loading: boolean
  saving: boolean
  onComplete: (task: Task) => void
}

export function TaskList({
  tasks,
  loading,
  saving,
  onComplete,
}: TaskListProps) {
  return (
    <section className="task-list-section" aria-labelledby="tasks-heading">
      <h2 id="tasks-heading">Study tasks</h2>
      {loading ? (
        <p role="status">Loading study tasks…</p>
      ) : tasks.length === 0 ? (
        <p className="empty-state">No study tasks yet.</p>
      ) : (
        <ul className="task-list">
          {tasks.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              saving={saving}
              onComplete={onComplete}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
