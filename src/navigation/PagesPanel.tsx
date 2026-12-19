import { useState, type ReactNode } from 'react';
import { Eye, Globe, User, Users } from 'lucide-react';
import { IconChevronDown, IconDots, IconPlus } from '../icons';
import { cx } from '../internal/cx';
import { Menu, Popover } from '../overlays';
import { IconButton, InlineEdit, Spinner } from '../primitives';

/** What kind of page it is. */
export type PlanPageKind = 'mine' | 'global' | 'shared';

/** A Planning page. */
export interface PlanPage {
  /** Stable id. */
  id: string;
  /** Name. */
  title: string;
  /** `mine` is yours alone, `global` is the company page, `shared` is edited live with people you picked. */
  kind: PlanPageKind;
  /** Whether you may edit it. Default `edit`. */
  can?: 'edit' | 'view';
  /** Ids of the people on a shared page. */
  people?: string[];
  /** You made it: you can change who is on it and delete it. */
  owned?: boolean;
}

/** A person you can put on a shared page. */
export interface PlanPerson {
  /** Stable id. */
  id: string;
  /** Display name. */
  name?: string;
  /** Email address. */
  email: string;
}

/** Why the company pages could not be listed. */
export type PagesPanelStatus = 'ready' | 'loading' | 'signed-out' | 'no-company';

/** Visible strings of the pages panel. */
export interface PagesPanelLabels {
  trigger: (title: string) => string;
  heading: string;
  mine: string;
  onlyYou: string;
  company: string;
  everyone: string;
  viewOnly: string;
  shared: string;
  newShared: string;
  sharedHint: string;
  options: (title: string) => string;
  rename: string;
  people: string;
  remove: string;
  removeSure: string;
  addToMine: string;
  pageName: string;
  whoIsOn: (title: string) => string;
  newSharedTitle: string;
  namePlaceholder: string;
  noPeople: string;
  loading: string;
  loadingPeople: string;
  cancel: string;
  save: string;
  make: string;
  signedOut: string;
  signIn: string;
  noCompany: string;
  setUp: string;
  liveGlobalEdit: string;
  liveGlobalView: string;
  liveShared: string;
}

const DEFAULT_LABELS: PagesPanelLabels = {
  trigger: (t) => `Planning page: ${t}. Pages`,
  heading: 'Planning pages',
  mine: 'My page',
  onlyYou: 'Only you',
  company: 'Company',
  everyone: 'Everyone',
  viewOnly: 'View only',
  shared: 'Shared',
  newShared: 'New shared page',
  sharedHint: 'Plan with the people you pick. Everyone on it edits live.',
  options: (t) => `${t} options`,
  rename: 'Rename',
  people: 'People…',
  remove: 'Delete page',
  removeSure: 'Delete for everyone',
  addToMine: 'Put a picture of it on My page',
  pageName: 'Page name',
  whoIsOn: (t) => `Who is on “${t}”`,
  newSharedTitle: 'New shared page',
  namePlaceholder: 'Page name',
  noPeople: 'Nobody else is in your company space yet. Invite people in Settings, Organization.',
  loading: 'Loading',
  loadingPeople: 'Loading people',
  cancel: 'Cancel',
  save: 'Save',
  make: 'Make page',
  signedOut: 'Sign in to share pages with your company.',
  signIn: 'Sign in',
  noCompany: 'Make a company space to get a Global page and share pages with people.',
  setUp: 'Set it up',
  liveGlobalEdit: 'Everyone in the company sees this page',
  liveGlobalView: 'Only admins edit this page',
  liveShared: 'Live with the people on this page',
};

