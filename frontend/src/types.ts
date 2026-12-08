export type Priority = 'Low' | 'Medium' | 'High'
export type TaskStatus = 'Pending' | 'Overdue' | 'Completed'

export interface Task {
  id: string
  title: string
  description: string
  priority: Priority
  created_at: string
  creation_timezone: string
  creation_date: string
  sla_due_date: string
  completed: boolean
  status: TaskStatus
}

export interface TaskCreate {
  title: string
  description?: string
  priority: Priority
}

export interface DashboardCounts {
  total: number
  pending: number
  completed: number
  overdue: number
}

export interface ApiErrorBody {
  error: {
    code: string
    message: string
    fields?: Record<string, string>
  }
}
