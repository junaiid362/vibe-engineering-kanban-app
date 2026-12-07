import { mkdir } from 'node:fs/promises';
import { expect, test as setup } from '@playwright/test';

const authFile = 'playwright/.auth/user.json';

setup('authenticate test user', async ({ page }) => {
  await mkdir('playwright/.auth', { recursive: true });
  const email = process.env.E2E_EMAIL ?? `meridian.e2e.${Date.now()}@example.com`;
  const password = process.env.E2E_PASSWORD ?? 'MeridianTest123!';

  await page.goto('/login');
  if (process.env.E2E_EMAIL) {
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
    await page.getByRole('textbox', { name: 'Password', exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  } else {
    await page.getByRole('tab', { name: 'Create account', exact: true }).click();
    await page.getByRole('textbox', { name: 'Full name', exact: true }).fill('Alex Morgan');
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
    await page.getByRole('textbox', { name: 'Password', exact: true }).fill(password);
    await page.getByRole('button', { name: 'Create account', exact: true }).click();
  }

  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: 'Product launch', exact: true })).toBeVisible();
  await page.context().storageState({ path: authFile });
});
