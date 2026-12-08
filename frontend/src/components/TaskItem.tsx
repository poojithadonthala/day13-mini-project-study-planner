import type { Task, TaskStatus } from '../types'

interface TaskItemProps {
  task: Task
  saving: boolean
  onComplete: (task: Task) => void
}

const STATUS_GLYPHS: Record<TaskStatus, string> = {
  Pending: '•',
  Overdue: '!',
  Completed: '✓',
}

function formatCreatedAtUtc(value: string): string {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toISOString().replace('.000Z', 'Z').replace('Z', ' UTC')
}

export function TaskItem({ task, saving, onComplete }: TaskItemProps) {
  return (
    <li className={`task task-${task.status.toLowerCase()}`}>
      <article aria-labelledby={`task-title-${task.id}`}>
        <header className="task-header">
          <h3 id={`task-title-${task.id}`}>{task.title}</h3>
          <p
            className={`status-badge status-${task.status.toLowerCase()}`}
            aria-label={`Status: ${task.status}`}
          >
            <span aria-hidden="true">{STATUS_GLYPHS[task.status]}</span>{' '}
            {task.status}
          </p>
        </header>

        {task.description && <p className="task-description">{task.description}</p>}

        <dl className="task-meta">
          <div>
            <dt>Priority</dt>
            <dd>{task.priority}</dd>
          </div>
          <div>
            <dt>Creation date</dt>
            <dd>{task.creation_date}</dd>
          </div>
          <div>
            <dt>SLA due date</dt>
            <dd>{task.sla_due_date}</dd>
          </div>
          <div>
            <dt>Created</dt>
            <dd>{formatCreatedAtUtc(task.created_at)}</dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={() => onComplete(task)}
          disabled={task.completed || saving}
          aria-label={
            task.completed
              ? `${task.title} is already completed`
              : `Mark ${task.title} as completed`
          }
        >
          {task.completed ? 'Completed' : 'Mark as completed'}
        </button>
      </article>
    </li>
  )
}
