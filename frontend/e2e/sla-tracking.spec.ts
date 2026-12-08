import { expect, test, type Page } from '@playwright/test'

test.describe.configure({ mode: 'serial' })

function taskCard(page: Page, title: string) {
  return page.locator('li.task').filter({ hasText: title })
}

async function dashboardValues(page: Page) {
  const total = Number(await page.locator('.stat-total dd').innerText())
  const pending = Number(await page.locator('.stat-pending dd').innerText())
  const completed = Number(await page.locator('.stat-completed dd').innerText())
  const overdue = Number(await page.locator('.stat-overdue dd').innerText())
  return { total, pending, completed, overdue }
}

async function createTask(page: Page, title: string, priority: string) {
  await page.getByLabel('Title').fill(title)
  await page.getByLabel('Priority').selectOption(priority)
  await page.getByRole('button', { name: 'Add task' }).click()
  await expect(taskCard(page, title)).toBeVisible()
}

test('shows the empty state and zeroed dashboard', async ({ page }) => {
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'SLA Tracking', level: 1 }),
  ).toBeVisible()
  await expect(page.getByText('No study tasks yet.')).toBeVisible()
  await expect(page.locator('.stat-total dd')).toHaveText('0')
  await expect(page.locator('.stat-pending dd')).toHaveText('0')
  await expect(page.locator('.stat-completed dd')).toHaveText('0')
  await expect(page.locator('.stat-overdue dd')).toHaveText('0')
})

test('creates a High task with a backend-calculated SLA due date', async ({
  page,
}) => {
  await page.goto('/')
  await createTask(page, 'Read chapter 3', 'High')

  const card = taskCard(page, 'Read chapter 3')
  await expect(card.getByText('High', { exact: true })).toBeVisible()
  await expect(card.getByText('2026-12-14', { exact: true })).toBeVisible()
  await expect(card.locator('.status-badge')).toHaveText(/Pending/)
  await expect(card.getByText(/UTC$/)).toBeVisible()
})

test('validates the title without persisting a task', async ({ page }) => {
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  const before = await dashboardValues(page)

  await page.getByRole('button', { name: 'Add task' }).click()
  await expect(page.getByText('Title is required.')).toBeVisible()
  await expect(page.getByLabel('Title')).toHaveAttribute('aria-invalid', 'true')

  const after = await dashboardValues(page)
  expect(after.total).toBe(before.total)
})

test('keeps the dashboard invariant Total = Pending + Completed + Overdue', async ({
  page,
}) => {
  await page.goto('/')
  await createTask(page, 'Medium mixed task', 'Medium')

  const counts = await dashboardValues(page)
  expect(counts.total).toBe(
    counts.pending + counts.completed + counts.overdue,
  )
  expect(counts.pending).toBeGreaterThan(0)
})

test('marks a task completed idempotently and updates counts', async ({
  page,
}) => {
  await page.goto('/')
  await createTask(page, 'Low completion task', 'Low')

  const before = await dashboardValues(page)
  await page
    .getByRole('button', { name: 'Mark Low completion task as completed' })
    .click()

  const card = taskCard(page, 'Low completion task')
  await expect(card.locator('.status-badge')).toHaveText(/Completed/)
  await expect(
    page.getByRole('button', { name: 'Low completion task is already completed' }),
  ).toBeDisabled()

  const after = await dashboardValues(page)
  expect(after.completed).toBe(before.completed + 1)
  expect(after.pending).toBe(before.pending - 1)
  expect(after.total).toBe(after.pending + after.completed + after.overdue)
})

test('lists newly created tasks newest-first', async ({ page }) => {
  await page.goto('/')
  await createTask(page, 'Newest task check', 'Medium')
  await expect(page.locator('li.task h3').first()).toHaveText('Newest task check')
})
