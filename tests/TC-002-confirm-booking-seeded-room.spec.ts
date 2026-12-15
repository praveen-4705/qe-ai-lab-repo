import { test, expect } from '@playwright/test';
import fixture from './test-data/TC-002.json';

test('TC-002 — Confirm booking for seeded Bengaluru property room', async ({ page }) => {
  await page.goto(fixture.path);

  await page.getByTestId(`select-room-${fixture.data.roomId}`).click();
  await page.getByTestId('guest-name-input').fill(fixture.data.guestName);
  await page.getByTestId('guest-email-input').fill(fixture.data.guestEmail);
  await page.getByTestId('guest-phone-input').fill(fixture.data.guestPhone);
  await page.getByTestId('confirm-booking-submit').click();

  const confirmation = page.getByTestId('confirmation-panel');
  await expect(confirmation).toBeVisible();
  await expect(page.getByTestId('reservation-number')).toHaveText(
    new RegExp(fixture.expected.reservationNumberPattern),
  );
  await expect(page.getByTestId('confirmation-property-name')).toHaveText(fixture.expected.propertyName);
  await expect(page.getByTestId('confirmation-dates')).toHaveText(fixture.expected.stayDates);
});