import { expect, test } from '@playwright/test';

test.describe('VI website under /VI/ GitHub Pages subpath', () => {
  test('loads cleanly with no console errors and correct heading', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('');
    await expect(page).toHaveTitle(/VI — Video Intelligence/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Your AI companion for every video.',
    );

    // Ensure favicon/assets load under /VI/ subpath without 404
    const failedAssets: string[] = [];
    page.on('response', (res) => {
      if (res.status() >= 400) failedAssets.push(`${res.status()} ${res.url()}`);
    });
    await page.reload();
    expect(failedAssets).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('validates video URLs and reports clear errors', async ({ page }) => {
    await page.goto('');
    const input = page.getByLabel('Video webpage URL');
    const submit = page.getByRole('button', { name: 'Start Watching' });

    await submit.click();
    await expect(page.getByRole('alert')).toContainText('Paste a video webpage URL');

    await input.fill('javascript:alert(1)');
    await expect(page.getByRole('alert')).toContainText('Only http:// and https://');

    await page.getByRole('button', { name: 'Try sample URL' }).click();
    await expect(page.locator('#launcher-feedback')).toContainText('Ready to open on YouTube');
    await expect(input).toHaveValue('https://www.youtube.com/watch?v=aqz-KE-bpKQ');
  });

  test('does not falsely claim extension is installed', async ({ page }) => {
    await page.goto('');
    await expect(page.getByText('Extension dev build (not paired)')).toBeVisible();
  });

  test('switches interactive product preview tabs', async ({ page }) => {
    await page.goto('');
    await page.getByRole('tab', { name: 'Transcript' }).click();
    await expect(page.getByRole('tabpanel')).toContainText('04:02');

    await page.getByRole('tab', { name: 'Ask VI' }).click();
    await expect(page.getByRole('tabpanel')).toContainText('Planned capability');

    await page.getByRole('tab', { name: 'Notes' }).click();
    await expect(page.getByRole('tabpanel')).toContainText('Foundation ready');
  });

  test('shows honest capability status labels', async ({ page }) => {
    await page.goto('');
    await expect(page.getByText('Credentials Required')).toBeVisible();
    await expect(page.getByText('Foundation Ready').first()).toBeVisible();
    await expect(page.getByText('Planned').first()).toBeVisible();
    await expect(page.getByText(/Korean.*English/).first()).toBeVisible();
    await expect(page.getByText(/Japanese.*English/).first()).toBeVisible();
  });

  test('avoids horizontal overflow on viewport', async ({ page }) => {
    await page.goto('');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);
  });
});
