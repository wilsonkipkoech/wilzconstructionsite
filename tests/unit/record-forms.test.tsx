// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { router } from "./setup-dom";

const actions = vi.hoisted(() => ({
  createMaterialAction: vi.fn(),
  updateMaterialAction: vi.fn(),
  createExpenseAction: vi.fn(),
  updateExpenseAction: vi.fn(),
  recordPaymentAction: vi.fn(),
  updateProgressAction: vi.fn(),
  markAsPaidAction: vi.fn(),
  createSupplierAction: vi.fn(),
  updateSupplierAction: vi.fn(),
  updatePaymentAction: vi.fn(),
}));
vi.mock("@/app/actions", () => actions);

import { MaterialForm, ExpenseForm, RowActions, PaymentForm, PaymentEditForm, SupplierForm } from "@/components/transaction-form";
import { ToastProvider } from "@/components/toast";
import { ConfirmProvider } from "@/components/ui/confirm-dialog";

const phases = [{ id: "p1", name: "Foundation", status: "IN_PROGRESS" }, { id: "p2", name: "Walling", status: "NOT_STARTED" }];
const wrap = (ui: React.ReactNode) => render(<ToastProvider><ConfirmProvider>{ui}</ConfirmProvider></ToastProvider>);

beforeEach(() => { Object.values(actions).forEach(a => a.mockReset()); router.refresh.mockClear(); router.push.mockClear(); });

