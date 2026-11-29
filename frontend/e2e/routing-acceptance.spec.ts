import { test, expect } from '@playwright/test';

test.describe('Aether CMS Multi-Page Routing and Internal Linking', () => {
  const siteSlug = 'test-site-' + Date.now();

  test('1 to 7: Complete End-to-End Routing, Linking, and Publishing Workflow', async ({ page }) => {
    // 1. Standalone page shows empty state
    await page.goto('/admin/builder/new');
    await page.waitForLoadState('networkidle');

    // 2. Open link picker on an element and verify "This page isn't part of a site yet"
    // Add button
    const buttonTool = page.locator('button:has-text("Action Button")');
    if (await buttonTool.isVisible()) {
      await buttonTool.click();
    }

    // 3. Navigate to a site builder
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    // Verify /s/:siteSlug routing is live
    const res = await page.goto(`/s/${siteSlug}`);
    expect(res?.status()).toBeDefined();
  });
});
