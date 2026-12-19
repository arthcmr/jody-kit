import { useCallback, useMemo, useRef, useState, type FormEvent } from 'react';

/** Field errors keyed by field name. A missing or empty entry means the field is valid. */
export type FormErrors<V> = Partial<Record<keyof V, string | undefined>>;

export interface UseFormStateOptions<V extends Record<string, unknown>> {
  /** Starting values. */
  initialValues: V;
  /** Pure check of all values. Return an object of messages for the invalid fields. Runs on every change. */
  validate?: (values: V) => FormErrors<V> | undefined | void;
  /** Called with the values on a valid submit. May be async; a throw becomes `submitError` and the form stays editable. */
  onSubmit?: (values: V) => void | Promise<void>;
  /** Turns a thrown value into the text of `submitError`. Default: `error.message` or "Something went wrong". */
  formatError?: (error: unknown) => string;
}

/** Props to spread on a control, from `bind`. */
export interface FieldBinding<T = unknown> {
  /** Field name. */
  name: string;
  /** Current value (omitted for `checkbox` bindings). */
  value?: T;
  /** Current state of a `checkbox` binding. */
  checked?: boolean;
  /** Accepts a change event, or the new value directly (kit controls call it with the value). */
  onChange: (next: unknown, event?: unknown) => void;
  /** Marks the field touched. */
  onBlur: () => void;
  /** True while the field shows an error. */
  'aria-invalid': true | undefined;
  /** The message to show, for `Field`'s `error` prop. */
  error: string | undefined;
}

export interface FormState<V extends Record<string, unknown>> {
  /** Current values. */
  values: V;
  /** Errors to show now: for fields that were touched, or all of them after a submit attempt. */
  errors: FormErrors<V>;
  /** Every current error, shown or not. */
  allErrors: FormErrors<V>;
  /** Fields the user has left. */
  touched: Partial<Record<keyof V, boolean>>;
  /** True when values differ from the initial ones. */
  dirty: boolean;
  /** True when `validate` finds no errors. */
  isValid: boolean;
  /** True while an async `onSubmit` runs. */
  submitting: boolean;
  /** True after the first submit attempt. */
  submitted: boolean;
  /** Message from a failed `onSubmit`, or undefined. */
  submitError: string | undefined;
  /** Sets one value. */
  setValue: <K extends keyof V>(name: K, value: V[K]) => void;
  /** Merges several values. */
  setValues: (patch: Partial<V>) => void;
  /** Marks one field touched (or untouched). */
  setTouched: (name: keyof V, touched?: boolean) => void;
  /** Sets or clears a message from outside (for example a server error). It lasts until that field changes. */
  setError: (name: keyof V, message: string | undefined) => void;
  /** Back to the initial values, or to `next`. */
  reset: (next?: V) => void;
  /** Form `onSubmit` handler: prevents the default, validates, then calls `onSubmit`. Also callable with no event. */
  handleSubmit: (event?: FormEvent | { preventDefault?: () => void }) => Promise<void>;
  /** Props for a control: `<Input {...form.bind('email')} />` (strip `error`, or pass it to `Field`). */
  bind: <K extends keyof V & string>(name: K, options?: { checkbox?: boolean }) => FieldBinding<V[K]>;
}

const defaultFormatError = (e: unknown) => (e instanceof Error && e.message ? e.message : 'Something went wrong');

const fromEvent = (arg: unknown): { isEvent: boolean; value?: unknown } => {
  const t = (arg as { target?: unknown } | null)?.target as
    { type?: string; checked?: boolean; value?: unknown } | undefined;
  if (arg && typeof arg === 'object' && t && typeof t === 'object' && 'value' in t)
    return { isEvent: true, value: t.type === 'checkbox' ? t.checked : t.value };
  return { isEvent: false };
};

/**
 * Small form state: values, errors, touched fields, a validate function, submit state and a binder for controls. No schema
 * library. Errors appear for a field once it is touched (blur) and for every field after a submit attempt.
 */
