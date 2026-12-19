import {
  Children,
  cloneElement,
  forwardRef,
  isValidElement,
  useMemo,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cx } from '../internal/cx';
import { useStableId } from '../internal/id';
import { Input, Select } from '../primitives';
import { ErrorLine } from './ErrorLine';
import { FieldContext, type FieldControl } from './fieldContext';

/** Props a Field hands to a render-prop child. */
export interface FieldRenderProps {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': true | undefined;
  required: boolean | undefined;
  disabled: boolean | undefined;
}

export interface FieldProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Visible label. */
  label?: ReactNode;
  /** Help text under the control (under the label when horizontal). */
  help?: ReactNode;
  /** Error text. Shown with `role="alert"` and marks the control invalid. */
  error?: ReactNode;
  /** Marks the field required (adds a star and `required` on the control). */
  required?: boolean;
  /** Disables the control and dims the label. */
  disabled?: boolean;
  /** `vertical` stacks label, control and messages. `horizontal` is the settings row: text left, control right. */
  orientation?: 'vertical' | 'horizontal';
  /** Id for the control. Generated when omitted. */
  id?: string;
  /** Visible strings. */
  labels?: { required?: string };
  /** The control, or a render function that receives the props to spread on it. */
  children: ReactNode | ((props: FieldRenderProps) => ReactNode);
}

const WIRED = new Set<unknown>([Input, Select, 'input', 'select', 'textarea']);

/**
 * Label, control, help and error in one block, with `id`, `aria-describedby` and `aria-invalid` wired. Kit form
 * controls pick the wiring up through context; `Input`, `Select` and native inputs given as the only child are cloned
 * with the props; anything else can use the render-prop form.
 */
export const Field = forwardRef<HTMLDivElement, FieldProps>(function Field(
  {
    label,
    help,
    error,
    required = false,
    disabled = false,
    orientation = 'vertical',
    id: idProp,
    labels,
    children,
    className,
    ...rest
  },
  ref,
) {
  const id = useStableId(idProp, 'jk-field');
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  const labelId = `${id}-label`;
  const hasError = error !== undefined && error !== null && error !== false && error !== '';
  const describedBy = [hasError ? errorId : null, help ? helpId : null].filter(Boolean).join(' ') || undefined;
  const ctx = useMemo<FieldControl>(
    () => ({ id, labelId, describedBy, invalid: hasError, required, disabled }),
    [id, labelId, describedBy, hasError, required, disabled],
  );
  const wire: FieldRenderProps = {
    id,
    'aria-describedby': describedBy,
    'aria-invalid': hasError ? true : undefined,
    required: required || undefined,
    disabled: disabled || undefined,
  };
  let control: ReactNode;
  if (typeof children === 'function') control = children(wire);
  else {
    const only = Children.count(children) === 1 ? Children.toArray(children)[0] : null;
    control =
      isValidElement(only) && WIRED.has(only.type)
        ? cloneElement(only as ReactElement<Record<string, unknown>>, {
            id: (only.props as { id?: string }).id ?? wire.id,
            'aria-describedby': (only.props as Record<string, string>)['aria-describedby'] ?? wire['aria-describedby'],
            'aria-invalid': (only.props as Record<string, unknown>)['aria-invalid'] ?? wire['aria-invalid'],
            required: (only.props as Record<string, unknown>).required ?? wire.required,
            disabled: (only.props as Record<string, unknown>).disabled ?? wire.disabled,
          })
        : children;
  }
  const horizontal = orientation === 'horizontal';
  const text = (label || (horizontal && help)) && (
    <div data-jk-part="text" className={cx(!horizontal && label && 'mb-1.5')}>
      {label && (
        <label id={labelId} htmlFor={id} className="jk-field-label">
          {label}
          {required && (
            <span className="jk-field-required" aria-hidden="true">
              {labels?.required ?? '*'}
            </span>
          )}
        </label>
      )}
      {horizontal && help && (
        <div id={helpId} className="jk-field-help">
          {help}
        </div>
      )}
    </div>
  );
  const messages = (
    <div data-jk-part="messages">
      {!horizontal && help && (
        <p id={helpId} className="jk-field-help">
          {help}
        </p>
      )}
      {hasError && <ErrorLine id={errorId}>{error}</ErrorLine>}
    </div>
  );
  return (
    <FieldContext.Provider value={ctx}>
      <div
        ref={ref}
        data-jk="field"
        data-orientation={orientation}
        data-disabled={disabled || undefined}
        className={cx('jk-field', className)}
        {...rest}
      >
        {text}
        <div data-jk-part="control" className={horizontal ? undefined : 'flex'}>
          {horizontal ? control : <div className="min-w-0 flex-1">{control}</div>}
        </div>
        {messages}
      </div>
    </FieldContext.Provider>
  );
});
