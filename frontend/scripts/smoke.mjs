import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'

const APP = process.env.SMOKE_APP_URL ?? 'http://127.0.0.1:4173'
const API = process.env.SMOKE_API_URL ?? 'http://127.0.0.1:8000'
const checks = []

function check(name, condition, detail = '') {
  const passed = Boolean(condition)
  checks.push({ name, passed, detail })
  if (!passed) throw new Error(`FAILED: ${name}${detail ? ` (${detail})` : ''}`)
}

function addWorkingDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`)
  let counted = 0
  while (counted < days) {
    date.setUTCDate(date.getUTCDate() + 1)
    const weekday = date.getUTCDay()
    if (weekday !== 0 && weekday !== 6) counted += 1
  }
  return date.toISOString().slice(0, 10)
}

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
const page = await context.newPage()

const consoleErrors = []
const pageErrors = []
const failedRequests = []
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text())
})
page.on('pageerror', (error) => pageErrors.push(String(error)))
page.on('requestfailed', (request) =>
  failedRequests.push(
    `${request.method()} ${request.url()} ${request.failure()?.errorText ?? ''}`,
  ),
)

const form = () => page.locator('form.task-form')
const card = (title) => page.locator('li.task').filter({ hasText: title })

async function counts() {
  const read = async (selector) =>
    Number(await page.locator(selector).innerText())
  return {
    total: await read('.stat-total dd'),
    pending: await read('.stat-pending dd'),
    completed: await read('.stat-completed dd'),
    overdue: await read('.stat-overdue dd'),
  }
}

async function create(title, priority, description) {
  await form().getByLabel('Title', { exact: true }).fill(title)
  if (description) {
    await form()
      .getByLabel('Description (optional)', { exact: true })
      .fill(description)
  }
  await form().getByLabel('Priority', { exact: true }).selectOption(priority)
  await page.getByRole('button', { name: 'Add task' }).click()
  await card(title).waitFor({ state: 'visible' })
}

// --- service health -------------------------------------------------------
const health = await fetch(`${API}/health`)
check('GET /health returns 200', health.status === 200, `status=${health.status}`)
check(
  'GET /health body',
  JSON.stringify(await health.json()) === '{"status":"ok"}',
)
const apiHealth = await fetch(`${API}/api/health`)
check('GET /api/health returns 200', apiHealth.status === 200)

// --- initial render -------------------------------------------------------
await page.goto(APP, { waitUntil: 'networkidle' })
check(
  'page title',
  (await page.title()) === 'Study Planner · SLA Tracking',
  await page.title(),
)
check(
  'H1 visible',
  await page.getByRole('heading', { name: 'SLA Tracking', level: 1 }).isVisible(),
)
check(
  'empty state text',
  await page.getByText('No study tasks yet.').isVisible(),
)
const initial = await counts()
check(
  'initial dashboard is zeroed',
  JSON.stringify(initial) ===
    JSON.stringify({ total: 0, pending: 0, completed: 0, overdue: 0 }),
  JSON.stringify(initial),
)

// --- create one task per priority ----------------------------------------
await create('High priority smoke', 'High', 'High priority notes')
await create('Medium priority smoke', 'Medium')
await create('Low priority smoke', 'Low')

const apiTasks = (await (await fetch(`${API}/api/tasks`)).json()).tasks
check('three tasks persisted', apiTasks.length === 3, `count=${apiTasks.length}`)

const istToday = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date())

const allowances = { High: 1, Medium: 3, Low: 5 }
for (const task of apiTasks) {
  const expected = addWorkingDays(task.creation_date, allowances[task.priority])
  check(
    `SLA for ${task.priority} is correct`,
    task.sla_due_date === expected,
    `creation=${task.creation_date} due=${task.sla_due_date} expected=${expected}`,
  )
  check(
    `creation_date for ${task.priority} uses Asia/Kolkata`,
    task.creation_date === istToday,
    `creation=${task.creation_date} istToday=${istToday}`,
  )
  check(
    `${task.priority} task starts Pending`,
    task.status === 'Pending',
    task.status,
  )
}

for (const task of apiTasks) {
  const taskCard = card(task.title)
  await taskCard.waitFor({ state: 'visible' })
  check(
    `UI shows ${task.priority} priority`,
    await taskCard.getByText(task.priority, { exact: true }).isVisible(),
  )
  check(
    `UI shows creation_date for ${task.priority}`,
    await taskCard.getByText(task.creation_date, { exact: true }).isVisible(),
  )
  check(
    `UI shows SLA due date for ${task.priority}`,
    await taskCard.getByText(task.sla_due_date, { exact: true }).isVisible(),
  )
  check(
    `UI shows Pending for ${task.priority}`,
    /Pending/.test(await taskCard.locator('.status-badge').innerText()),
  )
  check(
    `created_at is labelled UTC for ${task.priority}`,
    / UTC$/.test(await taskCard.locator('.task-meta').innerText()),
  )
}

const afterCreate = await counts()
check(
  'dashboard after create',
  JSON.stringify(afterCreate) ===
    JSON.stringify({ total: 3, pending: 3, completed: 0, overdue: 0 }),
  JSON.stringify(afterCreate),
)

// newest first
const titles = await page.locator('li.task h3').allInnerTexts()
check(
  'newest-first ordering',
  JSON.stringify(titles) ===
    JSON.stringify([
      'Low priority smoke',
      'Medium priority smoke',
      'High priority smoke',
    ]),
  JSON.stringify(titles),
)

// --- complete a task ------------------------------------------------------
await page
  .getByRole('button', { name: 'Mark Medium priority smoke as completed' })
  .click()
await page.locator('li.task').filter({ hasText: 'Medium priority smoke' })
  .locator('.status-badge')
  .filter({ hasText: 'Completed' })
  .waitFor()
const afterComplete = await counts()
check(
  'dashboard after completion',
  JSON.stringify(afterComplete) ===
    JSON.stringify({ total: 3, pending: 2, completed: 1, overdue: 0 }),
  JSON.stringify(afterComplete),
)
check(
  'completed button is disabled',
  await page
    .getByRole('button', { name: 'Medium priority smoke is already completed' })
    .isDisabled(),
)

// --- reload persistence ---------------------------------------------------
await page.reload({ waitUntil: 'networkidle' })
check(
  'tasks survive browser reload',
  (await page.locator('li.task').count()) === 3,
  `count=${await page.locator('li.task').count()}`,
)
const afterReload = await counts()
check(
  'dashboard survives browser reload',
  JSON.stringify(afterReload) ===
    JSON.stringify({ total: 3, pending: 2, completed: 1, overdue: 0 }),
  JSON.stringify(afterReload),
)

// --- validation -----------------------------------------------------------
const beforeValidation = await counts()
await page.getByRole('button', { name: 'Add task' }).click()
check(
  'empty title is rejected in UI',
  await page.getByText('Title is required.').isVisible(),
)
await form().getByLabel('Title', { exact: true }).fill('a'.repeat(121))
await page.getByRole('button', { name: 'Add task' }).click()
check(
  'over-120 title is rejected in UI',
  await page
    .getByText('Title must be 120 characters or fewer.')
    .isVisible(),
)
const afterValidation = await counts()
check(
  'validation does not persist a task',
  JSON.stringify(afterValidation) === JSON.stringify(beforeValidation),
  `${JSON.stringify(beforeValidation)} -> ${JSON.stringify(afterValidation)}`,
)
await form().getByLabel('Title', { exact: true }).fill('')

const invalidRequests = [
  ['over-120 title', { title: 'b'.repeat(121), priority: 'High' }],
  [
    'over-1000 description',
    { title: 'Long description', description: 'd'.repeat(1001), priority: 'Low' },
  ],
  ['invalid priority', { title: 'Bad priority', priority: 'Urgent' }],
]
for (const [label, payload] of invalidRequests) {
  const response = await fetch(`${API}/api/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  check(`API rejects ${label}`, response.status === 422, `status=${response.status}`)
}

