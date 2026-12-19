import { useState } from 'react';
import { IconChevronDown, IconDots, IconPlus } from '../icons';
import { cx } from '../internal/cx';
import { Menu, Popover } from '../overlays';
import { IconButton, InlineEdit } from '../primitives';

/** One page of the board. */
export interface PageInfo {
  /** Stable id. */
  id: string;
  /** Name shown in the list and on the button. */
  name: string;
  /** The main page cannot be deleted. */
  protected?: boolean;
}

/** Visible strings of the page switcher. */
export interface PageSwitcherLabels {
  trigger: (name: string) => string;
  heading: string;
  add: string;
  pageName: string;
  options: (name: string) => string;
  rename: string;
  remove: string;
}

const DEFAULT_LABELS: PageSwitcherLabels = {
  trigger: (name) => `Page: ${name}. Pages`,
  heading: 'Pages',
  add: 'Add a page',
  pageName: 'Page name',
  options: (name) => `${name} options`,
  rename: 'Rename',
  remove: 'Delete page',
};

export interface PageSwitcherProps {
  /** The pages, in order. */
  pages: PageInfo[];
  /** Id of the open page. */
  currentId: string;
  /** Called with the id of the page picked. */
  onSelect: (id: string) => void;
  /** Called by the plus button. Without it there is no plus. */
  onAdd?: () => void;
  /** Called with the new name after a rename. Without it rows have no Rename. */
  onRename?: (id: string, name: string) => void;
  /** Called to delete a page (the app can show an undo toast). Without it rows have no Delete. */
  onDelete?: (id: string) => void;
  /** Visible strings. */
  labels?: Partial<PageSwitcherLabels>;
  /** Classes for the trigger button. */
  className?: string;
}

/** The pages menu at the top left: the open page's name, and a list to switch, add, rename and delete pages. */
export function PageSwitcher({
  pages,
  currentId,
  onSelect,
  onAdd,
  onRename,
  onDelete,
  labels,
  className,
}: PageSwitcherProps) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const [renaming, setRenaming] = useState<string | null>(null);
  const cur = pages.find((p) => p.id === currentId) ?? pages[0];
  if (!cur) return null;
  return (
    <Popover
      placement="bottom-start"
      sheetOnPhone
      title={L.heading}
      aria-label={L.heading}
      variant="plain"
      className="w-[240px] rounded-[14px] p-2"
      trigger={(p, { open }) => (
        <button
          {...p}
          type="button"
          data-jk="page-switcher"
          aria-label={L.trigger(cur.name)}
          aria-haspopup="dialog"
          title={L.heading}
          className={cx(
            'jk-panel tap focus-ring flex h-10 items-center gap-2 rounded-[12px] pl-2 pr-2.5 text-[13.5px] font-semibold',
            open ? 'text-acc-ink' : 'text-ink',
            className,
          )}
        >
          <span className="relative grid h-6 w-6 place-items-center" aria-hidden="true">
            <span className="absolute left-[5px] top-[1px] h-[16px] w-[16px] rounded-[4px] border-[1.5px] border-current opacity-60" />
            <span
              data-count={pages.length}
              className="absolute left-[1px] top-[5px] grid h-[16px] w-[16px] place-items-center rounded-[4px] border-[1.5px] border-current bg-panel text-[10px] font-bold leading-none after:content-[attr(data-count)]"
            />
          </span>
          <span className="max-w-[160px] truncate">{cur.name}</span>
          <IconChevronDown size={14} className={cx('text-mute transition', open && 'rotate-180')} />
        </button>
      )}
    >
      {({ close }) => (
        <div data-jk-part="pages">
          <div className="flex h-9 items-center justify-between pl-3 pr-1">
            <span className="text-[13px] font-semibold">{L.heading}</span>
            {onAdd && (
              <IconButton label={L.add} size={28} shape="squircle" onClick={() => onAdd()}>
                <IconPlus size={16} />
              </IconButton>
            )}
          </div>
          <ul className="m-0 list-none p-0">
            {pages.map((pg) => {
              const on = pg.id === cur.id;
              return (
                <li
                  key={pg.id}
                  className={cx(
                    'group relative flex h-9 items-center rounded-[9px] pl-3 pr-1',
                    on ? 'bg-acc-soft text-acc-ink' : 'hover:bg-panel2',
                  )}
                >
                  {renaming === pg.id ? (
                    <InlineEdit
                      value={pg.name}
                      label={L.pageName}
                      editing
                      onEditingChange={(e) => !e && setRenaming(null)}
                      onCommit={(v) => {
                        setRenaming(null);
                        onRename?.(pg.id, v);
                      }}
                      onCancel={() => setRenaming(null)}
                      className="min-w-0 flex-1"
                    />
                  ) : (
                    <button
                      type="button"
                      aria-current={on ? 'page' : undefined}
                      className="focus-ring h-full min-w-0 flex-1 truncate rounded-md text-left text-[13.5px] font-medium"
                      onClick={() => {
                        onSelect(pg.id);
                        close();
                      }}
                      onDoubleClick={() => onRename && setRenaming(pg.id)}
                    >
                      {pg.name}
                    </button>
                  )}
                  {(onRename || (onDelete && !pg.protected)) && renaming !== pg.id && (
                    <Menu
                      placement="right-start"
                      aria-label={L.options(pg.name)}
                      items={[
                        onRename && { label: L.rename, onSelect: () => setRenaming(pg.id) },
                        onDelete && !pg.protected && { label: L.remove, danger: true, onSelect: () => onDelete(pg.id) },
                      ]}
                      trigger={({ open: menuOpen, ...tp }) => (
                        <button
                          {...tp}
                          type="button"
                          aria-label={L.options(pg.name)}
                          className={cx(
                            'tap focus-ring grid h-7 w-7 place-items-center rounded-[7px] hover:bg-panel',
                            on || menuOpen
                              ? ''
                              : 'opacity-0 focus-visible:opacity-100 group-hover:opacity-100 coarse:opacity-100',
                          )}
                        >
                          <IconDots size={15} />
                        </button>
                      )}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Popover>
  );
}
