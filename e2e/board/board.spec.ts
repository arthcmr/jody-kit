import { expect, test, type Locator, type Page } from '@playwright/test';
import { openStory } from '../helpers';

const item = (page: Page, id: string) => page.locator(`[data-jk="board-item"][data-id="${id}"]`).first();
const mid = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const transformOf = (l: Locator) => l.evaluate((el) => (el as HTMLElement).style.transform);

test.describe('Board', () => {
  test('click selects, drag moves, Cmd+Z undoes', async ({ page, isMobile }) => {
    // a coarse pointer turns the board's touch mode on: a drag pans and a long press lifts (e2e/scenarios/touch.spec.ts)
    test.skip(isMobile && page.viewportSize()!.width < 600, 'phone boards drag by long press');
    await openStory(page, 'board-board--with-handles');
    const b = item(page, 'b');
    const before = await transformOf(b);
    const p = await mid(b);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x + 40, p.y + 120, { steps: 10 });
    await page.mouse.up();
    await expect(b).toHaveAttribute('data-selected', '');
    await expect.poll(() => transformOf(b)).not.toBe(before);
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(() => transformOf(b)).toBe(before);
  });

  test('wheel pans and Ctrl+wheel zooms', async ({ page }) => {
    await openStory(page, 'board-board--basic');
    const world = page.locator('[data-jk="board"] [data-jk-part="world"]').first();
    const t0 = await world.evaluate((el) => (el as HTMLElement).style.transform);
    const root = await mid(page.locator('[data-jk="board"]').first());
    await page.mouse.move(root.x, root.y);
    await page.mouse.wheel(0, 120);
    await expect.poll(() => world.evaluate((el) => (el as HTMLElement).style.transform)).not.toBe(t0);
    const z0 = await world.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--cam-z'));
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -200);
    await page.keyboard.up('Control');
    await expect.poll(() => world.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--cam-z'))).not.toBe(z0);
  });

  test('drop a card into a column', async ({ page }) => {
    await openStory(page, 'board-board--drop-into-containers');
    // the story plays its own drop on load; let it finish so it does not race with this drag
    await page.waitForFunction(() =>
      ['finished', 'completed', 'errored', 'aborted'].includes(
        (window as unknown as { __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } } }).__STORYBOOK_PREVIEW__
          ?.currentRender?.phase ?? '',
      ),
    );
    const card = item(page, 't1');
    const frame = (await item(page, 'kanban').boundingBox())!;
    // aim at the middle of the part of the frame that is on screen (the frame is wider than a phone)
    const vw = page.viewportSize()!.width;
    const aim = { x: (frame.x + Math.min(frame.x + frame.width, vw)) / 2, y: frame.y + frame.height / 2 };
    const p = await mid(card);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(aim.x, aim.y, { steps: 16 });
    await page.mouse.up();
    const r = (await card.boundingBox())!;
    expect(r.y).toBeLessThan(frame.y + frame.height);
  });

  test('two boards stay independent', async ({ page }) => {
    await openStory(page, 'board-board--two-boards');
    const boards = page.locator('[data-jk="board"]');
    await expect(boards).toHaveCount(2);
    const a = boards.nth(0).locator('[data-jk="board-item"][data-id="a"]');
    await a.click();
    await expect(a).toHaveAttribute('data-selected', '');
    await expect(boards.nth(1).locator('[data-jk="board-item"][data-id="a"]')).not.toHaveAttribute('data-selected', '');
  });
});