export interface PagesPanelProps {
  /** Every page you can open, in any order. */
  pages: PlanPage[];
  /** Id of the open page. */
  currentId: string;
  /** Called with the id of the page picked. */
  onSelect: (id: string) => void;
  /** Whether the company pages are loaded, or why not. Default `ready`. */
  status?: PagesPanelStatus;
  /** People you can add to a shared page. Without `onCreateShared` and `onShare` the people form is not offered. */
  people?: PlanPerson[];
  /** True while `people` is loading. */
  peopleLoading?: boolean;
  /** Called with a name and the picked people ids to make a shared page. Without it there is no plus. */
  onCreateShared?: (input: { title: string; people: string[] }) => void;
  /** Called with the new list of people of a page you own. */
  onShare?: (id: string, people: string[]) => void;
  /** Called with the new name after a rename (owned pages). */
  onRename?: (id: string, title: string) => void;
  /** Called to delete a page you own. The row asks twice. */
  onDelete?: (id: string) => void;
  /** Called by the plus on a company page: put its picture on My page. */
  onAddToMine?: (id: string) => void;
  /** Called by the sign in and set up links of the empty states. */
  onSetup?: (reason: 'signed-out' | 'no-company') => void;
  /** Called when the panel opens (refresh the list). */
  onOpen?: () => void;
  /** Visible strings. */
  labels?: Partial<PagesPanelLabels>;
  /** Classes for the trigger. */
  className?: string;
}

const ICON = { mine: User, global: Globe, shared: Users } as const;

/**
 * The Planning pages menu at the top left: My page, the company's Global page and the pages you share with people. Rename,
 * delete and choosing people happen inside the popover. Data and every action come through props; nothing is fetched here.
 */
