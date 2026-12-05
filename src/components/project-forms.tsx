"use client";

import { Archive } from "lucide-react";
import { archivePhaseAction, createPhaseAction, createProjectAction, updatePhaseDetailsAction, updateProjectAction } from "@/app/actions";
import { Field, FormSection, SubmitButton, ValidatedForm } from "@/components/ui/form";

/** Server-action forms for project setup pages. Kept client-side so fields get inline validation wiring. */

export function SetupProjectForm() {
  return <ValidatedForm action={createProjectAction} className="mt-6 grid gap-4">
    <Field label="Project name" name="name" required><input className="form-control" name="name" required maxLength={160} placeholder="Our family home" /></Field>
    <SubmitButton pendingLabel="Creating…" className="w-full">Create project</SubmitButton>
  </ValidatedForm>;
}

export function ProjectSettingsForm({ name, currency, budget, highValueThreshold }: { name: string; currency: string; budget: string; highValueThreshold: string }) {
  return <ValidatedForm action={updateProjectAction} className="space-y-6">
    <FormSection title="Project" description="Shown in the header and on reports.">
      <Field label="Project name" name="name" required><input className="form-control" name="name" defaultValue={name} required maxLength={160} /></Field>
      <Field label="Currency" name="currency" required hint="Used for all amounts and exports."><select className="form-control" name="currency" defaultValue={currency}>{["KES", "USD", "UGX", "TZS", "GBP", "EUR"].map(code => <option key={code}>{code}</option>)}</select></Field>
    </FormSection>
    <FormSection title="Budget & controls">
      <Field label="Total project budget" name="budget" required hint="Used for budget-used and remaining figures."><input className="form-control" type="number" inputMode="decimal" step="0.01" min="0" required name="budget" defaultValue={budget} /></Field>
      <Field label="High-value transaction threshold" name="highValueThreshold" required hint="Costs at or above this amount ask for confirmation."><input className="form-control" type="number" inputMode="decimal" step="0.01" min="0" required name="highValueThreshold" defaultValue={highValueThreshold} /></Field>
    </FormSection>
    <div className="flex justify-end"><SubmitButton className="w-full sm:w-auto">Save settings</SubmitButton></div>
  </ValidatedForm>;
}

export function NewPhaseForm({ currency }: { currency: string }) {
  return <ValidatedForm action={createPhaseAction} className="grid gap-4">
    <Field label="Phase name" name="name" required><input className="form-control" name="name" maxLength={120} required placeholder="e.g. Perimeter wall" /></Field>
    <Field label={`Budget (${currency})`} name="budget" optional><input className="form-control" name="budget" type="number" inputMode="decimal" step="0.01" min="0" placeholder="0.00" /></Field>
    <div className="flex justify-end"><SubmitButton pendingLabel="Adding…" className="w-full sm:w-auto">Add phase</SubmitButton></div>
  </ValidatedForm>;
}

export function PhaseDetailsForms({ id, name, budget, currency }: { id: string; name: string; budget: string; currency: string }) {
  return <>
    <ValidatedForm action={updatePhaseDetailsAction} className="mt-3 grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="phaseId" value={id} />
      <Field label="Phase name" name="name" required><input className="form-control form-control-sm" name="name" defaultValue={name} required maxLength={120} /></Field>
      <Field label={`Budget (${currency})`} name="budget" optional><input className="form-control form-control-sm" name="budget" type="number" inputMode="decimal" step="0.01" min="0" defaultValue={budget} /></Field>
      <div className="flex justify-end sm:col-span-2"><SubmitButton className="btn-sm">Save details</SubmitButton></div>
    </ValidatedForm>
    <ValidatedForm action={archivePhaseAction} className="mt-3 border-t border-dashed border-line pt-3" confirm={{ title: "Archive phase?", description: <>Archive <strong className="text-ink">{name}</strong>? It will be hidden from lists and forms, but its historical costs stay linked.</>, confirmLabel: "Archive phase", tone: "danger" }}>
      <input type="hidden" name="phaseId" value={id} />
      <button className="btn btn-danger-outline btn-sm"><Archive size={14} aria-hidden="true" />Archive phase</button>
    </ValidatedForm>
  </>;
}
