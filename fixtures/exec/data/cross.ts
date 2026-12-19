// Data of the cross-area cards (JK-73), derived from the shared week: the same promises, deal value, burn and delivery
// date every persona's card reads, so the figures agree across boards.
import type { execCross } from 'jody-kit/exec';
import { DAY } from '../../clock';
import { burnOn, projectsOn, promisesOn } from '../selectors';
import { dayNow, type ExecDay } from '../week';
import { STORY, whoOf } from '../world';
import type { PersonaData } from './types';

type PromiseWithImpactData = execCross.PromiseWithImpactData;
type Row = PromiseWithImpactData['promises'][number];

/** `cross.promise-impact` on a morning: every promise that moves revenue, cash or a delivery, with what it moves. */
export function promiseImpact(day: ExecDay): PromiseWithImpactData {
  const all = promisesOn(day);
  const projects = projectsOn(day);
  const rows: Row[] = all.flatMap((p) => {
    const revenue = p.moves.find((m) => m.kind === 'revenue')?.amount;
    const cash = p.moves.find((m) => m.kind === 'cash')?.amount;
    const del = p.moves.find((m) => m.kind === 'delivery');
    if (!del && !revenue && !cash) return [];
    let delivery: Row['delivery'];
    if (del) {
      const project = del.ref ? projects.find((x) => x.id === del.ref) : undefined;
      // everyone whose promise rides on the same delivery is waiting on it
      const waiting = project
        ? all
            .filter((q) => q.to && q.moves.some((m) => m.kind === 'delivery' && m.ref === project.id))
            .map((q) => q.to!)
        : p.to
          ? [p.to]
          : [];
      delivery = { date: project?.end ?? p.due, waiting: [...new Set(waiting)] };
    }
    return [
      {
        id: p.id,
        text: p.text,
        owner: p.owner,
        due: p.due,
        status: p.status,
        to: p.to,
        ...(revenue ? { revenue } : {}),
        ...(cash ? { cash } : {}),
        ...(delivery ? { delivery } : {}),
      },
    ];
  });
  return {
    currency: STORY.currency,
    today: dayNow(day),
    monthTarget: STORY.monthPlan,
    burn: burnOn(day),
    promises: rows,
  };
}

// ---------------------------------------------------------------------------------------------- edge cases

const LONG =
  'A very long name that goes on well past the width of any card, to prove that text wraps or truncates with a tooltip and never spills out of its row';
const who = whoOf('exec-ceo');
const longWho = {
  ...who,
  id: 'edge-long',
  name: `${who.name} of the Department of Extraordinarily Long Titles and Names`,
};

/** The cross-area cards' data and edge cases, in the shape of a persona's data file. */
export const crossData: PersonaData = {
  data: { 'cross.promise-impact': promiseImpact },
  edges: {
    'cross.promise-impact': () => {
      const base = promiseImpact('thu');
      const statuses = ['late', 'at-risk', 'open', 'kept'] as const;
      return {
        'fifty rows, long names, negatives': {
          ...base,
          monthTarget: null,
          burn: -12_000,
          promises: Array.from({ length: 50 }, (_, i) => ({
            id: `p${i}`,
            text: `${i + 1}. ${LONG}`,
            owner: i % 3 ? who : longWho,
            due: i % 7 === 0 ? null : base.today + (i - 20) * DAY,
            status: statuses[i % 4]!,
            to: i % 2 ? LONG : undefined,
            ...(i % 3 === 0
              ? { revenue: i === 3 ? -5000 : i * 12_500 }
              : i % 3 === 1
                ? { cash: i * 4_000 }
                : { delivery: { date: base.today + i * DAY, waiting: i % 4 ? [LONG, 'Second customer'] : [] } }),
          })),
        },
        'all zero': {
          ...base,
          monthTarget: 0,
          burn: 0,
          promises: base.promises.map((p) => ({ ...p, revenue: p.revenue === undefined ? undefined : 0, cash: 0 })),
        },
        'one row, no date': {
          ...base,
          promises: [{ id: 'only', text: 'One promise', owner: who, due: null, status: 'open', cash: 100 }],
        },
      } satisfies Record<string, PromiseWithImpactData>;
    },
  },
};
