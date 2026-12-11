import { expect, test } from '@playwright/test';

test.describe('KursaMap E2E (PRD 11.2 S1-S4)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('S1: load demo scenario A->B shows accessible route, score, and disclaimer', async ({ page }) => {
    await page.getByRole('button', { name: 'Panel Demo' }).click();
    await page.getByRole('button', { name: /Muat skenario demo/i }).click();

    await expect(page.getByText(/Skor aksesibilitas:/i).first()).toBeVisible();
    await expect(page.getByText(/tidak menjamin kondisi jalur di lapangan/i).first()).toBeVisible();
  });

  test('S2: blocked report on seg-demo-1 verified by 2 users triggers adaptive reroute banner', async ({
    page,
  }) => {
    // Load A->B first
    await page.getByRole('button', { name: 'Panel Demo' }).click();
    await page.getByRole('button', { name: /Muat skenario demo/i }).click();
    await expect(page.getByText(/Skor aksesibilitas:/i).first()).toBeVisible();

    // Go to /lapor and submit blocked report on seg-demo-1 as "Anda"
    await page.getByRole('link', { name: 'Lapor', exact: true }).click();
    await page.locator('#report-segment').selectOption('seg-demo-1');
    await page.locator('#report-obstacle').selectOption('blocked');
    await page.getByRole('button', { name: 'Kirim laporan' }).click();
    await expect(page.getByText(/Laporan terkirim dan menunggu verifikasi/i)).toBeVisible();

    // Return to / and confirm with two simulated users via DemoPanel
    await page.getByRole('link', { name: 'Peta', exact: true }).click();
    await page.getByRole('button', { name: 'Panel Demo' }).click();
    await page.locator('#demo-voter').selectOption('u2');
    await page.getByRole('button', { name: 'Kirim suara' }).click();
    await page.locator('#demo-voter').selectOption('u3');
    await page.getByRole('button', { name: 'Kirim suara' }).click();
    await page.getByRole('button', { name: 'Tutup Panel Demo' }).click();

    await expect(page.getByText(/Kondisi jalur berubah\. Rute diperbarui\./i)).toBeVisible();
  });

  test('S3: switch to Moderator and approve a seed pending report', async ({ page }) => {
    await page.locator('#role-select').selectOption('moderator');
    await page.getByRole('link', { name: 'Moderasi' }).click();
    await expect(page.getByRole('heading', { name: 'Antrean moderasi' })).toBeVisible();

    const approveBtn = page.getByRole('button', { name: 'Setujui' }).first();
    await expect(approveBtn).toBeVisible();
    await approveBtn.click();
    await expect(page.getByText(/Laporan disetujui/i)).toBeVisible();
  });

  test('S4: switch to Manager and download CSV with segment rows', async ({ page }) => {
    await page.locator('#role-select').selectOption('manager');
    await page.getByRole('link', { name: 'Pengelola' }).click();
    await expect(page.getByRole('heading', { name: 'Dasbor pengelola' })).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Unduh CSV' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('kursamap-segmen.csv');
    const stream = await download.createReadStream();
    let content = '';
    if (stream) {
      for await (const chunk of stream) content += chunk.toString('utf8');
    }
    expect(content).toContain('id,kemiringan_pct,lebar_cm');
    expect(content).toContain('seg-demo-1');
  });
});
