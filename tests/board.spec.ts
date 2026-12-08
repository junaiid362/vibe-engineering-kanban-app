import { expect, test, type Locator, type Page } from '@playwright/test';

const allCards = (page: Page) => page.getByTestId('task-card');
const column = (page: Page, id: string) => page.getByTestId(`column-${id}`);
const cardsIn = (page: Page, id: string) => column(page, id).getByTestId('task-card');
const taskWith = (page: Page, title: string) => allCards(page).filter({ has: page.getByRole('heading', { name: title, exact: true }) });

async function fillTask(page: Page, title: string, details = 'Coordinate the final handoff.') {
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Task title', exact: true }).fill(title);
  await dialog.getByRole('textbox', { name: 'Details', exact: true }).fill(details);
  const select = dialog.getByRole('combobox', { name: 'Responsible person', exact: true });
  const firstPerson = await select.locator('option:not([disabled])').first().getAttribute('value');
  await select.selectOption(firstPerson!);
  return (await select.locator(`option[value="${firstPerson}"]`).innerText()).trim();
}

async function createTempTask(page: Page, title: string, columnId = 'backlog') {
  const addBtn = column(page, columnId).getByRole('button', { name: /^Add card to / }).first();
  await addBtn.click();
  await fillTask(page, title);
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(taskWith(page, title)).toBeVisible();
}

async function deleteTaskIfPresent(page: Page, title: string) {
  const card = taskWith(page, title).first();
  if ((await card.count()) === 0) return;
  await card.hover();
  await card.getByRole('button', { name: `Delete ${title}`, exact: true }).click();
  await expect(taskWith(page, title)).toHaveCount(0);
}

async function dragTo(page: Page, card: Locator, destination: Locator, cancel = false) {
  const handle = card.getByRole('button', { name: /^Move / });
  await handle.scrollIntoViewIfNeeded();
  const source = await handle.boundingBox();
  const target = await destination.boundingBox();
  if (!source || !target) throw new Error('Drag source or destination has no visible bounds');
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(source.x + source.width / 2 + 12, source.y + source.height / 2, { steps: 5 });
  await page.mouse.move(target.x + target.width / 2, target.y + 150, { steps: 30 });
  if (cancel) await page.keyboard.press('Escape');
  await page.mouse.up();
}

async function touchDragTo(page: Page, card: Locator, destination: Locator) {
  const title = (await card.getByRole('heading', { level: 3 }).innerText()).trim();
  const source = await card.getByRole('button', { name: `Move ${title}`, exact: true }).boundingBox();
  const target = await destination.boundingBox();
  if (!source || !target) throw new Error('Touch drag requires visible board geometry');
  const x = source.x + source.width / 2;
  const y = source.y + source.height / 2;
  const endX = Math.max(25, Math.min(target.x + target.width / 2, page.viewportSize()!.width - 25));
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await page.waitForTimeout(300);
  for (let step = 1; step <= 18; step++) {
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + (endX - x) * step / 18, y }],
    });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Product launch', exact: true })).toBeVisible();
});

test('redirects unauthenticated visitors to login and opens forgot password', async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: /Welcome back/ })).toBeVisible();
  await page.getByRole('button', { name: 'Forgot password?', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Reset password/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send reset link', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back to sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Welcome back/ })).toBeVisible();
  await context.close();
});

test('opens with one populated board and exactly five columns', async ({ page }) => {
  await expect(page.getByRole('region', { name: / column$/ })).toHaveCount(5);
  expect(await allCards(page).count()).toBeGreaterThan(0);
  await expect(page.getByRole('searchbox')).toHaveCount(0);
});

test('adds a task, persists across reload, and deletes it', async ({ page }) => {
  const initialCount = await allCards(page).count();
  const title = `E2E Persisted ${Date.now()}`;
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const assigneeName = await fillTask(page, title);
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();

  await page.reload();
  const added = taskWith(page, title);
  await expect(added).toContainText('Coordinate the final handoff.');
  await expect(added).toContainText(assigneeName);
  await expect(allCards(page)).toHaveCount(initialCount + 1);

  await deleteTaskIfPresent(page, title);
  await page.reload();
  await expect(taskWith(page, title)).toHaveCount(0);
  await expect(allCards(page)).toHaveCount(initialCount);
});

test('adds directly to a chosen column with optional details', async ({ page }) => {
  const title = `E2E Done ${Date.now()}`;
  const initialDone = await cardsIn(page, 'done').count();
  await column(page, 'done').getByRole('button', { name: /^Add card to / }).first().click();
  await fillTask(page, title, '');
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(cardsIn(page, 'done')).toHaveCount(initialDone + 1);
  await expect(column(page, 'done').getByRole('heading', { name: title })).toBeVisible();
  await deleteTaskIfPresent(page, title);
});