// --- literal text rendering ----------------------------------------------
const literalTitle = '<b>literal smoke</b>'
const literalDescription = '<img src=x onerror=alert(1)>'
await create(literalTitle, 'High', literalDescription)
const literalCard = card(literalTitle)
check(
  'HTML-like title renders literally',
  (await literalCard.locator('h3').innerText()) === literalTitle,
)
check(
  'title markup is not parsed',
  (await literalCard.locator('h3 b').count()) === 0,
)
check(
  'description renders literally',
  (await literalCard.getByText(literalDescription, { exact: true }).count()) ===
    1,
)
check('description markup is not parsed', (await literalCard.locator('img').count()) === 0)

// --- keyboard operation ---------------------------------------------------
await form().getByLabel('Title', { exact: true }).focus()
await page.keyboard.type('Keyboard smoke task')
await page.keyboard.press('Tab')
check(
  'Tab moves title -> description',
  await form().getByLabel('Description (optional)', { exact: true }).evaluate(
    (element) => element === document.activeElement,
  ),
)
await page.keyboard.press('Tab')
check(
  'Tab moves description -> priority',
  await form().getByLabel('Priority', { exact: true }).evaluate(
    (element) => element === document.activeElement,
  ),
)
await page.keyboard.press('Tab')
check(
  'Tab moves priority -> submit',
  await page
    .getByRole('button', { name: 'Add task' })
    .evaluate((element) => element === document.activeElement),
)
await page.keyboard.press('Enter')
await card('Keyboard smoke task').waitFor({ state: 'visible' })
check('task can be created with the keyboard', true)

