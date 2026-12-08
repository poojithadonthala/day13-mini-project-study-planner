import { useId, useState, type FormEvent } from 'react'
import type { Priority, TaskCreate } from '../types'
import { codePointLength } from '../utils/codePoints'

interface TaskFormProps {
  saving: boolean
  fieldErrors: Record<string, string>
  onCreate: (payload: TaskCreate) => Promise<boolean>
  onDismissError: () => void
}

const PRIORITIES: Priority[] = ['Low', 'Medium', 'High']
const TITLE_LIMIT = 120
const DESCRIPTION_LIMIT = 1000

export function TaskForm({
  saving,
  fieldErrors,
  onCreate,
  onDismissError,
}: TaskFormProps) {
  const titleId = useId()
  const descriptionId = useId()
  const priorityId = useId()
  const titleErrorId = useId()
  const descriptionErrorId = useId()
  const priorityErrorId = useId()
  const formErrorId = useId()
  const titleCountId = useId()
  const descriptionCountId = useId()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<Priority>('Medium')
  const [titleError, setTitleError] = useState('')
  const [descriptionError, setDescriptionError] = useState('')
  const [formError, setFormError] = useState('')

  const titleLength = codePointLength(title)
  const descriptionLength = codePointLength(description)
  const titleInvalid = Boolean(titleError || fieldErrors.title)
  const descriptionInvalid = Boolean(
    descriptionError || fieldErrors.description,
  )
  const priorityInvalid = Boolean(fieldErrors.priority)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setTitleError('Title is required.')
      return
    }
    if (codePointLength(trimmedTitle) > TITLE_LIMIT) {
      setTitleError('Title must be 120 characters or fewer.')
      return
    }
    setTitleError('')

    const trimmedDescription = description.trim()
    if (codePointLength(trimmedDescription) > DESCRIPTION_LIMIT) {
      setDescriptionError('Description must be 1000 characters or fewer.')
      return
    }
    setDescriptionError('')

    const payload: TaskCreate = {
      title: trimmedTitle,
      priority,
    }
    if (trimmedDescription) payload.description = trimmedDescription

    const saved = await onCreate(payload)
    if (saved) {
      setTitle('')
      setDescription('')
      setPriority('Medium')
    }
  }

  return (
    <form className="task-form" onSubmit={handleSubmit} noValidate>
      <h2>Add a study task</h2>
      <p className="hint">
        The SLA due date is calculated by the server using working days only.
      </p>

      {(formError || fieldErrors.body) && (
        <p className="form-error" id={formErrorId} role="alert">
          {formError || fieldErrors.body}
        </p>
      )}

      <div className="field">
        <label htmlFor={titleId}>Title</label>
        <input
          id={titleId}
          name="title"
          type="text"
          value={title}
          onChange={(event) => {
            setTitle(event.target.value)
            if (titleError) setTitleError('')
            if (fieldErrors.title) onDismissError()
          }}
          aria-invalid={titleInvalid}
          aria-describedby={[
            titleCountId,
            titleInvalid ? titleErrorId : null,
          ]
            .filter(Boolean)
            .join(' ')}
          autoComplete="off"
          required
        />
        <p className="char-count" id={titleCountId}>
          {titleLength}/{TITLE_LIMIT} characters
        </p>
        {(titleError || fieldErrors.title) && (
          <p className="field-error" id={titleErrorId}>
            {titleError || fieldErrors.title}
          </p>
        )}
      </div>

      <div className="field">
        <label htmlFor={descriptionId}>Description (optional)</label>
        <textarea
          id={descriptionId}
          name="description"
          value={description}
          rows={2}
          onChange={(event) => {
            setDescription(event.target.value)
            if (descriptionError) setDescriptionError('')
            if (fieldErrors.description) onDismissError()
          }}
          aria-invalid={descriptionInvalid}
          aria-describedby={[
            descriptionCountId,
            descriptionInvalid ? descriptionErrorId : null,
          ]
            .filter(Boolean)
            .join(' ')}
        />
        <p className="char-count" id={descriptionCountId}>
          {descriptionLength}/{DESCRIPTION_LIMIT} characters
        </p>
        {(descriptionError || fieldErrors.description) && (
          <p className="field-error" id={descriptionErrorId}>
            {descriptionError || fieldErrors.description}
          </p>
        )}
      </div>

      <div className="field">
        <label htmlFor={priorityId}>Priority</label>
        <select
          id={priorityId}
          name="priority"
          value={priority}
          onChange={(event) => {
            setPriority(event.target.value as Priority)
            if (fieldErrors.priority) onDismissError()
          }}
          aria-invalid={priorityInvalid}
          aria-describedby={priorityInvalid ? priorityErrorId : undefined}
        >
          {PRIORITIES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <p className="hint">
          High = 1 working day, Medium = 3, Low = 5 (Saturday and Sunday are
          skipped).
        </p>
        {fieldErrors.priority && (
          <p className="field-error" id={priorityErrorId}>
            {fieldErrors.priority}
          </p>
        )}
      </div>

      <button type="submit" disabled={saving}>
        {saving ? 'Saving…' : 'Add task'}
      </button>
    </form>
  )
}
