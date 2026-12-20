import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EditExpenseModal from "@/components/group/EditExpenseModal";
import { canChangeExpense } from "@/lib/expenseEdit";

jest.mock("@/lib/api", () => ({ api: { patch: jest.fn(), delete: jest.fn() } }));
jest.mock("@/lib/toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
import { api } from "@/lib/api";

const group = { _id: "g1", groupType: "trip", settings: { currency: "INR" } };
const expense = { _id: "e1", description: "Dinner", amount: 9000, category: "food", splitType: "equal", paidBy: { _id: "me" } };
const open = (over = {}) => {
  const onClose = jest.fn(); const onSaved = jest.fn();
  render(<EditExpenseModal expense={{ ...expense, ...over }} group={group} currency="INR" onClose={onClose} onSaved={onSaved} />);
  return { user: userEvent.setup(), onClose, onSaved };
};
const retype = async (user, name, value) => { const el = screen.getByLabelText(name); await user.clear(el); if (value) await user.type(el, value); };
const click = (user, name) => user.click(screen.getByRole("button", { name }));

beforeEach(() => { jest.resetAllMocks(); api.patch.mockImplementation(async (_u, body) => ({ data: body })); api.delete.mockResolvedValue({ data: {} }); });

test("fixes a mistyped amount and sends only that", async () => {
  const { user, onClose, onSaved } = open();
  await retype(user, /Amount/, "900");
  expect(screen.getByText(/Everyone's share and balance will change/)).toBeInTheDocument();
  await click(user, "Save");
  expect(screen.getByText(/Are you sure\? .*9,000.00 will change to .*900.00/)).toBeInTheDocument();
  expect(api.patch).not.toHaveBeenCalled();
  await click(user, "Yes, save");
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(api.patch).toHaveBeenCalledWith("/expenses/e1", { amount: "900" });
  expect(onSaved).toHaveBeenCalled();
});

test("a foreign bill is edited in its own currency", async () => {
  const { user } = open({ amount: 30000, fx: { originalCurrency: "THB", groupCurrency: "INR", originalAmountMinor: "1200000", originalMinorUnit: 2, rate: "2.5" } });
  expect(screen.getByLabelText("Amount (THB)")).toHaveValue("12000");
  await retype(user, /Amount/, "1200");
  await click(user, "Save");
  await click(user, "Yes, save");
  await waitFor(() => expect(api.patch).toHaveBeenCalledWith("/expenses/e1", { originalAmount: "1200" }));
});

test("bad or unchanged input sends nothing; a refusal stays on the form", async () => {
  const { user, onClose } = open();
  await retype(user, /Amount/, "");
  await click(user, "Save");
  expect(screen.getByText("Enter the amount.")).toBeInTheDocument();
  expect(api.patch).not.toHaveBeenCalled();
  api.patch.mockRejectedValueOnce({ response: { status: 409, data: { field: "amount", message: "Someone left." } } });
  await retype(user, /Amount/, "900");
  await click(user, "Save");
  await click(user, "Yes, save");
  expect(await screen.findByText("Someone left.")).toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
  await retype(user, /Amount/, "9000");
  await click(user, "Save");
  expect(onClose).toHaveBeenCalled();
  expect(api.patch).toHaveBeenCalledTimes(1);
});

test("delete asks first", async () => {
  const { user, onClose } = open();
  await click(user, "Delete");
  expect(api.delete).not.toHaveBeenCalled();
  await click(user, "Yes, delete");
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(api.delete).toHaveBeenCalledWith("/expenses/e1");
});

test("only the payer, on a real bill, in an open group", () => {
  expect(canChangeExpense(expense, group, "me")).toBe(true);
  expect(canChangeExpense(expense, group, "other")).toBe(false);
  expect(canChangeExpense(expense, { ...group, isCompleted: true }, "me")).toBe(false);
  expect(canChangeExpense({ ...expense, isSettlement: true }, group, "me")).toBe(false);
});

test("an old server that ignores the amount is not reported as saved", async () => {
  const { user, onClose } = open();
  await retype(user, /Amount/, "900");
  api.patch.mockResolvedValueOnce({ data: { amount: 9000 } });
  await click(user, "Save");
  await click(user, "Yes, save");
  expect(await screen.findByText(/new amount wasn't saved/)).toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
});
