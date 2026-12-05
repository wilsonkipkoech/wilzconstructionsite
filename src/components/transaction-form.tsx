"use client";

import { FormEvent, useRef, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Archive, ArchiveRestore, CheckCircle2, Pencil, Trash2 } from "lucide-react";
import { createExpenseAction, createMaterialAction, createSupplierAction, recordPaymentAction, updateExpenseAction, updateMaterialAction, updatePaymentAction, updateProgressAction, updateSupplierAction, type FormResult } from "@/app/actions";
import { useToast } from "@/components/toast";
import { categoryLabel as labelFor, expenseCategories } from "@/lib/categories";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Field, FormErrorsProvider, FormSection, SubmitButton, focusFirstError, useFormErrors, validateForm } from "@/components/ui/form";

type PhaseOption = { id: string; name: string; status: string; progress?: number };
type SupplierOption = { id: string; name: string };

type DateInputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "onChange" | "type"> & { name: string; initial?: string };

/** Date input defaulting to the user's local "today" without a hydration mismatch. */
function LocalDateInput({ name, initial, ...rest }: DateInputProps) {
  const [date, setDate] = useState(initial ?? "");
  const today = useSyncExternalStore(
    () => () => {},
    () => {
      const now = new Date();
      const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
      return local.toISOString().slice(0, 10);
    },
    () => "",
  );
  return <input {...rest} className="form-control" type="date" name={name} value={date || today} onChange={event => setDate(event.target.value)} required />;
}

/** Same locale formatting as the server-side `formatMoney`, so forms and tables show amounts identically. */
function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-KE", { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

/**
 * Shared submit flow for record forms:
 * client validation → high-value confirmation → server action → field errors / toast.
 * Pending state blocks duplicate submissions.
 */
function useRecordSubmit(action: (formData: FormData) => Promise<FormResult>, threshold: number, currency: string) {
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const { setErrors } = useFormErrors();
  const [pending, startTransition] = useTransition();

  async function submit(event: FormEvent<HTMLFormElement>, total: number, details: [string, string][]) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const errors = validateForm(form);
    setErrors(errors);
    if (Object.keys(errors).length) {
      focusFirstError(form, errors);
      toast("error", "Please fix the highlighted fields.");
      return;
    }
    const formData = new FormData(form);
    if (total >= threshold) {
      const accepted = await confirm({
        title: "Confirm high-value transaction",
        description: `This total is at or above your ${money(threshold, currency)} review threshold.`,
        details: [...details, ["Total", money(total, currency)]],
        confirmLabel: "Confirm and save",
      });
      if (!accepted) return;
      formData.set("confirmed", "yes");
    }
    startTransition(async () => {
      try {
        const result = await action(formData);
        // Navigate inside the transition so the button stays in its pending state until the list loads.
        if (result?.redirectTo) { router.push(result.redirectTo); return; }
        if (result?.fieldErrors) { setErrors(result.fieldErrors); focusFirstError(form, result.fieldErrors); }
        if (result?.error) toast("error", result.error);
      } catch {
        toast("error", "Something went wrong while saving. Check your connection and try again.");
      }
    });
  }
  return { pending, submit };
}

/** Right-hand summary panel with the form's primary actions (sticky on large screens). */
function SummaryPanel({ title, rows, total, totalLabel, currency, threshold, pending, cancelHref, saveLabel, paymentNote }: {
  title: string; rows: [string, string][]; total: number; totalLabel: string; currency: string; threshold: number; pending: boolean; cancelHref: string; saveLabel: string; paymentNote?: string;
}) {
  const highValue = total >= threshold;
  return <aside className="lg:sticky lg:top-24 lg:self-start">
    <div className="card p-5">
      <p className="text-base font-semibold text-ink">{title}</p>
      <dl className="mt-4 space-y-2.5 text-sm">
        {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="text-right font-medium text-ink tabular-nums">{v}</dd></div>)}
        <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3"><dt className="font-medium text-ink">{totalLabel}</dt><dd className="text-right text-xl font-bold text-ink tabular-nums" aria-live="polite">{money(total, currency)}</dd></div>
      </dl>
      {highValue && <p className="mt-4 flex gap-2 rounded-xl bg-warning-soft p-3 text-xs text-warning"><AlertTriangle size={16} className="shrink-0" aria-hidden="true" /><span>At or above the {money(threshold, currency)} threshold. You&apos;ll be asked to confirm before saving.</span></p>}
      <p className="mt-4 text-xs text-muted">{paymentNote ?? "Payments are recorded separately on the Payments page."}</p>
      <div className="mt-5 flex flex-col gap-2">
        <button className="btn btn-primary w-full" type="submit" disabled={pending} aria-busy={pending}>{pending ? "Saving…" : saveLabel}</button>
        <Link href={cancelHref} className="btn btn-secondary w-full" aria-disabled={pending} onClick={e => { if (pending) e.preventDefault(); }}>Cancel</Link>
      </div>
    </div>
  </aside>;
}

