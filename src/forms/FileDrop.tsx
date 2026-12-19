import { useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Upload } from 'lucide-react';
import { cx } from '../internal/cx';
import { useControlProps } from './fieldContext';

/** True when `file` is allowed by an `accept` string such as `image/*,.pdf,text/csv`. An empty `accept` allows everything. */
export function matchesAccept(file: { name: string; type: string }, accept?: string): boolean {
  const rules = (accept ?? '')
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .filter(Boolean);
  if (!rules.length) return true;
  const name = file.name.toLowerCase();
  const type = (file.type || '').toLowerCase();
  return rules.some((r) =>
    r.startsWith('.') ? name.endsWith(r) : r.endsWith('/*') ? type.startsWith(r.slice(0, -1)) : type === r,
  );
}

export interface FileDropProps {
  /** Called with the chosen or dropped files (already filtered by `accept` and `multiple`). The files are not read. */
  onFiles: (files: File[]) => void;
  /** Called with dropped files that `accept` ruled out. */
  onReject?: (files: File[]) => void;
  /** File types, as for `<input accept>`: `image/*,.pdf`. Also applied to dropped files. */
  accept?: string;
  /** Allow more than one file. */
  multiple?: boolean;
  /** Disables the surface. */
  disabled?: boolean;
  /** Accessible name. Default: the text shown on the surface. */
  label?: string;
  /** Main line. */
  title?: ReactNode;
  /** Second, muted line (types, size limits). */
  hint?: ReactNode;
  /** Text while files are over the surface. */
  dropText?: ReactNode;
  /** Replaces the default icon and text. */
  children?: ReactNode;
  /** Marks the surface invalid. */
  'aria-invalid'?: boolean;
  /** Id of the surface. */
  id?: string;
  /** Classes for the surface. */
  className?: string;
}

const hasFiles = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes('Files');

/**
 * Drop surface for files (widgets/renderers/Files.jsx look: accent wash and a dashed outline while files are over). Click, Enter
 * or Space opens the native file picker. It only hands over `File` objects; reading them is up to the caller.
 */
export function FileDrop({
  onFiles,
  onReject,
  accept,
  multiple,
  disabled: disabledProp,
  label,
  title = 'Drop files here or browse',
  hint,
  dropText = 'Drop to add it',
  children,
  className,
  ...rest
}: FileDropProps) {
  const c = useControlProps({ id: rest.id, 'aria-invalid': rest['aria-invalid'], disabled: disabledProp });
  const input = useRef<HTMLInputElement | null>(null);
  const [over, setOver] = useState(false);
  const deliver = (list: FileList | File[] | null | undefined, filter: boolean) => {
    let files = Array.from(list ?? []);
    if (filter) {
      const ok = files.filter((f) => matchesAccept(f, accept));
      const bad = files.filter((f) => !ok.includes(f));
      if (bad.length) onReject?.(bad);
      files = ok;
    }
    if (!multiple) files = files.slice(0, 1);
    if (files.length) onFiles(files);
  };
  const open = () => !c.disabled && input.current?.click();
  return (
    <>
      <div
        id={c.id}
        role="button"
        tabIndex={c.disabled ? -1 : 0}
        aria-label={label}
        aria-disabled={c.disabled || undefined}
        aria-describedby={c['aria-describedby']}
        data-invalid={c['aria-invalid'] || undefined}
        data-jk="file-drop"
        data-over={over}
        data-disabled={c.disabled || undefined}
        className={cx('jk-filedrop', className)}
        onClick={open}
        onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            open();
          }
        }}
        onDragEnter={(e) => {
          if (c.disabled || !hasFiles(e)) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragOver={(e) => {
          if (c.disabled || !hasFiles(e)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          if (!over) setOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
        }}
        onDrop={(e) => {
          setOver(false);
          if (c.disabled || !e.dataTransfer?.files?.length) return;
          e.preventDefault();
          deliver(e.dataTransfer.files, true);
        }}
      >
        {children ?? (
          <>
            <Upload size={20} aria-hidden="true" />
            <span className="jk-filedrop-title">{over ? dropText : title}</span>
            {hint && <span className="jk-filedrop-hint">{hint}</span>}
          </>
        )}
      </div>
      <input
        ref={input}
        type="file"
        tabIndex={-1}
        aria-hidden="true"
        accept={accept}
        multiple={multiple}
        disabled={c.disabled}
        className="jk-filedrop-input"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          deliver(e.target.files, false);
          e.target.value = '';
        }}
      />
    </>
  );
}
