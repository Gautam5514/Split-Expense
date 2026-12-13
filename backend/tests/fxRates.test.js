// Exchange-rate service: primary/fallback providers, caching, and that no
// client-supplied value can reach the outbound URL.
import { jest } from "@jest/globals";

const { getRate, _clearFxCache } = await import("../utils/fxRates.js");

const ok = (body) => ({ ok: true, json: async () => body });
let fetchMock;

beforeEach(() => {
  _clearFxCache();
  fetchMock = jest.fn();
  global.fetch = fetchMock;
});

test("uses open.er-api.com and caches the base currency", async () => {
  fetchMock.mockResolvedValue(ok({ result: "success", rates: { INR: 83.5, EUR: 0.9 } }));
  expect((await getRate("USD", "INR")).rate).toBe(83.5);
  expect((await getRate("USD", "EUR")).rate).toBe(0.9);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0][0]).toBe("https://open.er-api.com/v6/latest/USD");
});

test("falls back to frankfurter when the primary fails", async () => {
  fetchMock
    .mockRejectedValueOnce(new Error("down"))
    .mockResolvedValueOnce(ok({ rates: { INR: 90.1 } }));
  const r = await getRate("EUR", "INR");
  expect(r.rate).toBe(90.1);
  expect(r.source).toBe("frankfurter.dev");
  expect(fetchMock.mock.calls[1][0]).toContain("api.frankfurter.dev");
});

test("same currency needs no network", async () => {
  expect((await getRate("INR", "INR")).rate).toBe(1);
  expect(fetchMock).not.toHaveBeenCalled();
});

test("unsupported / injected codes are rejected before any request", async () => {
  await expect(getRate("USD/../../evil", "INR")).rejects.toMatchObject({ status: 400 });
  await expect(getRate("XYZ", "INR")).rejects.toMatchObject({ status: 400 });
  expect(fetchMock).not.toHaveBeenCalled();
});

test("both providers down -> 503 with a manual-entry hint", async () => {
  fetchMock.mockRejectedValue(new Error("down"));
  await expect(getRate("GBP", "INR")).rejects.toMatchObject({ status: 503 });
});

// ── Frankfurter v2 date-based reference rates ─────────────────────────────
const { getReferenceRate, _clearRefCache, fxStats } = await import("../utils/fxRates.js");
const textRes = (status, body) => ({ ok: status < 400, status, text: async () => (typeof body === "string" ? body : JSON.stringify(body)) });

describe("getReferenceRate", () => {
  beforeEach(() => _clearRefCache());

  test("asks for the date, base=paid currency, quotes=group currency; keeps raw precision", async () => {
    fetchMock.mockResolvedValue(textRes(200, '[{"date":"2026-11-27","base":"THB","quote":"INR","rate":2.7306000000000001}]'));
    const r = await getReferenceRate("THB", "INR", "2026-11-29", { today: "2026-12-03" });
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.frankfurter.dev/v2/rates?date=2026-11-29&base=THB&quotes=INR");
    expect(r).toMatchObject({ rate: "2.7306000000000001", effectiveDate: "2026-11-27", provider: "frankfurter" });
  });

  test("caches per pair + date", async () => {
    fetchMock.mockResolvedValue(textRes(200, [{ date: "2026-11-29", base: "THB", quote: "INR", rate: 2.73 }]));
    await getReferenceRate("THB", "INR", "2026-11-29");
    await getReferenceRate("THB", "INR", "2026-11-29");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockResolvedValue(textRes(200, [{ date: "2026-11-28", base: "THB", quote: "INR", rate: 2.72 }]));
    expect((await getReferenceRate("THB", "INR", "2026-11-28")).rate).toBe("2.72");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("same currency is 1 with no request", async () => {
    expect(await getReferenceRate("INR", "INR", "2026-11-29")).toMatchObject({ rate: "1" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("no published rate (empty) -> FX_UNAVAILABLE; a later observation is never accepted", async () => {
    fetchMock.mockResolvedValue(textRes(200, []));
    await expect(getReferenceRate("THB", "INR", "2026-11-29")).rejects.toMatchObject({ code: "FX_UNAVAILABLE", status: 404 });
    fetchMock.mockResolvedValue(textRes(200, [{ date: "2026-11-30", base: "THB", quote: "INR", rate: 2.7 }]));
    await expect(getReferenceRate("THB", "INR", "2026-11-28")).rejects.toMatchObject({ code: "FX_UNAVAILABLE" });
  });

  test("timeouts are retried once, then FX_PROVIDER_DOWN", async () => {
    const before = fxStats.providerFailures;
    fetchMock.mockRejectedValue(new Error("timeout"));
    await expect(getReferenceRate("USD", "INR", "2026-11-29")).rejects.toMatchObject({ code: "FX_PROVIDER_DOWN", status: 503 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fxStats.providerFailures - before).toBe(2);
  });

  test("provider 422 -> FX_UNSUPPORTED; bad codes and dates never reach the URL", async () => {
    fetchMock.mockResolvedValue(textRes(422, { status: 422, message: "invalid currency" }));
    await expect(getReferenceRate("BTN", "INR", "2026-11-29")).rejects.toMatchObject({ code: "FX_UNSUPPORTED" });
    fetchMock.mockClear();
    await expect(getReferenceRate("THB&x=1", "INR", "2026-11-29")).rejects.toMatchObject({ code: "FX_UNSUPPORTED" });
    await expect(getReferenceRate("THB", "INR", "2026-11-29&evil")).rejects.toMatchObject({ code: "FX_BAD_DATE" });
    await expect(getReferenceRate("THB", "INR", "2026-02-30")).rejects.toMatchObject({ code: "FX_BAD_DATE" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
