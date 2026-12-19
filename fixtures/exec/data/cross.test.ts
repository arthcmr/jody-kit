import { describe, expect, it } from 'vitest';
import { checkSpec, execCard } from 'jody-kit/exec';
import { burnOn, projectsOn } from '../selectors';
import { EXEC_DAYS, WEEK_EVENTS } from '../week';
import { STORY } from '../world';
import { execData, execEdges } from './index';
import { promiseImpact } from './cross';

const spec = execCard('cross.promise-impact')!;

describe('cross.promise-impact data', () => {
  it('is valid on every day and in every edge case', () => {
    for (const day of EXEC_DAYS) expect(checkSpec(spec, execData(spec.id, day)), day).toEqual([]);
    const edges = execEdges(spec.id);
    expect(Object.keys(edges).length).toBeGreaterThanOrEqual(3);
    for (const [name, d] of Object.entries(edges)) expect(checkSpec(spec, d), name).toEqual([]);
  });

  it('reads the shared figures: the deal value, the burn, the month target and the slipped delivery date', () => {
    for (const day of EXEC_DAYS) {
      const d = promiseImpact(day);
      expect(d.burn).toBe(burnOn(day));
      expect(d.monthTarget).toBe(STORY.monthPlan);
      expect(d.promises.find((p) => p.id === 'p-deal')?.revenue).toBe(STORY.dealValue);
      const project = projectsOn(day).find((p) => p.id === WEEK_EVENTS.deliverySlip.projectId)!;
      for (const p of d.promises.filter((x) => x.id.startsWith('p-sso'))) {
        expect(p.delivery!.date).toBe(project.end);
        expect(p.delivery!.waiting).toHaveLength(2);
      }
    }
  });

  it('follows the week: the deal is at risk on Tuesday and kept from Thursday', () => {
    expect(promiseImpact('tue').promises.find((p) => p.id === 'p-deal')!.status).toBe('at-risk');
    expect(promiseImpact('thu').promises.find((p) => p.id === 'p-deal')!.status).toBe('kept');
    expect(spec.attention(execData(spec.id, 'mon'))).toBe('calm');
    expect(spec.attention(execData(spec.id, 'tue'))).toBe('act');
  });
});
