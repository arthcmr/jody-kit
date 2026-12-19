import { Skeleton } from '../../primitives/Skeleton';
import type { ExecViewKind } from './types';

const rows = (n: number, h: number, lead = false) =>
  Array.from({ length: n }, (_, i) => (
    <div key={i} className="flex items-center gap-2.5">
      {lead && <Skeleton shape="circle" width={28} height={28} />}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Skeleton width={`${[72, 58, 66, 50][i % 4]}%`} height={h} />
        <Skeleton width={`${[40, 48, 34, 44][i % 4]}%`} height={9} />
      </div>
      <Skeleton width={44} height={h} />
    </div>
  ));

function shape(kind: ExecViewKind) {
  switch (kind) {
    case 'stat':
      return (
        <>
          <Skeleton width="38%" height={11} />
          <div className="flex items-end justify-between gap-3">
            <Skeleton width="46%" height={34} />
            <Skeleton width={96} height={30} />
          </div>
          <Skeleton width="62%" height={11} />
        </>
      );
    case 'target':
    case 'stacked':
      return (
        <>
          <Skeleton width="34%" height={24} />
          <Skeleton shape="block" width="100%" height={12} style={{ borderRadius: 9999 }} />
          {kind === 'stacked' && <Skeleton shape="block" width="78%" height={12} style={{ borderRadius: 9999 }} />}
          <Skeleton width="70%" height={11} />
        </>
      );
    case 'ranked':
    case 'agenda':
      return <>{rows(4, 12)}</>;
    case 'promises':
    case 'people':
      return <>{rows(3, 12, true)}</>;
    case 'timeline':
      return (
        <>
          {[62, 44, 78, 36].map((w, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton width="28%" height={11} />
              <div className="flex-1">
                <Skeleton
                  shape="block"
                  width={`${w}%`}
                  height={14}
                  style={{ marginLeft: `${i * 7}%`, borderRadius: 4 }}
                />
              </div>
            </div>
          ))}
        </>
      );
    case 'funnel':
      return (
        <>
          {[100, 72, 44, 22].map((w) => (
            <Skeleton key={w} shape="block" width={`${w}%`} height={14} style={{ borderRadius: 3 }} />
          ))}
        </>
      );
    case 'heat':
      return (
        <div className="grid grid-cols-8 gap-[3px]">
          {Array.from({ length: 16 }, (_, i) => (
            <Skeleton key={i} shape="block" height={26} style={{ borderRadius: 5 }} />
          ))}
        </div>
      );
    case 'series':
      return <Skeleton shape="block" width="100%" height={148} style={{ borderRadius: 10 }} />;
    case 'table':
      return (
        <>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex gap-4">
              <Skeleton width="42%" height={11} />
              <Skeleton width="18%" height={11} />
              <Skeleton width="18%" height={11} />
            </div>
          ))}
        </>
      );
    case 'thumbs':
      return (
        <div className="grid grid-cols-3 gap-2.5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} shape="block" height={64} style={{ borderRadius: 10 }} />
          ))}
        </div>
      );
    case 'split':
      return (
        <div className="grid grid-cols-2 gap-5">
          {[0, 1].map((i) => (
            <div key={i} className="flex flex-col gap-2.5">
              <Skeleton width="60%" height={11} />
              <Skeleton width="80%" height={28} />
            </div>
          ))}
        </div>
      );
  }
}

/** A loading placeholder shaped like the display of a kind, so a card keeps its layout while it loads. Decorative. */
export function ExecSkeleton({ kind }: { /** The kind of view that will replace it. */ kind: ExecViewKind }) {
  return (
    <div data-jk="exec-skeleton" data-kind={kind} aria-hidden className="flex flex-col gap-3 pt-1">
      {shape(kind)}
    </div>
  );
}
