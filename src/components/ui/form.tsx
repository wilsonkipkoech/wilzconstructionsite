"use client";

import { cloneElement, createContext, isValidElement, useCallback, useContext, useId, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";
import { useConfirm, type ConfirmOptions } from "@/components/ui/confirm-dialog";

export type FieldErrors = Record<string, string>;

type ErrorsContext = { errors: FieldErrors; setErrors: (errors: FieldErrors) => void; clear: (name: string) => void };
const FormErrorsContext = createContext<ErrorsContext>({ errors: {}, setErrors: () => {}, clear: () => {} });

export function useFormErrors() {
  return useContext(FormErrorsContext);
}

export function FormErrorsProvider({ children }: { children: React.ReactNode }) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const clear = useCallback((name: string) => setErrors(prev => {
    if (!prev[name]) return prev;
    const next = { ...prev };
    delete next[name];
    return next;
  }), []);
  const value = useMemo(() => ({ errors, setErrors, clear }), [errors, clear]);
  return <FormErrorsContext.Provider value={value}>{children}</FormErrorsContext.Provider>;
}

/** Client-side constraint check producing readable, per-field messages. Server validation still runs. */
export function validateForm(form: HTMLFormElement): FieldErrors {
  const errors: FieldErrors = {};
  for (const element of Array.from(form.elements)) {
    if (!(element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement)) continue;
    if (!element.name || element.validity.valid || errors[element.name]) continue;
    const v = element.validity;
    let message = element.validationMessage;
    if (v.valueMissing) message = element instanceof HTMLSelectElement ? "Please select an option." : "This field is required.";
    else if (v.rangeUnderflow && element instanceof HTMLInputElement) message = Number(element.min) > 0 ? "Must be greater than zero." : `Must be at least ${element.min}.`;
    else if (v.rangeOverflow && element instanceof HTMLInputElement) message = `Must be at most ${element.max}.`;
    else if (v.stepMismatch) message = "Too many decimal places.";
    else if (v.typeMismatch && element.type === "email") message = "Enter a valid email address.";
    else if (v.tooShort && element instanceof HTMLInputElement) message = `Must be at least ${element.minLength} characters.`;
    errors[element.name] = message;
  }
  return errors;
}

export function focusFirstError(form: HTMLFormElement, errors: FieldErrors) {
  const first = Object.keys(errors)[0];
  if (first) (form.elements.namedItem(first) as HTMLElement | null)?.focus?.();
}

/** Card section grouping related fields, styled after a form "panel". */
export function FormSection({ title, description, children, className, columns = 2 }: { title: string; description?: React.ReactNode; children: React.ReactNode; className?: string; columns?: 1 | 2 }) {
  return <fieldset className={cn("card min-w-0 p-0", className)}>
    <legend className="sr-only">{title}</legend>
    <div className="border-b border-line px-5 py-4" aria-hidden="true">
      <p className="text-base font-semibold text-ink">{title}</p>
      {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
    </div>
    <div className={cn("grid gap-4 p-5", columns === 2 && "sm:grid-cols-2")}>{children}</div>
  </fieldset>;
}

/**
 * Label + control + hint + inline error. The single child control receives `id`, `aria-invalid`
 * and `aria-describedby`, and clears its error on input. Render it from client components:
 * children passed from a server component can't be cloned.
 */
export function Field({ label, name, required, hint, className, children, optional }: {
  label: string;
  name: string;
  required?: boolean;
  optional?: boolean;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactElement<Record<string, unknown>>;
}) {
  const { errors, clear } = useFormErrors();
  const id = useId();
  const error = errors[name];
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  // Fields are meant to be rendered from client components; anything else is passed through unchanged.
  const child = children;
  const control = isValidElement(child) ? cloneElement(child, {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": [hintId, errorId].filter(Boolean).join(" ") || undefined,
    onInput: (event: React.FormEvent) => {
      clear(name);
      (child.props.onInput as ((e: React.FormEvent) => void) | undefined)?.(event);
    },
  }) : child;
  return <div className={cn("min-w-0", className)}>
    <label htmlFor={id} className="mb-1.5 flex items-center gap-1 text-sm font-medium text-ink">
      {label}
      {required && <span className="text-danger" aria-hidden="true">*</span>}
      {required && <span className="sr-only">(required)</span>}
      {optional && <span className="font-normal text-subtle">(optional)</span>}
    </label>
    {control}
    {hint && !error && <p id={hintId} className="mt-1.5 text-xs text-muted">{hint}</p>}
    {error && <p id={errorId} className="mt-1.5 text-xs font-medium text-danger" role="alert">{error}</p>}
  </div>;
}

/** Submit button that disables itself while its parent server-action form is pending. */
export function SubmitButton({ children, pendingLabel = "Saving…", className }: { children: React.ReactNode; pendingLabel?: string; className?: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" className={cn("btn btn-primary", className)} disabled={pending} aria-busy={pending}>{pending ? pendingLabel : children}</button>;
}

function ValidatedFormInner({ action, children, className, confirm, id }: {
  action: (formData: FormData) => void | Promise<void>;
  children: React.ReactNode;
  className?: string;
  confirm?: ConfirmOptions;
  id?: string;
}) {
  const { setErrors } = useFormErrors();
  const ask = useConfirm();
  const [confirmed, setConfirmed] = useState(false);
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const errors = validateForm(form);
    setErrors(errors);
    if (Object.keys(errors).length) { event.preventDefault(); focusFirstError(form, errors); return; }
    if (confirm && !confirmed) {
      event.preventDefault();
      if (await ask(confirm)) { setConfirmed(true); requestAnimationFrame(() => { form.requestSubmit(); setConfirmed(false); }); }
    }
  }
  return <form id={id} action={action} noValidate onSubmit={onSubmit} className={className}>{children}</form>;
}

/**
 * Wraps a server-action form with inline client validation and an optional confirmation step.
 * The server action itself (and its redirects/notices) is unchanged.
 */
export function ValidatedForm(props: Parameters<typeof ValidatedFormInner>[0]) {
  return <FormErrorsProvider><ValidatedFormInner {...props} /></FormErrorsProvider>;
}
