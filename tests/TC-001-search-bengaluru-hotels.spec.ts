import { test, expect } from '@playwright/test';
import fixture from './test-data/TC-001.json';

test('TC-001 — Search for Bengaluru hotels returns seeded property', async ({ page }) => {
  await page.goto(fixture.path);

  await page.getByTestId('destination-input').fill(fixture.data.destination);
  await page.getByTestId('check-in-input').fill(fixture.data.checkIn);
  await page.getByTestId('check-out-input').fill(fixture.data.checkOut);
  await page.getByTestId('rooms-input').fill(fixture.data.rooms);
  await page.getByTestId('adults-input').fill(fixture.data.adults);
  await page.getByTestId('search-submit').click();

  const results = page.getByTestId('search-results');
  await expect(results).toBeVisible();

  const propertyCard = results.getByTestId('property-card').filter({
    hasText: fixture.expected.propertyName,
  });
  await expect(propertyCard.getByTestId('property-name')).toHaveText(fixture.expected.propertyName);
  await expect(propertyCard.getByTestId('nightly-rate')).toHaveText(fixture.expected.nightlyRate);
  await expect(propertyCard.getByTestId(fixture.expected.availableRoomLinkTestId)).toBeVisible();
});