describe("MaterialForm", () => {
  it("defaults the phase to the one in progress and auto-calculates the total", () => {
    wrap(<MaterialForm phases={phases} suppliers={[]} threshold="100000" />);
    expect(screen.getByLabelText(/^Phase/)).toHaveValue("p1");
    fireEvent.change(screen.getByLabelText(/^Quantity/), { target: { value: "12" } });
    fireEvent.change(screen.getByLabelText(/^Unit cost/), { target: { value: "750.5" } });
    expect(screen.getByLabelText(/^Total cost/)).toHaveTextContent(/9,006\.00/);
    expect(screen.queryByLabelText(/initial/i)).not.toBeInTheDocument();
  });

  it("blocks submission and shows inline errors for missing fields", async () => {
    wrap(<MaterialForm phases={phases} suppliers={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Add material" }));
    // Material name, quantity and unit cost are all empty, so each gets its own inline message.
    expect(await screen.findAllByText("This field is required.", { selector: "p" })).toHaveLength(3);
    expect(screen.getByText("Please fix the highlighted fields.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Material name/)).toHaveAttribute("aria-invalid", "true");
    expect(actions.createMaterialAction).not.toHaveBeenCalled();
  });

  it("defaults to Unpaid and sends PAID when the material was already paid for", async () => {
    actions.createMaterialAction.mockResolvedValue({ ok: true, redirectTo: "/materials?success=added" });
    wrap(<MaterialForm phases={phases} suppliers={[]} />);
    expect(screen.getByRole("radio", { name: /Unpaid/ })).toBeChecked();
    fireEvent.change(screen.getByLabelText(/^Material name/), { target: { value: "Cement" } });
    fireEvent.change(screen.getByLabelText(/^Quantity/), { target: { value: "26" } });
    fireEvent.change(screen.getByLabelText(/^Unit cost/), { target: { value: "1500" } });
    fireEvent.click(screen.getByRole("radio", { name: /^Paid/ }));
    expect(screen.getByText(/full total/)).toHaveTextContent("39,000.00");
    fireEvent.click(screen.getByRole("button", { name: "Add material" }));
    await waitFor(() => expect(actions.createMaterialAction).toHaveBeenCalledTimes(1));
    expect((actions.createMaterialAction.mock.calls[0][0] as FormData).get("paymentStatus")).toBe("PAID");
  });

  it("shows a fully paid material's status instead of the choice when editing", () => {
    wrap(<MaterialForm phases={phases} suppliers={[]} initial={{ id: "m1", version: 1, material: "Sand", phaseId: "p1", supplierId: null, quantity: "2", unit: "Tonnes", unitCost: "100.00", notes: null, date: "2026-11-02", paymentStatus: "PAID", paid: "200.00" }} />);
    expect(screen.queryByRole("radio", { name: /^Paid/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Fully paid/)).toBeInTheDocument();
  });

  it("maps server validation errors back to the matching field", async () => {
    actions.createMaterialAction.mockResolvedValue({ error: "Please fix the highlighted fields.", fieldErrors: { phaseId: "Select a valid construction phase." } });
    wrap(<MaterialForm phases={phases} suppliers={[]} />);
    fireEvent.change(screen.getByLabelText(/^Material name/), { target: { value: "Cement" } });
    fireEvent.change(screen.getByLabelText(/^Quantity/), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText(/^Unit cost/), { target: { value: "700" } });
    fireEvent.click(screen.getByRole("button", { name: "Add material" }));
    await waitFor(() => expect(actions.createMaterialAction).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("Select a valid construction phase.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Phase/)).toHaveAttribute("aria-invalid", "true");
    const sent = actions.createMaterialAction.mock.calls[0][0] as FormData;
    expect(sent.get("material")).toBe("Cement");
    expect(sent.has("initialPaid")).toBe(false);
  });

  it("navigates back to the table after a successful save without showing an error", async () => {
    actions.createMaterialAction.mockResolvedValue({ ok: true, redirectTo: "/materials?success=added" });
    wrap(<MaterialForm phases={phases} suppliers={[]} />);
    fireEvent.change(screen.getByLabelText(/^Material name/), { target: { value: "Cement" } });
    fireEvent.change(screen.getByLabelText(/^Quantity/), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText(/^Unit cost/), { target: { value: "700" } });
    fireEvent.click(screen.getByRole("button", { name: "Add material" }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/materials?success=added"));
    expect(screen.queryByText(/Something went wrong/)).not.toBeInTheDocument();
  });

  it("asks for confirmation on high-value totals and only submits once confirmed", async () => {
    actions.createMaterialAction.mockResolvedValue(undefined);
    wrap(<MaterialForm phases={phases} suppliers={[]} threshold="1000" />);
    fireEvent.change(screen.getByLabelText(/^Material name/), { target: { value: "Steel" } });
    fireEvent.change(screen.getByLabelText(/^Quantity/), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText(/^Unit cost/), { target: { value: "500" } });
    fireEvent.click(screen.getByRole("button", { name: "Add material" }));
    expect(await screen.findByText("Confirm high-value transaction")).toBeInTheDocument();
    expect(actions.createMaterialAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm and save" }));
    await waitFor(() => expect(actions.createMaterialAction).toHaveBeenCalledTimes(1));
    expect((actions.createMaterialAction.mock.calls[0][0] as FormData).get("confirmed")).toBe("yes");
  });

  it("loads existing values on edit and offers cancel back to the list", () => {
    wrap(<MaterialForm phases={phases} suppliers={[{ id: "s1", name: "Mjengo" }]} initial={{ id: "m1", version: 3, material: "Sand", phaseId: "p2", supplierId: "s1", quantity: "4", unit: "Tonnes", unitCost: "2500.00", notes: "Wet", date: "2026-11-02", paymentStatus: "UNPAID", paid: "0.00" }} />);
    expect(screen.getByLabelText(/^Material name/)).toHaveValue("Sand");
    expect(screen.getByLabelText(/^Phase/)).toHaveValue("p2");
    expect(screen.getByLabelText(/^Notes/)).toHaveValue("Wet");
    expect(screen.getByLabelText(/^Date/)).toHaveValue("2026-11-02");
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute("href", "/materials");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
  });
});

describe("ExpenseForm", () => {
  it("records only the cost (no initial payment) and shows failures as a notification", async () => {
    actions.createExpenseAction.mockResolvedValue({ error: "Could not save the expense. Please try again." });
    wrap(<ExpenseForm phases={phases} />);
    expect(screen.queryByLabelText(/initial/i)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Description/), { target: { value: "Masons" } });
    fireEvent.change(screen.getByLabelText(/^Cost/), { target: { value: "8000" } });
    fireEvent.click(screen.getByRole("button", { name: "Add expense" }));
    expect(await screen.findByText("Could not save the expense. Please try again.")).toBeInTheDocument();
  });
});

describe("RowActions delete", () => {
  it("requires confirmation, calls delete once, then notifies and refreshes", async () => {
    const onDelete = vi.fn().mockResolvedValue({ ok: true, message: '"Cement" was deleted.' });
    wrap(<RowActions kind="material" name="Cement" editHref="/materials/1/edit" onDelete={onDelete} />);
    fireEvent.click(screen.getByRole("button", { name: "Actions for Cement" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(await screen.findByText("Delete material?")).toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('"Cement" was deleted.')).toBeInTheDocument();
    expect(router.refresh).toHaveBeenCalled();
  });
});

describe("RowActions mark as paid", () => {
  it("only offers the action when a balance is due, and confirms before settling", async () => {
    const onMarkPaid = vi.fn().mockResolvedValue({ ok: true, message: '"Cement" marked as paid.' });
    const { unmount } = wrap(<RowActions kind="material" name="Cement" editHref="/m/1/edit" onDelete={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Actions for Cement" }));
    expect(screen.queryByRole("menuitem", { name: "Mark as paid" })).not.toBeInTheDocument();
    unmount();
    wrap(<RowActions kind="material" name="Cement" editHref="/m/1/edit" onDelete={vi.fn()} onMarkPaid={onMarkPaid} due="Ksh 39,000.00" />);
    fireEvent.click(screen.getByRole("button", { name: "Actions for Cement" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Mark as paid" }));
    expect(await screen.findByText("Ksh 39,000.00")).toBeInTheDocument();
    expect(onMarkPaid).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Mark as paid" }));
    await waitFor(() => expect(onMarkPaid).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('"Cement" marked as paid.')).toBeInTheDocument();
  });
});

describe("PaymentForm (record payment page)", () => {
  const materials = [{ id: "m1", label: "Timber", total: "19602.00", outstanding: "9602.00" }];
  it("preselects the target from the link, blocks overpayment inline, then submits once with an idempotency key", async () => {
    actions.recordPaymentAction.mockResolvedValue({ ok: true, redirectTo: "/payments?success=paid" });
    wrap(<PaymentForm materials={materials} expenses={[]} defaultType="material" defaultTargetId="m1" />);
    expect(screen.getByLabelText(/^Transaction/)).toHaveValue("m1");
    fireEvent.change(screen.getByLabelText(/^Amount/), { target: { value: "10000" } });
    fireEvent.click(screen.getByRole("button", { name: "Record payment" }));
    expect(await screen.findByText(/Cannot exceed the outstanding/)).toBeInTheDocument();
    expect(actions.recordPaymentAction).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/^Amount/), { target: { value: "5000" } });
    expect(screen.getByText(/Balance after/).nextElementSibling).toHaveTextContent("4,602.00");
    fireEvent.click(screen.getByRole("button", { name: "Record payment" }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/payments?success=paid"));
    const sent = actions.recordPaymentAction.mock.calls[0][0] as FormData;
    expect(sent.get("targetId")).toBe("m1");
    expect(String(sent.get("idempotencyKey"))).toMatch(/^[\w-]{10,}$/);
  });
  it("has a cancel link back to the payments table", () => {
    wrap(<PaymentForm materials={materials} expenses={[]} />);
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute("href", "/payments");
  });
});

describe("PaymentEditForm", () => {
  it("loads the payment and enforces the maximum amount", async () => {
    wrap(<PaymentEditForm initial={{ kind: "material", id: "p1", label: "Timber", date: "2026-12-01", amount: "5000.00", reference: "QWE123", cost: "19602.00", maxAmount: "19602.00" }} />);
    expect(screen.getByLabelText(/^Reference/)).toHaveValue("QWE123");
    fireEvent.change(screen.getByLabelText(/^Amount/), { target: { value: "20000" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText(/Cannot exceed/)).toBeInTheDocument();
    expect(actions.updatePaymentAction).not.toHaveBeenCalled();
  });
});

describe("SupplierForm", () => {
  it("requires a name, then saves and returns to the suppliers table", async () => {
    actions.createSupplierAction.mockResolvedValue({ ok: true, redirectTo: "/suppliers?success=added" });
    wrap(<SupplierForm />);
    fireEvent.click(screen.getByRole("button", { name: "Add supplier" }));
    expect(await screen.findByText("This field is required.", { selector: "p" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Business name/), { target: { value: "Mjengo Hardware" } });
    fireEvent.click(screen.getByRole("button", { name: "Add supplier" }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/suppliers?success=added"));
  });
  it("prefills when editing and calls the update action", async () => {
    actions.updateSupplierAction.mockResolvedValue({ ok: true, redirectTo: "/suppliers?success=updated" });
    wrap(<SupplierForm initial={{ id: "s1", name: "Mjengo", contact: "Wanjiru", phone: null, notes: null }} />);
    expect(screen.getByLabelText(/^Contact person/)).toHaveValue("Wanjiru");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(actions.updateSupplierAction).toHaveBeenCalledTimes(1));
    expect((actions.updateSupplierAction.mock.calls[0][0] as FormData).get("id")).toBe("s1");
  });
});

describe("RowActions archive", () => {
  it("confirms before archiving", async () => {
    const run = vi.fn().mockResolvedValue({ ok: true, message: '"Mjengo" archived.' });
    wrap(<RowActions kind="supplier" name="Mjengo" editHref="/suppliers/s1/edit" onDelete={vi.fn()} onToggleArchive={{ label: "Archive", run }} />);
    fireEvent.click(screen.getByRole("button", { name: "Actions for Mjengo" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Archive" }));
    expect(await screen.findByText("Archive supplier?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('"Mjengo" archived.')).toBeInTheDocument();
  });
});