test('does not create a task without a title', async ({ page }) => {
  const initialCount = await allCards(page).count();
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(allCards(page)).toHaveCount(initialCount);
  await expect(page.getByRole('textbox', { name: 'Task title', exact: true })).toBeFocused();
});

test('rejects a whitespace-only task title', async ({ page }) => {
  const initialCount = await allCards(page).count();
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await fillTask(page, '   ');
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(allCards(page)).toHaveCount(initialCount);
});

test('requires a responsible person before creating a task', async ({ page }) => {
  const initialCount = await allCards(page).count();
  const title = `E2E Owner ${Date.now()}`;
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await page.getByRole('textbox', { name: 'Task title', exact: true }).fill(title);
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Responsible person', exact: true })).toBeFocused();
  await expect(allCards(page)).toHaveCount(initialCount);
  await fillTask(page, title);
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(taskWith(page, title)).toBeVisible();
  await deleteTaskIfPresent(page, title);
});

test('cancels task creation and restores focus', async ({ page }) => {
  const initialCount = await allCards(page).count();
  const opener = page.getByRole('button', { name: 'Add task', exact: true });
  await opener.click();
  await fillTask(page, 'An unfinished draft');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(allCards(page)).toHaveCount(initialCount);
  await expect(opener).toBeFocused();
  await opener.click();
  await expect(page.getByRole('textbox', { name: 'Task title', exact: true })).toHaveValue('');
});

test('closes the task dialog with Escape without creating a card', async ({ page }) => {
  const initialCount = await allCards(page).count();
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await fillTask(page, 'Discard this draft');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(allCards(page)).toHaveCount(initialCount);
});

test('keeps keyboard focus inside the task dialog', async ({ page }) => {
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Task title', exact: true })).toBeFocused();
  for (let index = 0; index < 9; index++) {
    await page.keyboard.press('Tab');
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('dialog'))).toBe(true);
  }
  await page.getByRole('button', { name: 'Close dialog' }).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('button', { name: 'Create task', exact: true })).toBeFocused();
});

test('renders user content as text', async ({ page }) => {
  const title = `<script>window.injected=${Date.now()}</script>`;
  const details = '<img src=x onerror="alert(1)"> & launch notes';
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await fillTask(page, title, details);
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  const added = taskWith(page, title);
  await expect(added).toContainText(details);
  await expect(added.locator('script, img')).toHaveCount(0);
  await deleteTaskIfPresent(page, title);
});

test('edits a task and persists changes across reload', async ({ page }) => {
  const original = `E2E Edit ${Date.now()}`;
  const updated = `${original} Updated`;
  await createTempTask(page, original, 'in-progress');

  const card = taskWith(page, original);
  await card.hover();
  await card.getByRole('button', { name: `Edit ${original}`, exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Edit task' })).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Task title', exact: true })).toHaveValue(original);
  await fillTask(page, updated, 'Refined layout pass.');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(dialog).not.toBeVisible();

  await page.reload();
  const edited = column(page, 'in-progress').getByTestId('task-card').filter({ hasText: updated });
  await expect(edited).toContainText('Refined layout pass.');
  await expect(taskWith(page, original)).toHaveCount(0);
  await deleteTaskIfPresent(page, updated);
});

test('renames a column, persists across reload, and restores original name', async ({ page }) => {
  const originalTitle = (await column(page, 'backlog').locator('.column-title-button').innerText()).trim();
  await page.getByRole('button', { name: `Rename ${originalTitle} column`, exact: true }).click();
  const input = page.getByRole('textbox', { name: 'Column name', exact: true });
  await input.fill('  Ideas  ');
  await input.press('Enter');
  await expect(column(page, 'backlog')).toHaveAccessibleName('Ideas column');

  await page.reload();
  await expect(column(page, 'backlog')).toHaveAccessibleName('Ideas column');

  await page.getByRole('button', { name: 'Rename Ideas column', exact: true }).click();
  await page.getByRole('textbox', { name: 'Column name', exact: true }).fill(originalTitle);
  await page.getByRole('textbox', { name: 'Column name', exact: true }).press('Enter');
  await expect(column(page, 'backlog')).toHaveAccessibleName(`${originalTitle} column`);
});

