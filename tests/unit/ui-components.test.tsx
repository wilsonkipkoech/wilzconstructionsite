// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { router } from "./setup-dom";
import { Badge, PaymentStatusBadge, PhaseStatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, FormErrorsProvider, useFormErrors, validateForm } from "@/components/ui/form";
import { ConfirmProvider, useConfirm, type ConfirmOptions } from "@/components/ui/confirm-dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Pagination } from "@/components/ui/data-table";
import { SearchInput } from "@/components/ui/url-controls";

describe("status badges", () => {
  it("always render readable text, not just color", () => {
    render(<><PhaseStatusBadge status="ON_HOLD" /><PaymentStatusBadge status="PARTIALLY_PAID" /><Badge tone="danger">Over budget</Badge></>);
    expect(screen.getByText("On hold")).toBeInTheDocument();
    expect(screen.getByText("Partly paid")).toBeInTheDocument();
    expect(screen.getByText("Over budget")).toBeInTheDocument();
  });
});

describe("EmptyState", () => {
  it("distinguishes no data from no results and renders the recovery action", () => {
    render(<EmptyState variant="no-results" title="No materials match your filters" action={<button>Clear filters</button>} />);
    expect(screen.getByText("No materials match your filters")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clear filters" })).toBeInTheDocument();
  });
});

describe("form fields and validation", () => {
  function ServerErrors() {
    const { setErrors } = useFormErrors();
    return <button type="button" onClick={() => setErrors({ quantity: "Must be greater than zero." })}>simulate server error</button>;
  }
  it("shows server errors beside the field with accessible wiring, and clears them on input", () => {
    render(<FormErrorsProvider><form><Field label="Quantity" name="quantity" required><input name="quantity" /></Field><ServerErrors /></form></FormErrorsProvider>);
    const input = screen.getByLabelText(/Quantity/);
    expect(input).not.toHaveAttribute("aria-invalid");
    fireEvent.click(screen.getByText("simulate server error"));
    expect(input).toHaveAttribute("aria-invalid", "true");
    const error = screen.getByRole("alert");
    expect(error).toHaveTextContent("Must be greater than zero.");
    expect(input.getAttribute("aria-describedby")).toContain(error.id);
    fireEvent.input(input, { target: { value: "5" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it("marks required fields visibly and for screen readers", () => {
    render(<Field label="Material name" name="material" required><input name="material" /></Field>);
    expect(screen.getByText("(required)")).toHaveClass("sr-only");
  });
  it("validateForm reports readable messages per field", () => {
    const form = document.createElement("form");
    form.innerHTML = `<input name="material" required /><input name="quantity" type="number" min="0.0001" value="0" /><select name="phaseId" required><option value="">Select</option></select>`;
    expect(validateForm(form)).toEqual({ material: "This field is required.", quantity: "Must be greater than zero.", phaseId: "Please select an option." });
  });
});

describe("ConfirmDialog", () => {
  function Trigger({ options, onResult }: { options: ConfirmOptions; onResult: (v: boolean) => void }) {
    const confirm = useConfirm();
    return <button onClick={async () => onResult(await confirm(options))}>open</button>;
  }
  it("names the record and resolves false on cancel", async () => {
    const onResult = vi.fn();
    render(<ConfirmProvider><Trigger options={{ title: "Delete material?", description: "Delete Cement", tone: "danger", confirmLabel: "Delete" }} onResult={onResult} /></ConfirmProvider>);
    fireEvent.click(screen.getByText("open"));
    expect(await screen.findByText("Delete material?")).toBeInTheDocument();
    expect(screen.getByText("Delete Cement")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(onResult).toHaveBeenCalledWith(false));
  });
  it("shows a pending state and ignores duplicate confirmation clicks", async () => {
    let finish!: () => void;
    const onConfirm = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
    const onResult = vi.fn();
    render(<ConfirmProvider><Trigger options={{ title: "Delete?", confirmLabel: "Delete", pendingLabel: "Deleting…", onConfirm }} onResult={onResult} /></ConfirmProvider>);
    fireEvent.click(screen.getByText("open"));
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    const pending = await screen.findByRole("button", { name: "Deleting…" });
    expect(pending).toBeDisabled();
    fireEvent.click(pending);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    await waitFor(() => expect(onResult).toHaveBeenCalledWith(true));
  });
});

describe("DropdownMenu", () => {
  it("opens with the keyboard, focuses the first item, and closes on Escape", async () => {
    const onDelete = vi.fn();
    render(<DropdownMenu label="Actions for Cement" items={[{ type: "link", label: "Edit", href: "/materials/1/edit" }, { type: "button", label: "Delete", onSelect: onDelete, tone: "danger" }]} />);
    const trigger = screen.getByRole("button", { name: "Actions for Cement" });
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(screen.getByRole("menuitem", { name: "Edit" })).toHaveFocus());
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
  it("runs the selected action", () => {
    const onDelete = vi.fn();
    render(<DropdownMenu label="Actions" items={[{ type: "button", label: "Delete", onSelect: onDelete }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledOnce();
  });
});

describe("Pagination", () => {
  it("marks the current page and links neighbours, preserving filters", () => {
    render(<Pagination pathname="/materials" params={{ q: "sand", page: "2" }} page={2} pageCount={3} from={11} to={20} total={25} noun="materials" />);
    expect(screen.getByText("2", { selector: "[aria-current=page]" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Next page" })).toHaveAttribute("href", "/materials?q=sand&page=3");
    expect(screen.getByRole("link", { name: "Previous page" })).toHaveAttribute("href", "/materials?q=sand");
    expect(screen.getByText(/Showing/)).toHaveTextContent("Showing 11–20 of 25 materials");
  });
});

describe("SearchInput", () => {
  beforeEach(() => { vi.useFakeTimers(); router.replace.mockClear(); });
  it("debounces typing into a single URL update and resets to page 1", () => {
    render(<SearchInput params={{ page: "3", phase: "p1" }} label="Search materials" placeholder="Search" />);
    const input = screen.getByLabelText("Search materials");
    fireEvent.change(input, { target: { value: "c" } });
    fireEvent.change(input, { target: { value: "ce" } });
    fireEvent.change(input, { target: { value: "cement" } });
    expect(router.replace).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(400); });
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith("/materials?phase=p1&q=cement", { scroll: false });
    vi.useRealTimers();
  });
});
