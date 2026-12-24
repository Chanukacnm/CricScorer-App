import { expect, test } from '@playwright/test';

test('home page loads with the CricScorer title', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/CricScorer/);
});
