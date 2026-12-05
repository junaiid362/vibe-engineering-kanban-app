import { expect, test, type Locator, type Page } from '@playwright/test';

const columns = [
  ['backlog', 'Backlog'],
  ['planned', 'Ready to start'],
  ['in-progress', 'In progress'],
  ['review', 'In review'],
  ['done', 'Done'],
] as const;

const allCards = (page: Page) => page.getByTestId('task-card');
const column = (page: Page, id: string) => page.getByTestId(`column-${id}`);
const cardsIn = (page: Page, id: string) => column(page, id).getByTestId('task-card');
const taskWith = (page: Page, title: string) => allCards(page).filter({ has: page.getByRole('heading', { name: title, exact: true }) });

async function fillTask(page: Page, title: string, details = 'Coordinate the final handoff.', assignee = 'sarah') {
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Task title', exact: true }).fill(title);
  await dialog.getByRole('textbox', { name: 'Details', exact: true }).fill(details);
  await dialog.getByRole('combobox', { name: 'Responsible person', exact: true }).selectOption(assignee);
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

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Product launch', exact: true })).toBeVisible();
});

test('opens with one populated board and exactly five columns', async ({ page }) => {
  await expect(page.getByRole('region', { name: / column$/ })).toHaveCount(5);
  await expect(allCards(page)).toHaveCount(12);
  for (const [id, title] of columns) {
    await expect(column(page, id)).toHaveAccessibleName(`${title} column`);
    expect(await cardsIn(page, id).count()).toBeGreaterThan(0);
  }
  await expect(page.getByRole('searchbox')).toHaveCount(0);
});

test('adds a task with its details and responsible person', async ({ page }) => {
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await fillTask(page, 'Prepare the launch briefing');
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  const added = taskWith(page, 'Prepare the launch briefing');
  await expect(added).toContainText('Coordinate the final handoff.');
  await expect(added).toContainText('Sarah Chen');
  await expect(cardsIn(page, 'backlog')).toHaveCount(4);
  await expect(allCards(page)).toHaveCount(13);
});

test('adds directly to a chosen column with optional details', async ({ page }) => {
  await page.getByRole('button', { name: 'Add card to Done', exact: true }).first().click();
  await fillTask(page, 'Launch signed off', '', 'maya');
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(cardsIn(page, 'done')).toHaveCount(3);
  await expect(column(page, 'done').getByRole('heading', { name: 'Launch signed off' })).toBeVisible();
  await expect(taskWith(page, 'Launch signed off')).toContainText('Maya Patel');
});

test('does not create a task without a title', async ({ page }) => {
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(allCards(page)).toHaveCount(12);
  await expect(page.getByRole('textbox', { name: 'Task title', exact: true })).toBeFocused();
});

test('rejects a whitespace-only task title', async ({ page }) => {
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await fillTask(page, '   ');
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(allCards(page)).toHaveCount(12);
});

test('requires a responsible person before creating a task', async ({ page }) => {
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await page.getByRole('textbox', { name: 'Task title', exact: true }).fill('Assign the launch owner');
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Responsible person', exact: true })).toBeFocused();
  await expect(allCards(page)).toHaveCount(12);
  await page.getByRole('combobox', { name: 'Responsible person', exact: true }).selectOption('alex');
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(taskWith(page, 'Assign the launch owner')).toContainText('Alex Morgan');
  await expect(allCards(page)).toHaveCount(13);
});

test('clears validation from a discarded draft when reopened', async ({ page }) => {
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await fillTask(page, '   ');
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Task title', exact: true })).toHaveValue('');
  await fillTask(page, 'A fresh valid draft');
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(taskWith(page, 'A fresh valid draft')).toBeVisible();
});

test('cancels task creation and restores focus', async ({ page }) => {
  const opener = page.getByRole('button', { name: 'Add task', exact: true });
  await opener.click();
  await fillTask(page, 'An unfinished draft');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(allCards(page)).toHaveCount(12);
  await expect(opener).toBeFocused();
  await opener.click();
  await expect(page.getByRole('textbox', { name: 'Task title', exact: true })).toHaveValue('');
});

