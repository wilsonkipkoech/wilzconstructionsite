"use client";

import { FormEvent, useState, useSyncExternalStore } from "react";
import { createExpenseAction, createMaterialAction, recordPaymentAction, updateProgressAction } from "@/app/actions";

type PhaseOption = { id: string; name: string; status: string };
type SupplierOption = { id: string; name: string };

const control = "form-control";
const label = "mb-1.5 block text-sm font-semibold";

function LocalDateInput({ name }: { name: string }) {
  const [date, setDate] = useState("");
  const today = useSyncExternalStore(
    () => () => {},
    () => {
      const now = new Date();
      const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
      return local.toISOString().slice(0, 10);
    },
    () => "",
  );
  return <input className={control} type="date" name={name} value={date || today} onChange={event => setDate(event.target.value)} required />;
}

function confirmHighValue(event: FormEvent<HTMLFormElement>, amount: number, threshold: number, detail: string) {
  const form = event.currentTarget;
  const confirmation = form.elements.namedItem("confirmed") as HTMLInputElement;
  if (amount < threshold || confirmation.value === "yes") return;
  event.preventDefault();
  const accepted = window.confirm(`High-value transaction review\n\n${detail}\nTotal: KES ${amount.toLocaleString("en-KE", { maximumFractionDigits: 2 })}\n\nConfirm and save?`);
  if (accepted) {
    confirmation.value = "yes";
    form.requestSubmit();
  }
}

