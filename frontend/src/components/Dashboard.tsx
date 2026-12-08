import type { DashboardCounts } from '../types'

interface DashboardProps {
  counts: DashboardCounts
}

const ITEMS: Array<{
  key: keyof DashboardCounts
  label: string
  glyph: string
}> = [
  { key: 'total', label: 'Total', glyph: 'Σ' },
  { key: 'pending', label: 'Pending', glyph: '•' },
  { key: 'completed', label: 'Completed', glyph: '✓' },
  { key: 'overdue', label: 'Overdue', glyph: '!' },
]

export function Dashboard({ counts }: DashboardProps) {
  return (
    <section className="dashboard" aria-labelledby="dashboard-heading">
      <h2 id="dashboard-heading">Dashboard</h2>
      <dl className="dashboard-grid">
        {ITEMS.map(({ key, label, glyph }) => (
          <div className={`stat stat-${key}`} key={key}>
            <dt>
              <span aria-hidden="true" className="stat-glyph">
                {glyph}
              </span>{' '}
              {label}
            </dt>
            <dd aria-label={`${label}: ${counts[key]}`}>{counts[key]}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