test('closes the task dialog with Escape without creating a card', async ({ page }) => {
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await fillTask(page, 'Discard this draft');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(allCards(page)).toHaveCount(12);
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
  const title = '<script>window.injected = true</script>';
  const details = '<img src=x onerror="alert(1)"> & launch notes';
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await fillTask(page, title, details, 'james');
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  const added = taskWith(page, title);
  await expect(added).toContainText(details);
  await expect(added.locator('script, img')).toHaveCount(0);
});

test('deletes only the selected task', async ({ page }) => {
  const first = cardsIn(page, 'backlog').first();
  const title = (await first.getByRole('heading', { level: 3 }).innerText()).trim();
  await first.hover();
  await first.getByRole('button', { name: `Delete ${title}`, exact: true }).click();
  await expect(taskWith(page, title)).toHaveCount(0);
  await expect(allCards(page)).toHaveCount(11);
  await expect(cardsIn(page, 'backlog')).toHaveCount(2);
});

test('edits a task title, details, and responsible person in place', async ({ page }) => {
  const card = taskWith(page, 'Design the workspace');
  await card.hover();
  await card.getByRole('button', { name: 'Edit Design the workspace', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Edit task' })).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Task title', exact: true })).toHaveValue('Design the workspace');
  await expect(dialog.getByRole('combobox', { name: 'Responsible person', exact: true })).toHaveValue('sarah');
  await fillTask(page, 'Design the board view', 'Refined layout pass.', 'james');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  const edited = column(page, 'in-progress').getByTestId('task-card').filter({ hasText: 'Design the board view' });
  await expect(edited).toContainText('Refined layout pass.');
  await expect(edited).toContainText('James Wilson');
  await expect(taskWith(page, 'Design the workspace')).toHaveCount(0);
  await expect(allCards(page)).toHaveCount(12);
});

test('discards edits on cancel and rejects a blank title', async ({ page }) => {
  const card = taskWith(page, 'Plan the launch story');
  await card.hover();
  await card.getByRole('button', { name: 'Edit Plan the launch story', exact: true }).click();
  await page.getByRole('textbox', { name: 'Task title', exact: true }).fill('   ');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(taskWith(page, 'Plan the launch story')).toHaveCount(1);
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'New task' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Task title', exact: true })).toHaveValue('');
});

test('renames each of the five columns without changing cards', async ({ page }) => {
  for (const [id, title] of columns) {
    await page.getByRole('button', { name: `Rename ${title} column`, exact: true }).click();
    const input = page.getByRole('textbox', { name: 'Column name', exact: true });
    await input.fill(`  ${title} updated  `);
    await input.press('Enter');
    await expect(column(page, id)).toHaveAccessibleName(`${title} updated column`);
  }
  await expect(allCards(page)).toHaveCount(12);
  await expect(page.getByRole('region', { name: / column$/ })).toHaveCount(5);
});

test('cancels renaming and ignores blank column names', async ({ page }) => {
  const rename = page.getByRole('button', { name: 'Rename Backlog column', exact: true });
  await rename.click();
  let input = page.getByRole('textbox', { name: 'Column name', exact: true });
  await input.fill('Abandoned name');
  await input.press('Escape');
  await expect(column(page, 'backlog')).toHaveAccessibleName('Backlog column');
  await rename.click();
  input = page.getByRole('textbox', { name: 'Column name', exact: true });
  await input.fill('   ');
  await input.press('Enter');
  await expect(column(page, 'backlog')).toHaveAccessibleName('Backlog column');
});

test('saves a column rename on blur', async ({ page }) => {
  await page.getByRole('button', { name: 'Rename Backlog column', exact: true }).click();
  await page.getByRole('textbox', { name: 'Column name', exact: true }).fill('Ideas');
  await page.getByRole('heading', { name: 'Product launch', exact: true }).click();
  await expect(column(page, 'backlog')).toHaveAccessibleName('Ideas column');
});