export function MaterialForm({ phases, suppliers, threshold = "100000" }: { phases: PhaseOption[]; suppliers: SupplierOption[]; threshold?: string }) {
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    const total = Number(form.get("quantity")) * Number(form.get("unitCost"));
    const initialPaid = Number(form.get("initialPaid") || 0);
    if (initialPaid > total) {
      event.preventDefault();
      setFormError("Initial payment cannot exceed the delivery total.");
      return;
    }
    setFormError("");
    const confirmed = (event.currentTarget.elements.namedItem("confirmed") as HTMLInputElement).value === "yes";
    if (total < Number(threshold) || confirmed) setSubmitting(true);
    const phaseSelect = event.currentTarget.elements.namedItem("phaseId") as HTMLSelectElement;
    const supplierSelect = event.currentTarget.elements.namedItem("supplierId") as HTMLSelectElement;
    const details = [
      `${form.get("material") || "Material"} · ${form.get("quantity")} ${form.get("unit")}`,
      `Phase: ${phaseSelect.selectedOptions[0]?.text ?? "Not selected"}`,
      `Supplier: ${supplierSelect.selectedOptions[0]?.text ?? "None"}`,
      `Initial payment: KES ${initialPaid.toLocaleString("en-KE", { maximumFractionDigits: 2 })}`,
      `Outstanding after payment: KES ${Math.max(0, total - initialPaid).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`,
    ].join("\n");
    confirmHighValue(event, total, Number(threshold), details);
  }
  function resetConfirmation(event: FormEvent<HTMLFormElement>) {
    const input = event.target as HTMLInputElement;
    setFormError("");
    if (input.name !== "confirmed") {
      const confirmation = event.currentTarget.elements.namedItem("confirmed") as HTMLInputElement;
      confirmation.value = "no";
    }
  }
  return <form action={createMaterialAction} onSubmit={onSubmit} onChange={resetConfirmation} className="card grid gap-4 p-5 sm:grid-cols-2">
    <input type="hidden" name="confirmed" defaultValue="no" />
    <label><span className={label}>Date</span><LocalDateInput name="date" /></label>
    <label><span className={label}>Construction phase</span><select className={control} name="phaseId" required defaultValue={phases.find(p => p.status === "IN_PROGRESS")?.id}><option value="">Select phase</option>{phases.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    <label><span className={label}>Material</span><input className={control} name="material" placeholder="e.g. Cement" required maxLength={160} /></label>
    <label><span className={label}>Supplier</span><select className={control} name="supplierId" defaultValue=""><option value="">No supplier</option>{suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
    <label><span className={label}>Quantity</span><input className={control} name="quantity" type="number" step="0.0001" min="0.0001" required placeholder="0.00" /></label>
    <label><span className={label}>Unit</span><select className={control} name="unit" required defaultValue="Bags">{["Bags", "Tonnes", "Kilograms", "Pieces", "Metres", "Litres", "Loads", "Rolls", "Boxes", "Square metres", "Custom unit"].map(u => <option key={u}>{u}</option>)}</select></label>
    <label><span className={label}>Unit cost (KES)</span><input className={control} name="unitCost" type="number" step="0.01" min="0.01" required placeholder="0.00" /></label>
    <label><span className={label}>Initial amount paid (KES)</span><input className={control} name="initialPaid" type="number" step="0.01" min="0" defaultValue="0" required /></label>
    <label className="sm:col-span-2"><span className={label}>Notes <span className="font-normal text-gray-500">(optional)</span></span><textarea className={control} name="notes" rows={2} /></label>
    <p className="sm:col-span-2 text-xs text-gray-600">The delivery total is quantity × unit cost. Initial payment is recorded separately and does not increase project expenditure.</p>
    <p className="sm:col-span-2 text-xs text-gray-600">Transactions at or above {`KES ${Number(threshold).toLocaleString("en-KE")}`} ask for confirmation before saving.</p>
    {formError && <p role="alert" className="sm:col-span-2 text-sm text-red-700">{formError}</p>}
    <button className="btn-primary focus-ring sm:col-span-2" type="submit" disabled={submitting}>{submitting ? "Saving…" : "Save material delivery"}</button>
  </form>;
}

export function ExpenseForm({ phases, threshold = "100000" }: { phases: PhaseOption[]; threshold?: string }) {
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    const amount = Number(form.get("amount"));
    const initialPaid = Number(form.get("initialPaid") || 0);
    if (initialPaid > amount) {
      event.preventDefault();
      setFormError("Initial payment cannot exceed the expense amount.");
      return;
    }
    setFormError("");
    const confirmed = (event.currentTarget.elements.namedItem("confirmed") as HTMLInputElement).value === "yes";
    if (amount < Number(threshold) || confirmed) setSubmitting(true);
    const phaseSelect = event.currentTarget.elements.namedItem("phaseId") as HTMLSelectElement;
    const details = [
      `${form.get("description") || "Expense"} · ${form.get("category")}`,
      `Phase: ${phaseSelect.selectedOptions[0]?.text ?? "Unassigned"}`,
      `Payee: ${form.get("payee") || "None"}`,
      `Initial payment: KES ${initialPaid.toLocaleString("en-KE", { maximumFractionDigits: 2 })}`,
      `Outstanding after payment: KES ${Math.max(0, amount - initialPaid).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`,
    ].join("\n");
    confirmHighValue(event, amount, Number(threshold), details);
  }
  function resetConfirmation(event: FormEvent<HTMLFormElement>) {
    const input = event.target as HTMLInputElement;
    setFormError("");
    if (input.name !== "confirmed") {
      const confirmation = event.currentTarget.elements.namedItem("confirmed") as HTMLInputElement;
      confirmation.value = "no";
    }
  }
  return <form action={createExpenseAction} onSubmit={onSubmit} onChange={resetConfirmation} className="card grid gap-4 p-5 sm:grid-cols-2">
    <input type="hidden" name="confirmed" defaultValue="no" />
    <label><span className={label}>Date</span><LocalDateInput name="date" /></label>
    <label><span className={label}>Construction phase</span><select className={control} name="phaseId" defaultValue=""><option value="">Unassigned</option>{phases.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    <label className="sm:col-span-2"><span className={label}>Description</span><input className={control} name="description" placeholder="What was the expense for?" required maxLength={190} /></label>
    <label><span className={label}>Category</span><select className={control} name="category">{[["LABOUR","Labour"],["TRANSPORT","Transport"],["EQUIPMENT_HIRE","Equipment hire"],["PROFESSIONAL_FEES","Professional fees"],["APPROVALS_PERMITS","Approvals / permits"],["WATER","Water"],["ELECTRICITY","Electricity"],["SECURITY","Security"],["FOOD_REFRESHMENTS","Food / refreshments"],["WASTE_DISPOSAL","Waste disposal"],["OTHER","Other"]].map(([value, name]) => <option value={value} key={value}>{name}</option>)}</select></label>
    <label><span className={label}>Amount (KES)</span><input className={control} name="amount" type="number" min="0.01" step="0.01" required /></label>
    <label><span className={label}>Payee</span><input className={control} name="payee" maxLength={160} /></label>
    <label><span className={label}>Initial amount paid (KES)</span><input className={control} name="initialPaid" type="number" min="0" step="0.01" defaultValue="0" required /></label>
    <label><span className={label}>Custom category <span className="font-normal text-gray-500">(optional)</span></span><input className={control} name="customCategory" maxLength={100} /></label>
    <label className="sm:col-span-2"><span className={label}>Notes <span className="font-normal text-gray-500">(optional)</span></span><textarea className={control} name="notes" rows={2} /></label>
    <p className="sm:col-span-2 text-xs text-gray-600">Transactions at or above {`KES ${Number(threshold).toLocaleString("en-KE")}`} ask for confirmation before saving.</p>
    {formError && <p role="alert" className="sm:col-span-2 text-sm text-red-700">{formError}</p>}
    <button className="btn-primary focus-ring sm:col-span-2" type="submit" disabled={submitting}>{submitting ? "Saving…" : "Save expense"}</button>
  </form>;
}

export function PaymentForm({ materials, expenses }: { materials: { id: string; material: string; total: string; outstanding: string }[]; expenses: { id: string; description: string; total: string; outstanding: string }[] }) {
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  function prepareIdempotencyKey(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const select = form.elements.namedItem("targetId") as HTMLSelectElement;
    const amount = Number(new FormData(form).get("amount"));
    const available = Number(select.selectedOptions[0]?.dataset.outstanding);
    if (Number.isFinite(available) && amount > available) {
      event.preventDefault();
      setFormError("Amount paid cannot exceed the outstanding balance.");
      return;
    }
    setFormError("");
    const keyInput = form.elements.namedItem("idempotencyKey") as HTMLInputElement;
    if (!keyInput.value) {
      event.preventDefault();
      keyInput.value = crypto.randomUUID();
      form.requestSubmit();
    } else {
      setSubmitting(true);
    }
  }
  return <form action={recordPaymentAction} onSubmit={prepareIdempotencyKey} className="card grid gap-4 p-5 sm:grid-cols-2">
    <input type="hidden" name="idempotencyKey" defaultValue="" />
    <label><span className={label}>Payable type</span><select className={control} name="type"><option value="material">Material</option><option value="expense">Expense</option></select></label>
    <label><span className={label}>Transaction</span><select className={control} name="targetId" required defaultValue=""><option value="">Select unpaid transaction</option><optgroup label="Materials">{materials.map(m => <option key={m.id} value={m.id} data-outstanding={m.outstanding}>{m.material} — KES {m.outstanding} outstanding</option>)}</optgroup><optgroup label="Expenses">{expenses.map(e => <option key={e.id} value={e.id} data-outstanding={e.outstanding}>{e.description} — KES {e.outstanding} outstanding</option>)}</optgroup></select></label>
    <label><span className={label}>Payment date</span><LocalDateInput name="date" /></label>
    <label><span className={label}>Amount (KES)</span><input className={control} type="number" name="amount" min="0.01" step="0.01" required /></label>
    <label className="sm:col-span-2"><span className={label}>Reference <span className="font-normal text-gray-500">(optional)</span></span><input className={control} name="reference" maxLength={120} /></label>
    {formError && <p role="alert" className="sm:col-span-2 text-sm text-red-700">{formError}</p>}
    <button className="btn-primary focus-ring sm:col-span-2" type="submit" disabled={submitting}>{submitting ? "Recording…" : "Record payment"}</button>
  </form>;
}

export function ProgressForm({ phases }: { phases: PhaseOption[] }) {
  const [submitting, setSubmitting] = useState(false);
  return <form action={updateProgressAction} onSubmit={() => setSubmitting(true)} className="card grid gap-4 p-5 sm:grid-cols-2">
    <label className="sm:col-span-2"><span className={label}>Construction phase</span><select className={control} name="phaseId" required>{phases.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    <label><span className={label}>Progress (%)</span><input className={control} type="number" name="progress" min="0" max="100" step="1" required /></label>
    <label><span className={label}>Status</span><select className={control} name="status"><option value="IN_PROGRESS">In progress</option><option value="NOT_STARTED">Not started</option><option value="COMPLETED">Completed</option><option value="ON_HOLD">On hold</option></select></label>
    <label className="sm:col-span-2"><span className={label}>Site note <span className="font-normal text-gray-500">(optional)</span></span><input className={control} name="note" maxLength={500} /></label>
    <button className="btn-primary focus-ring sm:col-span-2" type="submit" disabled={submitting}>{submitting ? "Saving…" : "Save progress update"}</button>
  </form>;
}