export type MaterialInitial = { id: string; version: number; material: string; phaseId: string; supplierId: string | null; quantity: string; unit: string; unitCost: string; notes: string | null; date: string;
  /** Current payment state, derived from recorded payments. */
  paymentStatus: "PAID" | "PARTIALLY_PAID" | "UNPAID"; paid: string };

/** Accessible two-option segmented control (native radios) for Paid / Unpaid. */
function PaymentStatusChoice({ value, onChange, paidLabel }: { value: "PAID" | "UNPAID"; onChange: (v: "PAID" | "UNPAID") => void; paidLabel: string }) {
  const option = (v: "PAID" | "UNPAID", label: string, hint: string) => <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)] ${value === v ? "border-brand bg-brand-soft/50" : "border-line-strong hover:bg-surface-muted"}`}>
    <input type="radio" name="paymentStatus" value={v} checked={value === v} onChange={() => onChange(v)} className="mt-0.5 h-4 w-4 accent-[var(--brand)]" />
    <span><span className="block text-sm font-medium text-ink">{label}</span><span className="block text-xs text-muted">{hint}</span></span>
  </label>;
  return <fieldset className="sm:col-span-2">
    <legend className="mb-1.5 text-sm font-medium text-ink">Payment status <span className="text-danger" aria-hidden="true">*</span><span className="sr-only">(required)</span></legend>
    <div className="grid gap-3 sm:grid-cols-2">
      {option("UNPAID", "Unpaid", "Not paid yet. Record payments later on the Payments page.")}
      {option("PAID", "Paid", paidLabel)}
    </div>
  </fieldset>;
}

const units = ["Bags", "Tonnes", "Kilograms", "Pieces", "Metres", "Litres", "Loads", "Rolls", "Boxes", "Square metres", "Cubic metres", "Lorries", "Wheelbarrows"];

type MaterialFormProps = { phases: PhaseOption[]; suppliers: SupplierOption[]; threshold?: string; currency?: string; initial?: MaterialInitial };

export function MaterialForm(props: MaterialFormProps) {
  return <FormErrorsProvider><MaterialFormInner {...props} /></FormErrorsProvider>;
}

function MaterialFormInner({ phases, suppliers, threshold = "100000", currency = "KES", initial }: MaterialFormProps) {
  const [quantity, setQuantity] = useState(initial?.quantity ?? "");
  const [unitCost, setUnitCost] = useState(initial?.unitCost ?? "");
  const [unit, setUnit] = useState(initial?.unit ?? "Bags");
  const total = Math.round(Number(quantity || 0) * Number(unitCost || 0) * 100) / 100;
  const [paymentStatus, setPaymentStatus] = useState<"PAID" | "UNPAID">("UNPAID");
  const alreadyPaid = Number(initial?.paid ?? 0);
  const fullyPaid = initial?.paymentStatus === "PAID";
  const balance = Math.max(0, Math.round((total - alreadyPaid) * 100) / 100);
  const limit = Number(threshold);
  const { pending, submit } = useRecordSubmit(initial ? updateMaterialAction : createMaterialAction, limit, currency);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const phase = (form.elements.namedItem("phaseId") as HTMLSelectElement).selectedOptions[0]?.text ?? "—";
    const supplier = (form.elements.namedItem("supplierId") as HTMLSelectElement).selectedOptions[0]?.text ?? "—";
    const data = new FormData(form);
    void submit(event, total, [["Material", String(data.get("material") || "—")], ["Quantity", `${quantity} ${unit}`], ["Phase", phase], ["Supplier", supplier], ["Payment", fullyPaid ? "Paid" : paymentStatus === "PAID" ? "Paid" : initial?.paymentStatus === "PARTIALLY_PAID" ? "Partly paid" : "Unpaid"]]);
  }

  return <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]" aria-busy={pending}>
    {initial && <><input type="hidden" name="id" value={initial.id} /><input type="hidden" name="version" value={initial.version} /></>}
    <div className="min-w-0 space-y-6">
      <FormSection title="Material details" description="What was delivered, for which phase, and from whom.">
        <Field label="Material name" name="material" required className="sm:col-span-2"><input className="form-control" name="material" placeholder="e.g. Cement (Portland 42.5)" required maxLength={160} defaultValue={initial?.material} autoFocus={!initial} /></Field>
        <Field label="Phase" name="phaseId" required>
          <select className="form-control" name="phaseId" required defaultValue={initial?.phaseId ?? phases.find(p => p.status === "IN_PROGRESS")?.id ?? ""}><option value="">Select phase</option>{phases.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </Field>
        <Field label="Supplier" name="supplierId" optional hint={suppliers.length ? undefined : <>No suppliers yet. <Link href="/suppliers/new" className="font-medium text-brand-ink underline">Add one</Link>.</>}>
          <select className="form-control" name="supplierId" defaultValue={initial?.supplierId ?? ""}><option value="">No supplier</option>{suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        </Field>
      </FormSection>
      <FormSection title="Quantity & cost" description="Total cost is calculated automatically from quantity × unit cost.">
        <Field label="Quantity" name="quantity" required><input className="form-control" name="quantity" type="number" inputMode="decimal" step="0.0001" min="0.0001" required placeholder="0" value={quantity} onChange={e => setQuantity(e.target.value)} /></Field>
        <Field label="Unit" name="unit" required hint="Pick a suggestion or type your own."><input className="form-control" name="unit" list="material-units" required maxLength={40} placeholder="e.g. Bags" value={unit} onChange={e => setUnit(e.target.value)} /></Field>
        <datalist id="material-units">{units.map(u => <option key={u} value={u} />)}</datalist>
        <Field label={`Unit cost (${currency})`} name="unitCost" required><input className="form-control" name="unitCost" type="number" inputMode="decimal" step="0.01" min="0.01" required placeholder="0.00" value={unitCost} onChange={e => setUnitCost(e.target.value)} /></Field>
        <Field label={`Total cost (${currency})`} name="total" hint="Quantity × unit cost"><output className="form-control flex items-center bg-surface-muted font-semibold tabular-nums">{money(total, currency)}</output></Field>
      </FormSection>
      <FormSection title="Payment" description={initial ? "Settle the remaining balance here, or record part-payments on the Payments page." : "Was this delivery already paid for?"}>
        {fullyPaid
          ? <p className="flex flex-wrap items-center gap-2 text-sm text-muted sm:col-span-2"><Badge tone="success">Paid</Badge>Fully paid ({money(alreadyPaid, currency)}). Payment history is on the Payments page.</p>
          : <>
            {initial?.paymentStatus === "PARTIALLY_PAID" && <p className="flex flex-wrap items-center gap-2 text-sm text-muted sm:col-span-2"><Badge tone="warning">Partly paid</Badge>{money(alreadyPaid, currency)} paid so far.</p>}
            <PaymentStatusChoice value={paymentStatus} onChange={setPaymentStatus}
              paidLabel={initial ? `Records a payment of ${money(balance, currency)} (the remaining balance) dated today.` : `Records a payment of ${money(total, currency)} (the full total) on the delivery date.`} />
          </>}
      </FormSection>
      <FormSection title="Additional information">
        <Field label="Notes" name="notes" optional className="sm:col-span-2"><textarea className="form-control" name="notes" rows={3} maxLength={2000} placeholder="Delivery note number, quality remarks…" defaultValue={initial?.notes ?? ""} /></Field>
        <Field label="Date" name="date" required><LocalDateInput name="date" initial={initial?.date} /></Field>
      </FormSection>
    </div>
    <SummaryPanel title="Cost summary" rows={[["Quantity", quantity ? `${quantity} ${unit}` : "—"], ["Unit cost", unitCost ? money(Number(unitCost), currency) : "—"]]} total={total} totalLabel="Total cost" currency={currency} threshold={limit} pending={pending} cancelHref="/materials" saveLabel={initial ? "Save changes" : "Add material"}
      paymentNote={fullyPaid ? "This material is fully paid." : paymentStatus === "PAID" ? "Will be saved as Paid; the payment appears on the Payments page." : "Will be saved as Unpaid. Record payments later on the Payments page."} />
  </form>;
}

export type ExpenseInitial = { id: string; version: number; date: string; phaseId: string | null; description: string; category: string; customCategory: string | null; amount: string; payee: string | null; notes: string | null };


type ExpenseFormProps = { phases: PhaseOption[]; threshold?: string; currency?: string; initial?: ExpenseInitial };

export function ExpenseForm(props: ExpenseFormProps) {
  return <FormErrorsProvider><ExpenseFormInner {...props} /></FormErrorsProvider>;
}

function ExpenseFormInner({ phases, threshold = "100000", currency = "KES", initial }: ExpenseFormProps) {
  const [amount, setAmount] = useState(initial?.amount ?? "");
  const [category, setCategory] = useState(initial?.category ?? "LABOUR");
  const limit = Number(threshold);
  const total = Number(amount || 0);
  const { pending, submit } = useRecordSubmit(initial ? updateExpenseAction : createExpenseAction, limit, currency);
  const categoryLabel = labelFor(category);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const data = new FormData(form);
    const phase = (form.elements.namedItem("phaseId") as HTMLSelectElement).selectedOptions[0]?.text ?? "Unassigned";
    void submit(event, total, [["Description", String(data.get("description") || "—")], ["Category", categoryLabel], ["Phase", phase], ["Payee", String(data.get("payee") || "—")]]);
  }

  return <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]" aria-busy={pending}>
    {initial && <><input type="hidden" name="id" value={initial.id} /><input type="hidden" name="version" value={initial.version} /></>}
    <div className="min-w-0 space-y-6">
      <FormSection title="Expense details" description="Describe the cost and where it belongs.">
        <Field label="Description" name="description" required className="sm:col-span-2"><input className="form-control" name="description" placeholder="e.g. Masons — week 3" required maxLength={190} defaultValue={initial?.description} autoFocus={!initial} /></Field>
        <Field label="Phase" name="phaseId" optional><select className="form-control" name="phaseId" defaultValue={initial?.phaseId ?? ""}><option value="">Unassigned</option>{phases.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        <Field label="Category" name="category" required><select className="form-control" name="category" required value={category} onChange={e => setCategory(e.target.value)}>{expenseCategories.map(([value, name]) => <option value={value} key={value}>{name}</option>)}</select></Field>
        <Field label="Custom category" name="customCategory" optional hint="Overrides the category label in lists." className="sm:col-span-2"><input className="form-control" name="customCategory" maxLength={100} defaultValue={initial?.customCategory ?? ""} /></Field>
      </FormSection>
      <FormSection title="Cost & payee">
        <Field label={`Cost (${currency})`} name="amount" required><input className="form-control" name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required placeholder="0.00" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
        <Field label="Payee" name="payee" optional><input className="form-control" name="payee" maxLength={160} placeholder="Who was paid" defaultValue={initial?.payee ?? ""} /></Field>
      </FormSection>
      <FormSection title="Additional information">
        <Field label="Notes" name="notes" optional className="sm:col-span-2"><textarea className="form-control" name="notes" rows={3} maxLength={2000} defaultValue={initial?.notes ?? ""} /></Field>
        <Field label="Date" name="date" required><LocalDateInput name="date" initial={initial?.date} /></Field>
      </FormSection>
    </div>
    <SummaryPanel title="Expense summary" rows={[["Category", categoryLabel]]} total={total} totalLabel="Cost" currency={currency} threshold={limit} pending={pending} cancelHref="/expenses" saveLabel={initial ? "Save changes" : "Add expense"} />
  </form>;
}

/** Confirm-then-settle flow shared by the row menu and the Payments page button. */
function useMarkPaid() {
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  return (name: string, due: string | undefined, onMarkPaid: () => Promise<FormResult>) => confirm({
    title: "Mark as paid?",
    description: <>This records a payment for the remaining balance of <strong className="text-ink">{name}</strong>, dated today.</>,
    details: due ? [["Balance to pay", due]] : undefined,
    confirmLabel: "Mark as paid",
    pendingLabel: "Saving…",
    onConfirm: async () => {
      try {
        const result = await onMarkPaid();
        if (result?.error) toast("error", result.error);
        else { toast("success", result?.message ?? "Marked as paid."); router.refresh(); }
      } catch {
        toast("error", "Could not update the payment status. Check your connection and try again.");
      }
    },
  });
}

/** Button used in the Payments page's outstanding list. */
export function MarkPaidButton({ name, due, onMarkPaid }: { name: string; due: string; onMarkPaid: () => Promise<FormResult> }) {
  const markPaid = useMarkPaid();
  return <button type="button" className="btn btn-secondary btn-sm" onClick={() => void markPaid(name, due, onMarkPaid)} aria-label={`Mark ${name} as paid`}>
    <CheckCircle2 size={15} aria-hidden="true" />Mark as paid
  </button>;
}

/**
 * Row action menu (Edit / Mark as paid / Delete). Delete confirms in a dialog naming the record,
 * shows progress, and reports the result.
 */
export function RowActions({ editHref, name, kind, warning, onDelete, onMarkPaid, due, onToggleArchive }: {
  editHref: string; name: string; kind: string; warning?: string; onDelete: () => Promise<FormResult>;
  /** Present only when the record still has a balance due. */
  onMarkPaid?: () => Promise<FormResult>; due?: string;
  /** Archive or restore (suppliers). */
  onToggleArchive?: { label: "Archive" | "Restore"; run: () => Promise<FormResult> };
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const markPaid = useMarkPaid();
  function remove() {
    void confirm({
      title: `Delete ${kind}?`,
      description: <>You&apos;re about to permanently delete <strong className="text-ink">{name}</strong>.{warning ? <> {warning}</> : null} This cannot be undone.</>,
      confirmLabel: "Delete",
      pendingLabel: "Deleting…",
      tone: "danger",
      onConfirm: async () => {
        try {
          const result = await onDelete();
          if (result?.error) toast("error", result.error);
          else { toast("success", result?.message ?? "Deleted."); router.refresh(); }
        } catch {
          toast("error", "Could not delete. Check your connection and try again.");
        }
      },
    });
  }
  function toggleArchive() {
    if (!onToggleArchive) return;
    const archiving = onToggleArchive.label === "Archive";
    void confirm({
      title: archiving ? `Archive ${kind}?` : `Restore ${kind}?`,
      description: archiving
        ? <>Archive <strong className="text-ink">{name}</strong>? It won&apos;t be offered for new materials, but existing records keep it.</>
        : <>Restore <strong className="text-ink">{name}</strong> so it can be selected again?</>,
      confirmLabel: onToggleArchive.label,
      pendingLabel: "Saving…",
      onConfirm: async () => {
        try {
          const result = await onToggleArchive.run();
          if (result?.error) toast("error", result.error);
          else { toast("success", result?.message ?? "Saved."); router.refresh(); }
        } catch {
          toast("error", "Could not save. Check your connection and try again.");
        }
      },
    });
  }
  return <div className="flex justify-end">
    <DropdownMenu label={`Actions for ${name}`} items={[
      { type: "link", label: "Edit", href: editHref, icon: Pencil },
      ...(onMarkPaid ? [{ type: "button" as const, label: "Mark as paid", onSelect: () => void markPaid(name, due, onMarkPaid), icon: CheckCircle2 }] : []),
      ...(onToggleArchive ? [{ type: "button" as const, label: onToggleArchive.label, onSelect: toggleArchive, icon: onToggleArchive.label === "Archive" ? Archive : ArchiveRestore }] : []),
      { type: "button", label: "Delete", onSelect: remove, icon: Trash2, tone: "danger" },
    ]} />
  </div>;
}

/** Plain actions panel (Save / Cancel) for forms without a cost summary. */
function ActionsPanel({ title, children, pending, cancelHref, saveLabel }: { title: string; children?: React.ReactNode; pending: boolean; cancelHref: string; saveLabel: string }) {
  return <aside className="lg:sticky lg:top-24 lg:self-start">
    <div className="card p-5">
      <p className="text-base font-semibold text-ink">{title}</p>
      {children}
      <div className="mt-5 flex flex-col gap-2">
        <button className="btn btn-primary w-full" type="submit" disabled={pending} aria-busy={pending}>{pending ? "Saving…" : saveLabel}</button>
        <Link href={cancelHref} className="btn btn-secondary w-full" aria-disabled={pending} onClick={e => { if (pending) e.preventDefault(); }}>Cancel</Link>
      </div>
    </div>
  </aside>;
}

type Payable = { id: string; label: string; total: string; outstanding: string };

type PaymentFormProps = { materials: Payable[]; expenses: Payable[]; currency?: string; defaultType?: "material" | "expense"; defaultTargetId?: string };

/** Standalone "Record payment" page form. On success the server returns to the payments table. */
export function PaymentForm(props: PaymentFormProps) {
  return <FormErrorsProvider><PaymentFormInner {...props} /></FormErrorsProvider>;
}

function PaymentFormInner({ materials, expenses, currency = "KES", defaultType, defaultTargetId }: PaymentFormProps) {
  const [type, setType] = useState<"material" | "expense">(defaultType ?? (materials.length || !expenses.length ? "material" : "expense"));
  const [targetId, setTargetId] = useState(defaultTargetId ?? "");
  const [amount, setAmount] = useState("");
  // One idempotency key per page visit: a double submit or retry can't record the payment twice.
  const keyRef = useRef("");
  const { setErrors } = useFormErrors();
  const { pending, submit } = useRecordSubmit(recordPaymentAction, Number.POSITIVE_INFINITY, currency);
  const options = type === "material" ? materials : expenses;
  const selected = options.find(o => o.id === targetId);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    if (selected && Number(amount) > Number(selected.outstanding)) {
      event.preventDefault();
      const message = `Cannot exceed the outstanding ${money(Number(selected.outstanding), currency)}.`;
      setErrors({ amount: message });
      focusFirstError(form, { amount: message });
      return;
    }
    if (!keyRef.current) keyRef.current = crypto.randomUUID();
    (form.elements.namedItem("idempotencyKey") as HTMLInputElement).value = keyRef.current;
    void submit(event, 0, []);
  }

  if (!materials.length && !expenses.length) return <div className="card p-6 text-sm text-muted">Nothing is outstanding. New costs will appear here until they&apos;re fully paid. <Link href="/payments" className="font-medium text-brand-ink underline">Back to payments</Link></div>;

  return <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]" aria-busy={pending}>
    <input type="hidden" name="idempotencyKey" defaultValue="" />
    <div className="min-w-0 space-y-6">
      <FormSection title="What is being paid" description="Choose the material or expense this payment is for.">
        <Field label="Payable type" name="type" required>
          <select className="form-control" name="type" value={type} onChange={e => { setType(e.target.value as "material" | "expense"); setTargetId(""); }}><option value="material">Material ({materials.length} unpaid)</option><option value="expense">Expense ({expenses.length} unpaid)</option></select>
        </Field>
        <Field label="Transaction" name="targetId" required>
          <select className="form-control" name="targetId" required value={targetId} onChange={e => setTargetId(e.target.value)}><option value="">Select unpaid {type}</option>{options.map(o => <option key={o.id} value={o.id}>{o.label} — {money(Number(o.outstanding), currency)} due</option>)}</select>
        </Field>
      </FormSection>
      <FormSection title="Payment details">
        <Field label={`Amount (${currency})`} name="amount" required hint={selected ? `Outstanding: ${money(Number(selected.outstanding), currency)}` : undefined}>
          <input className="form-control" type="number" inputMode="decimal" name="amount" min="0.01" step="0.01" max={selected?.outstanding} required placeholder="0.00" value={amount} onChange={e => setAmount(e.target.value)} />
        </Field>
        <Field label="Payment date" name="date" required><LocalDateInput name="date" /></Field>
        <Field label="Reference" name="reference" optional className="sm:col-span-2" hint="M-Pesa code, cheque or receipt number."><input className="form-control" name="reference" maxLength={120} /></Field>
      </FormSection>
    </div>
    <ActionsPanel title="Payment summary" pending={pending} cancelHref="/payments" saveLabel="Record payment">
      <dl className="mt-4 space-y-2.5 text-sm">
        <div className="flex justify-between gap-4"><dt className="text-muted">Cost</dt><dd className="text-right font-medium text-ink tabular-nums">{selected ? money(Number(selected.total), currency) : "—"}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-muted">Outstanding</dt><dd className="text-right font-medium text-ink tabular-nums">{selected ? money(Number(selected.outstanding), currency) : "—"}</dd></div>
        <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3"><dt className="font-medium text-ink">Balance after</dt><dd className="text-right text-xl font-bold text-ink tabular-nums" aria-live="polite">{selected ? money(Math.max(0, Number(selected.outstanding) - Number(amount || 0)), currency) : "—"}</dd></div>
      </dl>
    </ActionsPanel>
  </form>;
}

export type PaymentInitial = { kind: "material" | "expense"; id: string; label: string; date: string; amount: string; reference: string | null; cost: string; maxAmount: string };

/** Edit an existing payment (date, amount, reference). */
export function PaymentEditForm(props: { initial: PaymentInitial; currency?: string }) {
  return <FormErrorsProvider><PaymentEditFormInner {...props} /></FormErrorsProvider>;
}

function PaymentEditFormInner({ initial, currency = "KES" }: { initial: PaymentInitial; currency?: string }) {
  const [amount, setAmount] = useState(initial.amount);
  const { setErrors } = useFormErrors();
  const { pending, submit } = useRecordSubmit(updatePaymentAction, Number.POSITIVE_INFINITY, currency);
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (Number(amount) > Number(initial.maxAmount)) {
      event.preventDefault();
      const message = `Cannot exceed ${money(Number(initial.maxAmount), currency)} (the cost minus other payments).`;
      setErrors({ amount: message });
      focusFirstError(event.currentTarget, { amount: message });
      return;
    }
    void submit(event, 0, []);
  }
  return <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]" aria-busy={pending}>
    <input type="hidden" name="kind" value={initial.kind} /><input type="hidden" name="id" value={initial.id} />
    <div className="min-w-0 space-y-6">
      <FormSection title="Payment details" description={<>For {initial.kind} <strong className="text-ink">{initial.label}</strong>.</>}>
        <Field label={`Amount (${currency})`} name="amount" required hint={`Maximum ${money(Number(initial.maxAmount), currency)}`}>
          <input className="form-control" type="number" inputMode="decimal" name="amount" min="0.01" step="0.01" max={initial.maxAmount} required value={amount} onChange={e => setAmount(e.target.value)} />
        </Field>
        <Field label="Payment date" name="date" required><LocalDateInput name="date" initial={initial.date} /></Field>
        <Field label="Reference" name="reference" optional className="sm:col-span-2" hint="M-Pesa code, cheque or receipt number."><input className="form-control" name="reference" maxLength={120} defaultValue={initial.reference ?? ""} /></Field>
      </FormSection>
    </div>
    <ActionsPanel title="Payment summary" pending={pending} cancelHref="/payments" saveLabel="Save changes">
      <dl className="mt-4 space-y-2.5 text-sm">
        <div className="flex justify-between gap-4"><dt className="text-muted">Cost</dt><dd className="text-right font-medium text-ink tabular-nums">{money(Number(initial.cost), currency)}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-muted">This payment</dt><dd className="text-right font-medium text-ink tabular-nums">{money(Number(amount || 0), currency)}</dd></div>
      </dl>
    </ActionsPanel>
  </form>;
}

export type SupplierInitial = { id: string; name: string; contact: string | null; phone: string | null; notes: string | null };

/** Add / edit supplier page form. */
export function SupplierForm(props: { initial?: SupplierInitial }) {
  return <FormErrorsProvider><SupplierFormInner {...props} /></FormErrorsProvider>;
}

function SupplierFormInner({ initial }: { initial?: SupplierInitial }) {
  const { pending, submit } = useRecordSubmit(initial ? updateSupplierAction : createSupplierAction, Number.POSITIVE_INFINITY, "KES");
  return <form onSubmit={e => void submit(e, 0, [])} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]" aria-busy={pending}>
    {initial && <input type="hidden" name="id" value={initial.id} />}
    <div className="min-w-0 space-y-6">
      <FormSection title="Supplier details">
        <Field label="Business name" name="name" required className="sm:col-span-2"><input className="form-control" name="name" required maxLength={160} placeholder="e.g. Mjengo Hardware" defaultValue={initial?.name} autoFocus={!initial} /></Field>
        <Field label="Contact person" name="contact" optional><input className="form-control" name="contact" maxLength={120} defaultValue={initial?.contact ?? ""} /></Field>
        <Field label="Phone number" name="phone" optional><input className="form-control" name="phone" type="tel" maxLength={40} placeholder="07XX XXX XXX" defaultValue={initial?.phone ?? ""} /></Field>
        <Field label="Notes" name="notes" optional className="sm:col-span-2"><textarea className="form-control" name="notes" rows={3} maxLength={2000} defaultValue={initial?.notes ?? ""} /></Field>
      </FormSection>
    </div>
    <ActionsPanel title={initial ? "Save supplier" : "New supplier"} pending={pending} cancelHref="/suppliers" saveLabel={initial ? "Save changes" : "Add supplier"}>
      <p className="mt-2 text-sm text-muted">Suppliers can be selected when you add materials.</p>
    </ActionsPanel>
  </form>;
}

export function ProgressForm({ phases }: { phases: PhaseOption[] }) {
  return <FormErrorsProvider><ProgressFormInner phases={phases} /></FormErrorsProvider>;
}

function ProgressFormInner({ phases }: { phases: PhaseOption[] }) {
  const initialPhase = phases.find(p => p.status === "IN_PROGRESS") ?? phases[0];
  const [phaseId, setPhaseId] = useState(initialPhase?.id ?? "");
  const [progress, setProgress] = useState(String(initialPhase?.progress ?? 0));
  const [status, setStatus] = useState(initialPhase?.status ?? "IN_PROGRESS");
  const { setErrors } = useFormErrors();
  function selectPhase(id: string) {
    setPhaseId(id);
    const phase = phases.find(p => p.id === id);
    if (phase) { setProgress(String(phase.progress ?? 0)); setStatus(phase.status); }
  }
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const errors = validateForm(event.currentTarget);
    setErrors(errors);
    if (Object.keys(errors).length) { event.preventDefault(); focusFirstError(event.currentTarget, errors); }
  }
  return <form action={updateProgressAction} onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
    <Field label="Construction phase" name="phaseId" required className="sm:col-span-2"><select className="form-control" name="phaseId" required value={phaseId} onChange={e => selectPhase(e.target.value)}>{phases.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
    <Field label="Progress (%)" name="progress" required><input className="form-control" type="number" name="progress" min="0" max="100" step="1" required value={progress} onChange={e => setProgress(e.target.value)} /></Field>
    <Field label="Status" name="status" required><select className="form-control" name="status" value={status} onChange={e => setStatus(e.target.value)}><option value="IN_PROGRESS">In progress</option><option value="NOT_STARTED">Not started</option><option value="COMPLETED">Completed</option><option value="ON_HOLD">On hold</option></select></Field>
    <Field label="Site note" name="note" optional className="sm:col-span-2"><input className="form-control" name="note" maxLength={500} placeholder="What changed on site?" /></Field>
    <div className="flex justify-end sm:col-span-2"><SubmitButton className="w-full sm:w-auto">Save progress update</SubmitButton></div>
  </form>;
}
