import type {
  ApiErrorBody,
  DashboardCounts,
  Task,
  TaskCreate,
} from './types'

// Same-origin by default: Vite proxies /api to the FastAPI service in dev and
// preview. Set VITE_API_BASE_URL only when calling the API cross-origin.
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(
  /\/+$/,
  '',
)

export class ApiRequestError extends Error {
  readonly code: string
  readonly fields: Record<string, string>

  constructor(message: string, code: string, fields: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiRequestError'
    this.code = code
    this.fields = fields
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    })
  } catch {
    throw new ApiRequestError(
      'Could not reach the study planner service. Is the backend running?',
      'network_error',
    )
  }

  if (!response.ok) {
    let body: ApiErrorBody | null = null
    try {
      body = (await response.json()) as ApiErrorBody
    } catch {
      body = null
    }
    const message =
      body?.error?.message ?? 'Something went wrong. Please try again.'
    throw new ApiRequestError(
      message,
      body?.error?.code ?? 'unknown_error',
      body?.error?.fields ?? {},
    )
  }

  return (await response.json()) as T
}

export function listTasks(): Promise<{ tasks: Task[] }> {
  return request<{ tasks: Task[] }>('/api/tasks')
}

export function createTask(payload: TaskCreate): Promise<Task> {
  return request<Task>('/api/tasks', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function completeTask(id: string): Promise<Task> {
  return request<Task>(`/api/tasks/${encodeURIComponent(id)}/complete`, {
    method: 'POST',
  })
}

export function getDashboard(): Promise<DashboardCounts> {
  return request<DashboardCounts>('/api/dashboard')
}