// --- responsive -----------------------------------------------------------
await page.setViewportSize({ width: 375, height: 800 })
const overflow = await page.evaluate(
  () =>
    document.documentElement.scrollWidth -
    document.documentElement.clientWidth,
)
check('no horizontal overflow at 375px', overflow <= 1, `overflow=${overflow}`)
check('dashboard visible on mobile', await page.locator('.dashboard').isVisible())
check('task list visible on mobile', await page.locator('.task-list').isVisible())
await page.screenshot({
  path: 'test-results/production-smoke-mobile.png',
  fullPage: true,
})
await page.setViewportSize({ width: 1280, height: 900 })
await page.screenshot({
  path: 'test-results/production-smoke-desktop.png',
  fullPage: true,
})

// --- CORS -----------------------------------------------------------------
const preflight = await fetch(`${API}/api/tasks`, {
  method: 'OPTIONS',
  headers: {
    Origin: 'http://127.0.0.1:4173',
    'Access-Control-Request-Method': 'POST',
    'Access-Control-Request-Headers': 'content-type',
  },
})
check('allowed-origin preflight returns 200', preflight.status === 200, `status=${preflight.status}`)
check(
  'allowed-origin preflight echoes origin',
  preflight.headers.get('access-control-allow-origin') ===
    'http://127.0.0.1:4173',
  preflight.headers.get('access-control-allow-origin'),
)
const blockedPreflight = await fetch(`${API}/api/tasks`, {
  method: 'OPTIONS',
  headers: {
    Origin: 'http://localhost:5174',
    'Access-Control-Request-Method': 'GET',
  },
})
check(
  'unconfigured origin is rejected',
  blockedPreflight.status === 400,
  `status=${blockedPreflight.status}`,
)
check(
  'unconfigured origin gets no allow header',
  blockedPreflight.headers.get('access-control-allow-origin') === null,
)

await page.waitForLoadState('networkidle')
check('no console errors', consoleErrors.length === 0, consoleErrors.join(' | '))
check('no uncaught page errors', pageErrors.length === 0, pageErrors.join(' | '))
check(
  'no failed network requests',
  failedRequests.length === 0,
  failedRequests.join(' | '),
)

const summary = {
  app: APP,
  api: API,
  passed: checks.length,
  failed: checks.filter((c) => !c.passed).length,
  consoleErrors,
  pageErrors,
  failedRequests,
  finalCounts: await counts(),
  checks,
}
writeFileSync('test-results/production-smoke.json', JSON.stringify(summary, null, 2))
console.log(JSON.stringify(summary, null, 2))

await browser.close()
