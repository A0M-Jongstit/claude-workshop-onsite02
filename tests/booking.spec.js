const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'A1', exact: true })).toBeVisible();
});

test('completes the full booking wizard for an available spot', async ({ page }) => {
  await page.getByRole('button', { name: 'A1', exact: true }).click();
  await page.getByRole('button', { name: 'ถัดไป: กรอกข้อมูล' }).click();

  await page.getByPlaceholder('เช่น สมชาย ใจดี').fill('ทดสอบ ระบบ');
  await page.getByPlaceholder('เช่น 0812345678').fill('0812345678');
  await page.getByRole('button', { name: 'ถัดไป: ยืนยันการจอง' }).click();

  await expect(page.getByText('ทดสอบ ระบบ')).toBeVisible();
  await page.getByRole('button', { name: '✓ ยืนยันการจอง' }).click();

  await expect(page.getByText('จองที่จอดรถสำเร็จ!')).toBeVisible();
  await expect(page.locator('text=/PK-\\d{4}/')).toBeVisible();
});

test('blocks step 2 submission when name and phone are invalid', async ({ page }) => {
  await page.getByRole('button', { name: 'A2' }).click();
  await page.getByRole('button', { name: 'ถัดไป: กรอกข้อมูล' }).click();

  await page.getByPlaceholder('เช่น 0812345678').fill('123');
  await page.getByRole('button', { name: 'ถัดไป: ยืนยันการจอง' }).click();

  await expect(page.getByText('กรุณากรอกชื่อ-นามสกุล')).toBeVisible();
  await expect(page.getByText('เบอร์โทรต้องเป็นตัวเลข 10 หลัก เริ่มต้นด้วย 0')).toBeVisible();
});

test('a spot already booked for a slot cannot be selected for the same slot', async ({ page }) => {
  const morningSelect = page.locator('select');
  await morningSelect.selectOption('morning');

  const spotA3 = page.getByRole('button', { name: 'A3', exact: true });
  await expect(spotA3).toBeDisabled();
});

test('status view reflects a newly confirmed booking', async ({ page }) => {
  await page.getByRole('button', { name: 'A5' }).click();
  await page.getByRole('button', { name: 'ถัดไป: กรอกข้อมูล' }).click();
  await page.getByPlaceholder('เช่น สมชาย ใจดี').fill('ผู้จอง ทดสอบ');
  await page.getByPlaceholder('เช่น 0812345678').fill('0899999999');
  await page.getByRole('button', { name: 'ถัดไป: ยืนยันการจอง' }).click();
  await page.getByRole('button', { name: '✓ ยืนยันการจอง' }).click();

  await page.getByRole('button', { name: 'ดูสถานะที่จอดรถทั้งหมด' }).click();
  await expect(page.getByRole('heading', { name: 'สถานะที่จอดรถทั้งหมด' })).toBeVisible();
});
