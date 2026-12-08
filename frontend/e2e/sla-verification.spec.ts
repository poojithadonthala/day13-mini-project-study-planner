import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test'

const API = 'http://127.0.0.1:8000'

test.describe.configure({ mode: 'serial' })

async function reset(request: APIRequestContext) {
  const response = await request.post(`${API}/__test__/reset`)
  expect(response.ok()).toBeTruthy()
}

async function setClock(request: APIRequestContext, now: string) {
  const response = await request.post(`${API}/__test__/clock`, {
    data: { now },
  })
  expect(response.ok()).toBeTruthy()
}

function taskCard(page: Page, title: string) {
  return page.locator('li.task').filter({ hasText: title })
}

async function dashboardValues(page: Page) {
  const read = async (selector: string) =>
    Number(await page.locator(selector).innerText())
  return {
    total: await read('.stat-total dd'),
    pending: await read('.stat-pending dd'),
    completed: await read('.stat-completed dd'),
    overdue: await read('.stat-overdue dd'),
  }
}

async function createTask(
  page: Page,
  title: string,
  priority: string,
  description?: string,
) {
  const form = page.locator('form.task-form')
  await form.getByLabel('Title', { exact: true }).fill(title)
  if (description !== undefined) {
    await form
      .getByLabel('Description (optional)', { exact: true })
      .fill(description)
  }
  await form.getByLabel('Priority', { exact: true }).selectOption(priority)
  await page.getByRole('button', { name: 'Add task' }).click()
  await expect(taskCard(page, title)).toBeVisible()
}

test('loads cleanly with zero counts and no console or network errors', async ({
  page,
  request,
}) => {
  await reset(request)

  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  const failedRequests: string[] = []
  const apiStatuses: number[] = []

  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => pageErrors.push(String(error)))
  page.on('requestfailed', (req) =>
    failedRequests.push(
      `${req.method()} ${req.url()} ${req.failure()?.errorText ?? ''}`,
    ),
  )
  page.on('response', (response) => {
    if (response.url().includes('/api/')) apiStatuses.push(response.status())
  })

  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'SLA Tracking', level: 1 }),
  ).toBeVisible()
  await expect(page.getByText('No study tasks yet.')).toBeVisible()
  expect(await dashboardValues(page)).toEqual({
    total: 0,
    pending: 0,
    completed: 0,
    overdue: 0,
  })

  await page.waitForLoadState('networkidle')
  expect(consoleErrors).toEqual([])
  expect(pageErrors).toEqual([])
  expect(failedRequests).toEqual([])
  expect(apiStatuses.length).toBeGreaterThan(0)
  expect(apiStatuses.every((status) => status < 400)).toBeTruthy()
})

test('creates High, Medium and Low tasks with correct SLA dates and status', async ({
  page,
  request,
}) => {
  await reset(request)
  await page.goto('/')

  await createTask(page, 'High priority task', 'High', 'High notes')
  await createTask(page, 'Medium priority task', 'Medium')
  await createTask(page, 'Low priority task', 'Low')

  const high = taskCard(page, 'High priority task')
  await expect(high.getByText('High', { exact: true })).toBeVisible()
  await expect(high.getByText('Creation date', { exact: true })).toBeVisible()
  await expect(high.getByText('2026-12-11', { exact: true })).toBeVisible()
  await expect(high.getByText('2026-12-14', { exact: true })).toBeVisible()
  await expect(high.getByText('High notes', { exact: true })).toBeVisible()
  await expect(high.locator('.status-badge')).toHaveText(/Pending/)

  const medium = taskCard(page, 'Medium priority task')
  await expect(medium.getByText('Medium', { exact: true })).toBeVisible()
  await expect(medium.getByText('2026-12-16', { exact: true })).toBeVisible()
  await expect(medium.locator('.status-badge')).toHaveText(/Pending/)

  const low = taskCard(page, 'Low priority task')
  await expect(low.getByText('Low', { exact: true })).toBeVisible()
  await expect(low.getByText('2026-12-18', { exact: true })).toBeVisible()
  await expect(low.locator('.status-badge')).toHaveText(/Pending/)

  expect(await dashboardValues(page)).toEqual({
    total: 3,
    pending: 3,
    completed: 0,
    overdue: 0,
  })
})