export function PagesPanel({
  pages,
  currentId,
  onSelect,
  status = 'ready',
  people = [],
  peopleLoading,
  onCreateShared,
  onShare,
  onRename,
  onDelete,
  onAddToMine,
  onSetup,
  onOpen,
  labels,
  className,
}: PagesPanelProps) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const [form, setForm] = useState<{ page?: PlanPage } | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [sure, setSure] = useState<string | null>(null);
  const cur = pages.find((p) => p.id === currentId) ?? pages[0];
  const mine = pages.filter((p) => p.kind === 'mine');
  const global = pages.filter((p) => p.kind === 'global');
  const shared = pages.filter((p) => p.kind === 'shared');
  const title = (p: PlanPage) => (p.kind === 'mine' ? L.mine : p.title);
  const CurIcon = cur ? ICON[cur.kind] : User;
  const live =
    cur && cur.kind !== 'mine'
      ? cur.kind === 'global'
        ? cur.can === 'view'
          ? L.liveGlobalView
          : L.liveGlobalEdit
        : L.liveShared
      : null;

  const row = (p: PlanPage, hint?: ReactNode, close?: () => void) => {
    const Icon = ICON[p.kind];
    const on = p.id === cur?.id;
    const manage = p.kind === 'shared' && p.owned && !!(onRename || onDelete || onShare || onCreateShared);
    return (
      <li
        key={p.id}
        className={cx(
          'group relative flex h-9 items-center rounded-[9px] pl-2.5 pr-1',
          on ? 'bg-acc-soft text-acc-ink' : 'hover:bg-panel2',
        )}
      >
        {renaming === p.id ? (
          <InlineEdit
            value={p.title}
            label={L.pageName}
            editing
            onEditingChange={(e) => !e && setRenaming(null)}
            onCommit={(v) => {
              setRenaming(null);
              onRename?.(p.id, v);
            }}
            onCancel={() => setRenaming(null)}
            className="min-w-0 flex-1"
          />
        ) : (
          <button
            type="button"
            aria-current={on ? 'page' : undefined}
            className="focus-ring flex h-full min-w-0 flex-1 items-center gap-2 rounded-md text-left text-[13.5px] font-medium"
            onClick={() => {
              onSelect(p.id);
              close?.();
            }}
          >
            <Icon size={15} className="shrink-0 opacity-70" aria-hidden="true" />
            <span className="truncate">{title(p)}</span>
            {hint != null && <span className="ml-auto shrink-0 pr-1 text-[11.5px] font-normal text-mute">{hint}</span>}
          </button>
        )}
        {p.kind === 'global' && onAddToMine && (
          <IconButton label={L.addToMine} size={28} shape="squircle" onClick={() => onAddToMine(p.id)}>
            <IconPlus size={14} />
          </IconButton>
        )}
        {manage && renaming !== p.id && (
          <Menu
            placement="right-start"
            aria-label={L.options(p.title)}
            onOpenChange={(o) => !o && setSure(null)}
            items={[
              onRename && { label: L.rename, onSelect: () => setRenaming(p.id) },
              (onShare || onCreateShared) && { label: L.people, onSelect: () => setForm({ page: p }) },
              onDelete && {
                label: sure === p.id ? L.removeSure : L.remove,
                danger: true,
                keepOpen: sure !== p.id,
                onSelect: () => (sure === p.id ? onDelete(p.id) : setSure(p.id)),
              },
            ]}
            trigger={({ open: menuOpen, ...tp }) => (
              <button
                {...tp}
                type="button"
                aria-label={L.options(p.title)}
                className={cx(
                  'tap focus-ring grid h-7 w-7 place-items-center rounded-[7px] hover:bg-panel',
                  menuOpen ? '' : 'opacity-0 focus-visible:opacity-100 group-hover:opacity-100 coarse:opacity-100',
                )}
              >
                <IconDots size={15} />
              </button>
            )}
          />
        )}
      </li>
    );
  };

  if (!cur) return null;
  return (
    <div data-jk="pages-panel" className="relative inline-block">
      <Popover
        placement="bottom-start"
        sheetOnPhone
        title={L.heading}
        aria-label={L.heading}
        variant="plain"
        className="w-[260px] rounded-[14px] p-2"
        onOpenChange={(o) => {
          if (o) onOpen?.();
          else {
            setForm(null);
            setSure(null);
            setRenaming(null);
          }
        }}
        trigger={(p, { open }) => (
          <button
            {...p}
            type="button"
            aria-label={L.trigger(title(cur))}
            aria-haspopup="dialog"
            title={L.heading}
            className={cx(
              'jk-panel tap focus-ring flex h-10 items-center gap-2 rounded-[12px] px-2.5 text-[13.5px] font-semibold',
              open ? 'text-acc-ink' : 'text-ink',
              className,
            )}
          >
            <CurIcon size={16} aria-hidden="true" />
            <span className="max-w-[180px] truncate">{title(cur)}</span>
            {cur.can === 'view' && (
              <span className="flex items-center gap-1 rounded-full bg-panel2 px-2 py-0.5 text-[11px] font-medium text-mute">
                <Eye size={12} aria-hidden="true" /> {L.viewOnly}
              </span>
            )}
            <IconChevronDown size={14} className={cx('text-mute transition', open && 'rotate-180')} />
          </button>
        )}
      >
        {({ close }) =>
          form ? (
            <PeopleForm
              page={form.page}
              people={people}
              loading={peopleLoading}
              labels={L}
              onCancel={() => setForm(null)}
              onSave={(t, ids) => {
                if (form.page) onShare?.(form.page.id, ids);
                else onCreateShared?.({ title: t, people: ids });
                setForm(null);
              }}
            />
          ) : (
            <div data-jk-part="pages">
              <ul className="m-0 list-none p-0">{mine.map((p) => row(p, L.onlyYou, close))}</ul>
              {global.length > 0 && (
                <>
                  <div className="px-2.5 pb-1 pt-3 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-mute">
                    {L.company}
                  </div>
                  <ul className="m-0 list-none p-0">
                    {global.map((p) => row(p, p.can === 'view' ? L.viewOnly : L.everyone, close))}
                  </ul>
                </>
              )}
              {status === 'ready' && (
                <>
                  <div className="flex h-8 items-center justify-between pl-2.5 pr-1 pt-2">
                    <span className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-mute">
                      {L.shared}
                    </span>
                    {onCreateShared && (
                      <IconButton label={L.newShared} size={28} shape="squircle" onClick={() => setForm({})}>
                        <IconPlus size={16} />
                      </IconButton>
                    )}
                  </div>
                  <ul className="m-0 list-none p-0">{shared.map((p) => row(p, `${p.people?.length || 1}`, close))}</ul>
                  {shared.length === 0 && <div className="px-2.5 py-1.5 text-[12.5px] text-mute">{L.sharedHint}</div>}
                </>
              )}
              {status === 'loading' && (
                <div role="status" className="flex items-center gap-2 px-2.5 py-2 text-[12.5px] text-mute">
                  <Spinner className="h-3.5 w-3.5" /> {L.loading}
                </div>
              )}
              {(status === 'signed-out' || status === 'no-company') && (
                <div className="mt-2 rounded-[10px] bg-panel2 px-3 py-2.5 text-[12.5px] leading-[1.45]">
                  {status === 'signed-out' ? L.signedOut : L.noCompany}
                  {onSetup && (
                    <button
                      type="button"
                      onClick={() => {
                        close();
                        onSetup(status);
                      }}
                      className="focus-ring mt-1.5 block rounded-md font-medium text-acc-ink"
                    >
                      {status === 'signed-out' ? L.signIn : L.setUp}
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        }
      </Popover>
      {live && (
        <div
          role="status"
          className="pointer-events-none absolute left-0 top-[calc(100%+6px)] flex items-center gap-1.5 whitespace-nowrap px-1 text-[11.5px] text-mute"
        >
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-gain" />
          {live}
        </div>
      )}
    </div>
  );
}

function PeopleForm({
  page,
  people,
  loading,
  labels: L,
  onCancel,
  onSave,
}: {
  page?: PlanPage;
  people: PlanPerson[];
  loading?: boolean;
  labels: PagesPanelLabels;
  onCancel: () => void;
  onSave: (title: string, ids: string[]) => void;
}) {
  const [title, setTitle] = useState(page?.title ?? '');
  const [picked, setPicked] = useState<Set<string>>(() => new Set(page?.people ?? []));
  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  return (
    <form
      data-jk-part="people-form"
      className="p-1"
      onKeyDown={(e) => e.stopPropagation()}
      onSubmit={(e) => {
        e.preventDefault();
        onSave(title.trim() || L.newSharedTitle, [...picked]);
      }}
    >
      <div className="px-2 pb-2 pt-1 text-[13px] font-semibold">{page ? L.whoIsOn(page.title) : L.newSharedTitle}</div>
      {!page && (
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={L.namePlaceholder}
          aria-label={L.pageName}
          className="ui-input mb-2 h-8 w-full rounded-[8px] border border-line bg-panel px-2.5 text-[13.5px] text-ink outline-none focus:border-acc"
        />
      )}
      <div className="max-h-[220px] overflow-y-auto">
        {loading && (
          <div role="status" className="flex items-center gap-2 px-2 py-2 text-[12.5px] text-mute">
            <Spinner className="h-3.5 w-3.5" /> {L.loadingPeople}
          </div>
        )}
        {!loading &&
          people.map((p) => (
            <label
              key={p.id}
              className="flex h-9 cursor-pointer items-center gap-2.5 rounded-[8px] px-2 hover:bg-panel2"
            >
              <input type="checkbox" checked={picked.has(p.id)} onChange={() => toggle(p.id)} className="accent-acc" />
              <span className="min-w-0 flex-1 truncate text-[13.5px]">{p.name || p.email}</span>
              {p.name && <span className="truncate text-[11.5px] text-mute">{p.email}</span>}
            </label>
          ))}
        {!loading && people.length === 0 && (
          <div className="px-2 py-2 text-[12.5px] leading-[1.45] text-mute">{L.noPeople}</div>
        )}
      </div>
      <div className="mt-2 flex items-center justify-end gap-2 px-1">
        <button
          type="button"
          onClick={onCancel}
          className="focus-ring h-8 rounded-[8px] px-3 text-[13px] hover:bg-panel2"
        >
          {L.cancel}
        </button>
        <button type="submit" className="focus-ring h-8 rounded-[8px] bg-acc px-3 text-[13px] font-medium text-white">
          {page ? L.save : L.make}
        </button>
      </div>
    </form>
  );
}
