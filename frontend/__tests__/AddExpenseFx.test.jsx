import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AddExpenseModal from "@/components/AddExpenseModal";

jest.mock("@/lib/api", () => ({ api: { post: jest.fn() } }));
jest.mock("@/lib/toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
import { api } from "@/lib/api";

const trip = (settings = {}) => ({
  _id: "g1", name: "Thailand", groupType: "trip", members: [{ _id: "m1" }, { _id: "m2" }],
  settings: { currency: "INR", tripTimezone: "Asia/Bangkok", ...settings },
});
const quote = (over = {}) => ({
  quoteId: "q1", originalAmount: "1200.00", originalCurrency: "THB", groupAmount: "3000.00", groupCurrency: "INR",
  rate: "2.5", source: "frankfurter", requestedDate: "2026-11-29", effectiveDate: "2026-11-27", rateAgeDays: 2,
  needsConfirmation: false, ...over,
});

beforeEach(() => { jest.resetAllMocks(); localStorage.clear(); });

const fill = async (user) => {
  await user.type(screen.getByLabelText("Description"), "Dinner");
  await user.type(screen.getByLabelText("Amount"), "1200");
};

test("same currency: plain amount, no FX calls", async () => {
  const user = userEvent.setup();
  api.post.mockResolvedValue({ data: {} });
  const onSuccess = jest.fn();
  render(<AddExpenseModal group={trip()} meId="m1" onClose={jest.fn()} onSuccess={onSuccess} />);
  await fill(user);
  await user.click(screen.getByRole("button", { name: /add expense/i }));
  await waitFor(() => expect(onSuccess).toHaveBeenCalled());
  expect(api.post).toHaveBeenCalledTimes(1);
  expect(api.post.mock.calls[0][0]).toBe("/expenses");
  expect(api.post.mock.calls[0][1]).toMatchObject({ amount: 1200 });
  expect(api.post.mock.calls[0][1].fx).toBeUndefined();
});

test("default expense currency: previews, then posts the quote and remembers THB", async () => {
  const user = userEvent.setup();
  api.post.mockImplementation((url) => Promise.resolve({ data: url.includes("/fx/quote") ? quote() : {} }));
  const onSuccess = jest.fn();
  render(<AddExpenseModal group={trip({ defaultExpenseCurrency: "THB" })} meId="m1" onClose={jest.fn()} onSuccess={onSuccess} />);
  expect(screen.getByLabelText("Currency paid in")).toHaveValue("THB");
  await fill(user);
  expect(await screen.findByText(/THB 1,200.00 ≈ INR 3,000.00/)).toBeInTheDocument();
  expect(screen.getByText(/latest published before/)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: /add inr 3,000.00/i }));
  await waitFor(() => expect(onSuccess).toHaveBeenCalled());
  const body = api.post.mock.calls.find(([u]) => u === "/expenses")[1];
  expect(body.fx).toMatchObject({ quoteId: "q1", amount: "1200", currency: "THB" });
  expect(body.amount).toBeUndefined();
  expect(localStorage.getItem("splitease:fx:last:g1:m1")).toBe("THB");
});

test("an expired quote is re-previewed, never saved silently", async () => {
  const user = userEvent.setup();
  let posts = 0;
  api.post.mockImplementation((url) => {
    if (url.includes("/fx/quote")) return Promise.resolve({ data: quote({ quoteId: `q${posts + 1}` }) });
    posts += 1;
    return Promise.reject({ response: { status: 409, data: { code: "QUOTE_EXPIRED", message: "That rate preview expired." } } });
  });
  const onSuccess = jest.fn();
  render(<AddExpenseModal group={trip({ defaultExpenseCurrency: "THB" })} meId="m1" onClose={jest.fn()} onSuccess={onSuccess} />);
  await fill(user);
  await screen.findByText(/≈ INR 3,000.00/);
  await user.click(screen.getByRole("button", { name: /add inr/i }));
  expect(await screen.findByText("That rate preview expired.")).toBeInTheDocument();
  expect(posts).toBe(1);
  expect(onSuccess).not.toHaveBeenCalled();
});

test("provider down offers the amount charged instead", async () => {
  const user = userEvent.setup();
  api.post.mockImplementation((url, body) => url.includes("/fx/quote") && !body.override
    ? Promise.reject({ response: { status: 503, data: { code: "FX_PROVIDER_DOWN", message: "Exchange rates are unavailable right now." } } })
    : Promise.resolve({ data: quote({ source: "actual_debit", groupAmount: "3048.00", rate: "2.54" }) }));
  render(<AddExpenseModal group={trip({ defaultExpenseCurrency: "THB" })} meId="m1" onClose={jest.fn()} onSuccess={jest.fn()} />);
  await fill(user);
  await screen.findByText(/unavailable right now/);
  const buttons = screen.getAllByRole("button", { name: /use amount charged/i });
  await user.click(buttons[buttons.length - 1]);
  await user.type(screen.getByLabelText(/card statement/i), "3048");
  expect(await screen.findByText(/≈ INR 3,048.00/)).toBeInTheDocument();
  const last = api.post.mock.calls[api.post.mock.calls.length - 1][1];
  expect(last.override).toEqual({ type: "actual_debit", groupAmount: "3048" });
});

test("JPY rejects decimals", async () => {
  const user = userEvent.setup();
  render(<AddExpenseModal group={trip({ defaultExpenseCurrency: "JPY" })} meId="m1" onClose={jest.fn()} onSuccess={jest.fn()} />);
  await user.type(screen.getByLabelText("Description"), "Sushi");
  await user.type(screen.getByLabelText("Amount"), "100.5");
  await user.click(screen.getByRole("button", { name: /add expense/i }));
  expect(await screen.findByText("JPY has no decimals.")).toBeInTheDocument();
  expect(api.post).not.toHaveBeenCalled();
});