test('rejects invalid input without persisting tasks', async ({
  page,
  request,
}) => {
  await reset(request)
  await page.goto('/')
  const form = page.locator('form.task-form')

  await page.getByRole('button', { name: 'Add task' }).click()
  await expect(page.getByText('Title is required.')).toBeVisible()
  await expect(form.getByLabel('Title', { exact: true })).toHaveAttribute(
    'aria-invalid',
    'true',
  )

  const overLimit = 'a'.repeat(121)
  await form.getByLabel('Title', { exact: true }).fill(overLimit)
  expect(await page.getByText('121/120 characters').count()).toBe(1)
  await page.getByRole('button', { name: 'Add task' }).click()
  await expect(
    page.getByText('Title must be 120 characters or fewer.'),
  ).toBeVisible()
  expect((await dashboardValues(page)).total).toBe(0)

  const emojiTitle = '🎓'.repeat(120)
  await form.getByLabel('Title', { exact: true }).fill(emojiTitle)
  expect(await page.getByText('120/120 characters').count()).toBe(1)
  await expect(
    page.getByText('Title must be 120 characters or fewer.'),
  ).toHaveCount(0)
  await page.getByRole('button', { name: 'Add task' }).click()
  await expect(page.locator('li.task h3').first()).toHaveText(emojiTitle)
  expect((await dashboardValues(page)).total).toBe(1)

  const longTitle = await request.post(`${API}/api/tasks`, {
    data: { title: 'b'.repeat(121), priority: 'High' },
  })
  expect(longTitle.status()).toBe(422)
  expect((await longTitle.json()).error.fields.title).toContain('120')

  const longDescription = await request.post(`${API}/api/tasks`, {
    data: {
      title: 'Description limit',
      description: 'd'.repeat(1001),
      priority: 'Medium',
    },
  })
  expect(longDescription.status()).toBe(422)
  expect((await longDescription.json()).error.fields.description).toContain(
    '1000',
  )

  const invalidPriority = await request.post(`${API}/api/tasks`, {
    data: { title: 'Priority limit', priority: 'Urgent' },
  })
  expect(invalidPriority.status()).toBe(422)
  expect((await invalidPriority.json()).error.fields.priority).toBeTruthy()

  const tasks = await request.get(`${API}/api/tasks`)
  expect((await tasks.json()).tasks).toHaveLength(1)
})

test('completes a task and updates dashboard counts', async ({
  page,
  request,
}) => {
  await reset(request)
  await page.goto('/')
  await createTask(page, 'Completion task', 'Medium')

  expect(await dashboardValues(page)).toEqual({
    total: 1,
    pending: 1,
    completed: 0,
    overdue: 0,
  })

  await page
    .getByRole('button', { name: 'Mark Completion task as completed' })
    .click()

  const card = taskCard(page, 'Completion task')
  await expect(card.locator('.status-badge')).toHaveText(/Completed/)
  await expect(
    page.getByRole('button', { name: 'Completion task is already completed' }),
  ).toBeDisabled()
  expect(await dashboardValues(page)).toEqual({
    total: 1,
    pending: 0,
    completed: 1,
    overdue: 0,
  })
})

test('uses the isolated clock for the exact Pending/Overdue boundary', async ({
  page,
  request,
}) => {
  await reset(request)
  await page.goto('/')
  await createTask(page, 'Clock boundary task', 'High')

  await setClock(request, '2026-12-14T18:29:59Z')
  await page.reload()
  await expect(
    taskCard(page, 'Clock boundary task').locator('.status-badge'),
  ).toHaveText(/Pending/)
  expect(await dashboardValues(page)).toEqual({
    total: 1,
    pending: 1,
    completed: 0,
    overdue: 0,
  })

  await setClock(request, '2026-12-14T18:30:00Z')
  await page.reload()
  await expect(
    taskCard(page, 'Clock boundary task').locator('.status-badge'),
  ).toHaveText(/Overdue/)
  expect(await dashboardValues(page)).toEqual({
    total: 1,
    pending: 0,
    completed: 0,
    overdue: 1,
  })

  await page
    .getByRole('button', { name: 'Mark Clock boundary task as completed' })
    .click()
  await expect(
    taskCard(page, 'Clock boundary task').locator('.status-badge'),
  ).toHaveText(/Completed/)
  expect(await dashboardValues(page)).toEqual({
    total: 1,
    pending: 0,
    completed: 1,
    overdue: 0,
  })
})