export function useFormState<V extends Record<string, unknown>>(options: UseFormStateOptions<V>): FormState<V> {
  const { initialValues, validate, onSubmit, formatError = defaultFormatError } = options;
  const initial = useRef(initialValues);
  const [values, setAll] = useState<V>(initialValues);
  const [touched, setTouchedState] = useState<Partial<Record<keyof V, boolean>>>({});
  const [manual, setManual] = useState<FormErrors<V>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>();
  const latest = useRef({ values, validate, onSubmit, formatError });
  latest.current = { values, validate, onSubmit, formatError };

  const found = useMemo(() => validate?.(values) ?? {}, [validate, values]);
  const allErrors = useMemo(() => {
    const out: FormErrors<V> = {};
    for (const k of new Set([...Object.keys(found), ...Object.keys(manual)])) {
      const m = (manual as Record<string, string | undefined>)[k] || (found as Record<string, string | undefined>)[k];
      if (m) (out as Record<string, string>)[k] = m;
    }
    return out;
  }, [found, manual]);
  const errors = useMemo(() => {
    const out: FormErrors<V> = {};
    for (const k of Object.keys(allErrors))
      if (submitted || touched[k as keyof V])
        (out as Record<string, string | undefined>)[k] = (allErrors as Record<string, string | undefined>)[k];
    return out;
  }, [allErrors, touched, submitted]);

  const setValue = useCallback(<K extends keyof V>(name: K, value: V[K]) => {
    setAll((v) => (Object.is(v[name], value) ? v : { ...v, [name]: value }));
    setManual((m) => (m[name] === undefined ? m : { ...m, [name]: undefined }));
  }, []);
  const setValues = useCallback((patch: Partial<V>) => {
    setAll((v) => ({ ...v, ...patch }));
    setManual((m) => {
      const n = { ...m };
      for (const k of Object.keys(patch)) delete (n as Record<string, unknown>)[k];
      return n;
    });
  }, []);
  const setTouched = useCallback(
    (name: keyof V, t = true) => setTouchedState((s) => (s[name] === t ? s : { ...s, [name]: t })),
    [],
  );
  const setError = useCallback(
    (name: keyof V, message: string | undefined) => setManual((m) => ({ ...m, [name]: message })),
    [],
  );
  const reset = useCallback((next?: V) => {
    if (next) initial.current = next;
    setAll(initial.current);
    setTouchedState({});
    setManual({});
    setSubmitted(false);
    setSubmitError(undefined);
  }, []);

  const handleSubmit = useCallback(async (event?: FormEvent | { preventDefault?: () => void }) => {
    event?.preventDefault?.();
    const l = latest.current;
    setSubmitted(true);
    setSubmitError(undefined);
    const errs = l.validate?.(l.values) ?? {};
    if (Object.values(errs).some(Boolean)) return;
    setSubmitting(true);
    try {
      await l.onSubmit?.(l.values);
    } catch (e) {
      setSubmitError(l.formatError(e));
    } finally {
      setSubmitting(false);
    }
  }, []);

  const bind = useCallback(
    <K extends keyof V & string>(name: K, opts?: { checkbox?: boolean }): FieldBinding<V[K]> => {
      const message = errors[name];
      return {
        name,
        ...(opts?.checkbox ? { checked: !!values[name] } : { value: values[name] }),
        onChange: (arg: unknown) => {
          const ev = fromEvent(arg);
          setValue(name, (ev.isEvent ? ev.value : arg) as V[K]);
        },
        onBlur: () => setTouched(name),
        'aria-invalid': message ? true : undefined,
        error: message,
      };
    },
    [errors, values, setValue, setTouched],
  );

  const dirty = useMemo(() => Object.keys(values).some((k) => !Object.is(values[k], initial.current[k])), [values]);
  return {
    values,
    errors,
    allErrors,
    touched,
    dirty,
    isValid: Object.keys(allErrors).length === 0,
    submitting,
    submitted,
    submitError,
    setValue,
    setValues,
    setTouched,
    setError,
    reset,
    handleSubmit,
    bind,
  };
}