test('switches themes without losing board changes', async ({ page }) => {
  await page.getByRole('button', { name: 'Rename Backlog column', exact: true }).click();
  await page.getByRole('textbox', { name: 'Column name', exact: true }).fill('Ideas');
  await page.getByRole('textbox', { name: 'Column name', exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Switch to dark mode', exact: true }).click();
  await expect(page.locator('.workspace')).toHaveAttribute('data-theme', 'dark');
  await expect(column(page, 'backlog')).toHaveAccessibleName('Ideas column');
  await expect(allCards(page)).toHaveCount(12);
  await page.getByRole('button', { name: 'Switch to light mode', exact: true }).click();
  await expect(page.locator('.workspace')).toHaveAttribute('data-theme', 'light');
});

test('resets tasks and column names on reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await fillTask(page, 'Temporary task');
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await page.getByRole('button', { name: 'Rename Backlog column', exact: true }).click();
  await page.getByRole('textbox', { name: 'Column name', exact: true }).fill('Temporary column');
  await page.getByRole('textbox', { name: 'Column name', exact: true }).press('Enter');
  await page.reload();
  await expect(allCards(page)).toHaveCount(12);
  await expect(taskWith(page, 'Temporary task')).toHaveCount(0);
  await expect(column(page, 'backlog')).toHaveAccessibleName('Backlog column');
});

test('moves a card between columns by pointer', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Pointer integration is covered at desktop width; mobile layout is tested separately.');
  const first = cardsIn(page, 'backlog').first();
  const title = (await first.getByRole('heading', { level: 3 }).innerText()).trim();
  await dragTo(page, first, column(page, 'planned'));
  await expect(column(page, 'planned').getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expect(cardsIn(page, 'backlog')).toHaveCount(2);
  await expect(cardsIn(page, 'planned')).toHaveCount(3);
  await expect(allCards(page)).toHaveCount(12);
});

test('cancels a drag without moving or losing the task', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Pointer integration is covered at desktop width.');
  const first = cardsIn(page, 'backlog').first();
  const title = (await first.getByRole('heading', { level: 3 }).innerText()).trim();
  await dragTo(page, first, column(page, 'planned'), true);
  await expect(column(page, 'backlog').getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expect(cardsIn(page, 'backlog')).toHaveCount(3);
  await expect(allCards(page)).toHaveCount(12);
});

test('accepts a dragged task in an empty column', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Pointer integration is covered at desktop width.');
  for (let remaining = await cardsIn(page, 'done').count(); remaining > 0; remaining--) {
    const card = cardsIn(page, 'done').first();
    await card.hover();
    await card.getByRole('button', { name: /^Delete / }).click();
  }
  await expect(cardsIn(page, 'done')).toHaveCount(0);
  const first = cardsIn(page, 'backlog').first();
  const title = (await first.getByRole('heading', { level: 3 }).innerText()).trim();
  await dragTo(page, first, column(page, 'done'));
  await expect(column(page, 'done').getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expect(cardsIn(page, 'done')).toHaveCount(1);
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
  await expect(column(page, 'planned').getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expect(allCards(page)).toHaveCount(12);
});

test('moves a task by touch on a horizontally scrolled mobile board', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Touch gesture is exercised on the mobile project.');
  const board = page.locator('.board-area');
  await board.evaluate((element) => { element.scrollLeft = 120; });
  const card = cardsIn(page, 'backlog').first();
  const title = (await card.getByRole('heading', { level: 3 }).innerText()).trim();
  const source = await card.getByRole('button', { name: `Move ${title}`, exact: true }).boundingBox();
  const target = await column(page, 'planned').boundingBox();
  if (!source || !target) throw new Error('Touch drag requires visible board geometry');
  const x = source.x + source.width / 2;
  const y = source.y + source.height / 2;
  const endX = Math.min(target.x + target.width / 2, page.viewportSize()!.width - 25);
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  // The library deliberately requires a 250ms hold before activating touch drag.
  await page.waitForTimeout(300);
  for (let step = 1; step <= 18; step++) {
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + (endX - x) * step / 18, y }],
    });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
  await expect(column(page, 'planned').getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expect(cardsIn(page, 'backlog')).toHaveCount(2);
  await expect(allCards(page)).toHaveCount(12);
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
    await expect(page.getByRole('button', { name: 'Rename Done column', exact: true })).toBeInViewport();
  }
});

test('loads without application errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.reload();
  await expect(allCards(page)).toHaveCount(12);
  await page.getByRole('button', { name: 'Switch to dark mode', exact: true }).click();
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect(errors).toEqual([]);
});