test('cancels renaming and ignores blank column names', async ({ page }) => {
  const originalTitle = (await column(page, 'backlog').locator('.column-title-button').innerText()).trim();
  const rename = page.getByRole('button', { name: `Rename ${originalTitle} column`, exact: true });
  await rename.click();
  let input = page.getByRole('textbox', { name: 'Column name', exact: true });
  await input.fill('Abandoned name');
  await input.press('Escape');
  await expect(column(page, 'backlog')).toHaveAccessibleName(`${originalTitle} column`);
  await rename.click();
  input = page.getByRole('textbox', { name: 'Column name', exact: true });
  await input.fill('   ');
  await input.press('Enter');
  await expect(column(page, 'backlog')).toHaveAccessibleName(`${originalTitle} column`);
});

test('switches themes without losing board state', async ({ page }) => {
  const initialCount = await allCards(page).count();
  await page.getByRole('button', { name: 'Switch to dark mode', exact: true }).click();
  await expect(page.locator('.workspace')).toHaveAttribute('data-theme', 'dark');
  await expect(allCards(page)).toHaveCount(initialCount);
  await page.getByRole('button', { name: 'Switch to light mode', exact: true }).click();
  await expect(page.locator('.workspace')).toHaveAttribute('data-theme', 'light');
});

test('moves a card between columns by pointer and persists', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Pointer integration is covered at desktop width; mobile layout is tested separately.');
  const first = cardsIn(page, 'backlog').first();
  const title = (await first.getByRole('heading', { level: 3 }).innerText()).trim();
  await dragTo(page, first, column(page, 'planned'));
  await expect(column(page, 'planned').getByRole('heading', { name: title, exact: true })).toBeVisible();
  await page.reload();
  await expect(column(page, 'planned').getByRole('heading', { name: title, exact: true })).toBeVisible();
  await dragTo(page, taskWith(page, title), column(page, 'backlog'));
  await expect(column(page, 'backlog').getByRole('heading', { name: title, exact: true })).toBeVisible();
});

test('cancels a drag without moving or losing the task', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Pointer integration is covered at desktop width.');
  const first = cardsIn(page, 'backlog').first();
  const title = (await first.getByRole('heading', { level: 3 }).innerText()).trim();
  await dragTo(page, first, column(page, 'planned'), true);
  await expect(column(page, 'backlog').getByRole('heading', { name: title, exact: true })).toBeVisible();
});

test('moves a task with the keyboard', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Keyboard drag integration is covered at desktop width.');
  const card = cardsIn(page, 'backlog').first();
  const title = (await card.getByRole('heading', { level: 3 }).innerText()).trim();
  const handle = card.getByRole('button', { name: `Move ${title}`, exact: true });
  const source = await card.boundingBox();
  const target = await column(page, 'planned').boundingBox();
  if (!source || !target) throw new Error('Keyboard drag requires visible board geometry');
  await handle.focus();
  await page.keyboard.press('Space');
  const distance = target.x + target.width / 2 - (source.x + source.width / 2);
  for (let step = 0; step < Math.round(distance / 10); step++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  const moved = column(page, 'planned').getByRole('heading', { name: title, exact: true });
  await expect(moved).toBeVisible();
  await dragTo(page, taskWith(page, title), column(page, 'backlog'));
  await expect(column(page, 'backlog').getByRole('heading', { name: title, exact: true })).toBeVisible();
});

test('moves a task by touch on a horizontally scrolled mobile board', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Touch gesture is exercised on the mobile project.');
  const board = page.locator('.board-area');
  await board.evaluate((element) => { element.scrollLeft = 120; });
  const card = cardsIn(page, 'backlog').first();
  const title = (await card.getByRole('heading', { level: 3 }).innerText()).trim();
  await touchDragTo(page, card, column(page, 'planned'));
  await expect(column(page, 'planned').getByRole('heading', { name: title, exact: true })).toBeVisible();
});

test('keeps page content within the viewport and scrolls the board', async ({ page }, testInfo) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  const dialog = await page.getByRole('dialog').boundingBox();
  const viewport = page.viewportSize();
  expect(dialog).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(dialog!.x).toBeGreaterThanOrEqual(0);
  expect(dialog!.x + dialog!.width).toBeLessThanOrEqual(viewport!.width);
  if (testInfo.project.name === 'mobile') {
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    const board = page.locator('.board-area');
    expect(await board.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
    await board.evaluate((element) => { element.scrollLeft = element.scrollWidth; });
    await expect(column(page, 'done').locator('.column-title-button')).toBeInViewport();
  }
});

test('loads without application errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.reload();
  await expect(page.getByRole('region', { name: / column$/ })).toHaveCount(5);
  await page.getByRole('button', { name: 'Switch to dark mode', exact: true }).click();
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect(errors).toEqual([]);
});