test('persists tasks across refresh, orders newest first, renders text safely', async ({
  page,
  request,
}) => {
  await reset(request)
  await page.goto('/')

  await createTask(page, 'Older persisted task', 'High')
  await createTask(
    page,
    '<b>Newest persisted task</b>',
    'Low',
    '<img src=x onerror=alert(1)>',
  )

  await page.reload()
  await expect(taskCard(page, 'Older persisted task')).toBeVisible()
  const newest = taskCard(page, '<b>Newest persisted task</b>')
  await expect(newest).toBeVisible()
  await expect(page.locator('li.task h3').first()).toHaveText(
    '<b>Newest persisted task</b>',
  )
  await expect(newest.locator('b')).toHaveCount(0)
  await expect(
    newest.getByText('<img src=x onerror=alert(1)>', { exact: true }),
  ).toBeVisible()
  await expect(newest.locator('img')).toHaveCount(0)
  expect((await dashboardValues(page)).total).toBe(2)
})

test('shows backend dates when the browser timezone differs', async ({
  browser,
  request,
}) => {
  await reset(request)
  const created = await request.post(`${API}/api/tasks`, {
    data: { title: 'Timezone task', priority: 'High' },
  })
  expect(created.status()).toBe(201)

  const context = await browser.newContext({
    baseURL: 'http://127.0.0.1:5173',
    timezoneId: 'America/Los_Angeles',
  })
  const page = await context.newPage()
  await page.goto('/')

  const card = taskCard(page, 'Timezone task')
  await expect(card.getByText('2026-12-11', { exact: true })).toBeVisible()
  await expect(card.getByText('2026-12-14', { exact: true })).toBeVisible()
  await expect(card.locator('.status-badge')).toHaveText(/Pending/)
  await expect(card.getByText(/ UTC$/)).toBeVisible()
  await context.close()
})

test('is keyboard operable, labelled, and does not rely on colour alone', async ({
  page,
  request,
}) => {
  await reset(request)
  await page.goto('/')
  const form = page.locator('form.task-form')

  await page.keyboard.press('Tab')
  await expect(page.locator('.skip-link')).toBeFocused()

  await form.getByLabel('Title', { exact: true }).focus()
  await page.keyboard.type('Keyboard task')
  await page.keyboard.press('Tab')
  await expect(
    form.getByLabel('Description (optional)', { exact: true }),
  ).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(form.getByLabel('Priority', { exact: true })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Add task' })).toBeFocused()
  await page.keyboard.press('Enter')

  const card = taskCard(page, 'Keyboard task')
  await expect(card).toBeVisible()
  await expect(card.locator('.status-badge')).toContainText('Pending')
  await expect(card.locator('.status-badge')).toHaveAttribute(
    'aria-label',
    'Status: Pending',
  )
})

test('fits a narrow mobile viewport without horizontal overflow', async ({
  page,
  request,
}) => {
  await reset(request)
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/')
  await createTask(page, 'Mobile layout task', 'Medium')

  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(1)
  await expect(page.locator('.dashboard')).toBeVisible()
  await expect(page.locator('.task-form')).toBeVisible()
  await expect(taskCard(page, 'Mobile layout task')).toBeVisible()
  await page.screenshot({
    path: 'test-results/mobile-viewport.png',
    fullPage: true,
  })
})

test('health endpoint and explicit CORS allowlist behave correctly', async ({
  request,
}) => {
  const health = await request.get(`${API}/health`)
  expect(health.status()).toBe(200)
  expect(await health.json()).toEqual({ status: 'ok' })

  const apiHealth = await request.get(`${API}/api/health`)
  expect(apiHealth.status()).toBe(200)

  const preflight = await request.fetch(`${API}/api/tasks`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type',
    },
  })
  expect(preflight.status()).toBe(200)
  expect(preflight.headers()['access-control-allow-origin']).toBe(
    'http://localhost:5173',
  )

  const blocked = await request.fetch(`${API}/api/tasks`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:5174',
      'Access-Control-Request-Method': 'GET',
    },
  })
  expect(blocked.status()).toBe(400)
  expect(blocked.headers()['access-control-allow-origin']).toBeUndefined()
})
