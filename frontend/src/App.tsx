import { Dashboard } from './components/Dashboard'
import { TaskForm } from './components/TaskForm'
import { TaskList } from './components/TaskList'
import { useTasks } from './useTasks'

export default function App() {
  const {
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
  } = useTasks()

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to study tasks
      </a>

      <header className="app-header">
        <p className="eyebrow">Study planner</p>
        <h1>SLA Tracking</h1>
        <p>
          Track study tasks and see which ones are Pending, Overdue, or
          Completed. Due dates are calculated on business days by the server.
        </p>
      </header>

      {error && (
        <div className="app-error" role="alert">
          <p>{error}</p>
          <button type="button" className="secondary" onClick={dismissError}>
            Dismiss
          </button>
        </div>
      )}

      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <main id="main">
        <div className="top-grid">
          <Dashboard counts={dashboard} />
          <TaskForm
            saving={saving}
            fieldErrors={fieldErrors}
            onCreate={create}
            onDismissError={dismissError}
          />
        </div>

        <TaskList
          tasks={tasks}
          loading={loading}
          saving={saving}
          onComplete={complete}
        />
      </main>

      <footer className="app-footer">
        <p>
          Local-only demo. Data is stored in SQLite by the backend and is not
          shared with anyone.
        </p>
      </footer>
    </div>
  )
}
