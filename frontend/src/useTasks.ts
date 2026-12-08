import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ApiRequestError,
  completeTask,
  createTask,
  getDashboard,
  listTasks,
} from './api'
import type { DashboardCounts, Task, TaskCreate } from './types'

const EMPTY_DASHBOARD: DashboardCounts = {
  total: 0,
  pending: 0,
  completed: 0,
  overdue: 0,
}

export interface UseTasksResult {
  tasks: Task[]
  dashboard: DashboardCounts
  loading: boolean
  saving: boolean
  error: string | null
  fieldErrors: Record<string, string>
  announcement: string
  create: (payload: TaskCreate) => Promise<boolean>
  complete: (task: Task) => Promise<void>
  dismissError: () => void
}

export function useTasks(): UseTasksResult {
  const [tasks, setTasks] = useState<Task[]>([])
  const [dashboard, setDashboard] = useState<DashboardCounts>(EMPTY_DASHBOARD)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [announcement, setAnnouncement] = useState('')
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const refresh = useCallback(async () => {
    const [taskResponse, dashboardResponse] = await Promise.all([
      listTasks(),
      getDashboard(),
    ])
    if (!mounted.current) return
    setTasks(taskResponse.tasks)
    setDashboard(dashboardResponse)
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        await refresh()
      } catch (caught) {
        if (!cancelled) {
          setError(
            caught instanceof ApiRequestError
              ? caught.message
              : 'Could not load your study tasks.',
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [refresh])

  const create = useCallback(
    async (payload: TaskCreate): Promise<boolean> => {
      setSaving(true)
      setError(null)
      setFieldErrors({})
      try {
        const created = await createTask(payload)
        await refresh()
        setAnnouncement(`Added task "${created.title}".`)
        return true
      } catch (caught) {
        if (caught instanceof ApiRequestError) {
          setFieldErrors(caught.fields)
          if (!Object.keys(caught.fields).length) setError(caught.message)
        } else {
          setError('Could not save the task. Please try again.')
        }
        return false
      } finally {
        if (mounted.current) setSaving(false)
      }
    },
    [refresh],
  )

  const complete = useCallback(
    async (task: Task): Promise<void> => {
      setSaving(true)
      setError(null)
      try {
        const updated = await completeTask(task.id)
        await refresh()
        setAnnouncement(`Task "${updated.title}" marked Completed.`)
      } catch (caught) {
        setError(
          caught instanceof ApiRequestError
            ? caught.message
            : 'Could not complete the task. Please try again.',
        )
      } finally {
        if (mounted.current) setSaving(false)
      }
    },
    [refresh],
  )

  const dismissError = useCallback(() => {
    setError(null)
    setFieldErrors({})
  }, [])

  return {
    tasks,
    dashboard,
    loading,
    saving,
    error,
    fieldErrors,
    announcement,
    create,
    complete,
    dismissError,
  }
}
