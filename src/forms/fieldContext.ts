import { createContext, useContext } from 'react';

/** What a Field tells the control inside it. */
export interface FieldControl {
  /** Id for the control (the label's `htmlFor`). */
  id: string;
  /** Id of the label element, for group controls that use `aria-labelledby`. */
  labelId: string;
  /** Space separated ids of the help and error text. */
  describedBy: string | undefined;
  /** True while the field has an error. */
  invalid: boolean;
  /** True when the field is required. */
  required: boolean;
  /** True when the field is disabled. */
  disabled: boolean;
}

export const FieldContext = createContext<FieldControl | null>(null);

/** The surrounding Field, or null when the control is used on its own. */
export function useFieldControl(): FieldControl | null {
  return useContext(FieldContext);
}

/** Own ARIA props a control may carry itself. */
export interface OwnControlProps {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling';
  'aria-labelledby'?: string;
  required?: boolean;
  disabled?: boolean;
}

/** Merges a control's own props with those a surrounding Field provides (own props win). */
export function useControlProps(own: OwnControlProps) {
  const f = useFieldControl();
  const describedBy = [own['aria-describedby'], f?.describedBy].filter(Boolean).join(' ') || undefined;
  const invalid = own['aria-invalid'] !== undefined ? own['aria-invalid'] : f?.invalid ? true : undefined;
  return {
    id: own.id ?? f?.id,
    'aria-describedby': describedBy,
    'aria-invalid': invalid && invalid !== 'false' ? (invalid as true | 'true') : undefined,
    'aria-labelledby': own['aria-labelledby'],
    required: own.required ?? (f?.required || undefined),
    disabled: own.disabled ?? (f?.disabled || undefined),
    labelId: f?.labelId,
    field: f,
  };
}
