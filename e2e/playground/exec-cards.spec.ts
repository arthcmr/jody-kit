import { expect, test } from '@playwright/test';
import { PLAYGROUND } from '../../playwright.config';

// The "Exec cards" page (playground/pages/ExecCards.tsx): a persona board of the executive cards on FullBoard, the
// person, day and scenario switches along the bottom, and the choice in the URL hash.
test.describe('Playground: exec cards', () => {
  test('opens a persona board from a link, switches person and day, and keeps the choice in the hash', async ({
    page,
  }, info) => {
    test.skip(info.project.name !== 'desktop', 'one viewport is enough for the page wiring');
    await page.goto(`${PLAYGROUND}/#/exec/cfo/thu/normal`);
    const pageEl = page.locator('[data-pg="exec"]');
    await expect(pageEl).toHaveAttribute('data-pg-exec-view', 'cfo');
    // it opens on the first card's section: its eight variants (the board draws only what is in view)
    await expect(page.locator('[data-jk-exec="cfo.runway"]')).toHaveCount(8);
    await expect(page.locator('[data-jk-exec="cfo.runway"]').first()).toContainText('Runway');
    await page.getByLabel('Jump to section').selectOption({ label: 'Connected sources' });
    await expect(page.locator('[data-jk="exec-source"]').first()).toBeVisible();

    const bar = page.locator('[data-pg="exec-bar"]');
    await bar.getByRole('radio', { name: 'Mon' }).click();
    await expect(page).toHaveURL(/#\/exec\/cfo\/mon\/normal/);
    await expect(pageEl).toHaveAttribute('data-pg-exec-day', 'mon');
    await expect(page.locator('[data-jk-exec="cfo.runway"]')).toHaveCount(8);

    await bar.getByRole('radio', { name: 'CEO' }).click();
    await expect(page).toHaveURL(/#\/exec\/ceo\/mon\/normal/);
    await expect(pageEl).toHaveAttribute('data-pg-exec-view', 'ceo');
    // the chief executive's board always carries the cross-area card, once, whatever else is registered
    await page.getByLabel('Jump to section').selectOption({ label: 'Promise with impact' });
    await expect(page.locator('[data-jk-exec="cross.promise-impact"]')).toHaveCount(1);

    await bar.getByRole('radio', { name: 'Briefing' }).click();
    await expect(page).toHaveURL(/#\/exec\/briefing\/mon\/normal/);
    await expect(page.locator('[data-jk-exec="cross.promise-impact"]')).toHaveCount(1);

    await bar.getByRole('radio', { name: 'Error' }).click();
    await expect(page).toHaveURL(/#\/exec\/briefing\/mon\/error/);
    await expect(page.locator('[data-jk-exec] [data-jk-part="body"][data-state="error"]').first()).toBeVisible();
  });

  test('is in the playground navigation', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'one viewport is enough for the page wiring');
    await page.goto(`${PLAYGROUND}/#/gallery`);
    await page.getByRole('navigation', { name: 'Playground' }).getByRole('button', { name: 'Exec cards' }).click();
    await expect(page.locator('[data-pg="exec"]')).toBeVisible();
  });
});
