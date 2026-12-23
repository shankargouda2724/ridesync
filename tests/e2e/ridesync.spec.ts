import { expect, test } from '@playwright/test';

test.describe('RideSync Full Browser E2E Verification', () => {
  test('renders homepage, compares rides, logs in, books, tracks, and checks all pages with zero console errors', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const failedResponses: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('response', (res) => {
      if (res.url().includes('localhost') && res.status() >= 400) {
        failedResponses.push(`${res.status()} ${res.url()}`);
      }
    });

    // 1. Homepage
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /One Search\. Every Ride\./i })).toBeVisible();
    await expect(page.getByText('Supported Mobility Providers')).toBeVisible();

    // 2. Compare Rides
    await page.getByRole('button', { name: 'Compare Rides' }).click();
    await expect(page).toHaveURL(/\/compare/);
    await expect(page.getByText('Smart Ride Recommendation')).toBeVisible();
    await expect(page.getByText('Demo Estimate').first()).toBeVisible();

    // Toggle Table View and back to Card View
    await page.getByLabel('Table view').click();
    await expect(page.locator('table')).toBeVisible();
    await page.getByLabel('Card view').click();

    // 3. One-Click Demo Passenger Login -> Book -> Track
    await page.goto('/auth');
    await page.getByRole('button', { name: /Demo Passenger/i }).click();
    await expect(page).toHaveURL(/\/compare/);

    // Select Sedan so RIDESYNC50 (minFare 120) applies cleanly
    await page.getByLabel('Filter by vehicle category').selectOption('SEDAN');
    await page.getByRole('button', { name: /Book Ride/i }).first().click();
    await expect(page).toHaveURL(/\/book/);

    // Apply promo code
    await page.getByPlaceholder(/Promo code/i).fill('RIDESYNC50');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect(page.getByText(/Coupon \(RIDESYNC50\)/)).toBeVisible();

    await page.getByRole('button', { name: /Confirm Booking/i }).click();
    await expect(page).toHaveURL(/\/track\//);
    await expect(page.getByText('Ride Verification OTP')).toBeVisible();

    // 4. Secondary pages
    for (const route of ['/trips', '/offers', '/dashboard', '/support']) {
      await page.goto(route);
      await expect(page.locator('main')).toBeVisible();
    }

    // 5. Driver Dashboard via Demo Driver Login
    await page.goto('/auth');
    await page.getByRole('button', { name: /RideSync Demo Driver/i }).click();
    await expect(page).toHaveURL(/\/driver/);
    await expect(page.getByText(/Independent RideSync Demo Driver Module/i)).toBeVisible();

    // 6. Admin Dashboard via Admin Login
    await page.goto('/auth');
    await page.getByRole('button', { name: /Administrator/i }).click();
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByText('Admin Control Center')).toBeVisible();

    // 7. Custom 404 Page
    await page.goto('/non-existent-route-check');
    await expect(page.getByText(/404/)).toBeVisible();

    // Check mobile horizontal overflow if in mobile viewport
    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth + 4;
    });
    expect(overflow).toBe(false);

    expect(failedResponses).toEqual([]);
    // Allow third-party tile network errors if offline/rate-limited, ensure zero app JS errors
    const appErrors = consoleErrors.filter(
      (e) => !e.includes('openstreetmap') && !e.includes('tile') && !e.includes('ERR_NAME_NOT_RESOLVED')
    );
    expect(appErrors).toEqual([]);
  });

  test('displays mobile bottom navigation on narrow viewports', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByLabel('Mobile Bottom Navigation')).toBeVisible();
  });

  test('supports guest booking without prior login, phone OTP login, and Gmail login', async ({
    page,
  }) => {
    // 1. Guest Booking directly from homepage -> compare -> book -> track
    await page.goto('/');
    await page.getByRole('button', { name: 'Compare Rides' }).click();
    await expect(page).toHaveURL(/\/compare/);
    await page.getByRole('button', { name: /Book Ride/i }).first().click();
    await expect(page).toHaveURL(/\/book/);

    await page.getByPlaceholder('Your Full Name *').fill('Guest Commuter');
    await page.getByPlaceholder('Mobile Number (+91...) *').fill('9845055667');
    await page.getByRole('button', { name: /Confirm Booking/i }).click();
    await expect(page).toHaveURL(/\/track\//);
    await expect(page.getByText('Ride Verification OTP')).toBeVisible();

    // 2. Phone OTP Login
    await page.goto('/auth');
    await page.getByRole('button', { name: 'Phone OTP' }).click();
    await page.getByPlaceholder(/9845011122/i).fill('9845066778');
    await page.getByRole('button', { name: 'Send Phone OTP' }).click();
    await page.getByRole('button', { name: 'Auto-fill' }).click();
    await page.getByRole('button', { name: /Verify OTP/i }).click();
    await expect(page).toHaveURL(/\/compare/);

    // 3. Gmail / Google Sign-In
    await page.goto('/auth');
    await page.getByRole('button', { name: /Continue with Gmail/i }).click();
    await page.getByRole('button', { name: 'Continue with Gmail', exact: true }).click();
    await expect(page).toHaveURL(/\/compare/);
  });
});
