// Year-end "Rewind": turns one person's bills into the facts the story shows.
// Pure: no database and no clock of its own, so every rule here is unit-tested.
// Every number is something the ledger really holds. If a fact is missing the
// field is null or empty and the story leaves that slide out.

export const MIN_BILLS = 5; // below this there isn't enough year to tell
export const DEFAULT_TZ = "Asia/Kolkata";
const DAY = 86_400_000;

const id = (v) => String(v?._id || v || "");
const to2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
export const isSettlementRow = (e) =>
  !!e.isSettlement || String(e.description || "").toLowerCase().startsWith("settlement");

export const safeTimeZone = (tz) => {
  if (typeof tz !== "string" || !tz || tz.length > 64) return DEFAULT_TZ;
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TZ;
  }
};

// YYYY-MM-DD in the person's own time zone, so 31 Dec 11pm stays in December.
const dayKeyer = (tz) => {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
  return (d) => f.format(new Date(d));
};

// Which year a visitor means today, and whether Rewind is on: 10 December
// up to and including 1 January, in their own time zone. The website and app hide it otherwise.
export const rewindWindow = (now, tz) => {
  const [y, m, d] = dayKeyer(tz)(now).split("-").map(Number);
  const open = (m === 12 && d >= 10) || (m === 1 && d === 1);
  return { year: m <= 2 ? y - 1 : y, open, currentYear: y };
};

const CATEGORY_LABEL = {
  food: "Food", travel: "Travel", stay: "Stays", shopping: "Shopping", bills: "Bills", rent: "Rent",
  groceries: "Groceries", utilities: "Utilities", household: "Home", activities: "Fun", fuel: "Fuel",
  client: "Clients", supplies: "Supplies", entertainment: "Fun", housing: "Rent",
};

// "Goa Trip 2026" -> "Goa". Groups have no destination field, so the name is
// the only source; if nothing is left, the name is used as it is.
export const placeFromGroupName = (name) => {
  const full = String(name || "").replace(/\s+/g, " ").trim();
  const short = full
    .replace(/\b(trip|tour|vacation|holiday|holidays|getaway|travel|with|friends|family|gang|squad|boys|girls|the|to|our)\b/gi, " ")
    .replace(/\b(19|20)\d{2}\b|['’]\d{2}\b/g, " ")
    .replace(/[^\p{L}\p{M}\p{N}\s&'-]/gu, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s&'-]+|[\s&'-]+$/g, "");
  return (short || full || "Trip").slice(0, 24).trim();
};

const roundTo100 = (rows) => {
  // Largest remainder: the slices on the plate always add up to exactly 100.
  const total = rows.reduce((s, r) => s + r.value, 0);
  const out = rows.map((r) => ({ ...r, pct: Math.floor((r.value / total) * 100), rest: ((r.value / total) * 100) % 1 }));
  let left = 100 - out.reduce((s, r) => s + r.pct, 0);
  [...out].sort((a, b) => b.rest - a.rest).forEach((r) => { if (left-- > 0) r.pct += 1; });
  return out;
};

const pickTitle = ({ trips, tripPaidPct, paidPct, topCategory, payments, groups }) => {
  if (trips > 0 && tripPaidPct >= 50) return "trip_captain";
  if (paidPct >= 50) return "bill_boss";
  if (payments >= 10) return "quick_settler";
  if (topCategory === "Food") return "chief_foodie";
  if (groups >= 5) return "group_glue";
  return "good_sport";
};

/**
 * @param expenses bills and settle-ups of this person (lean rows)
 * @param groups   the groups those rows belong to
 * @param names    Map of userId -> name, without anyone who should not be shown
 */
export function buildYearReview({ userId, name, year, now = new Date(), tz = DEFAULT_TZ, expenses, groups, names }) {
  const me = id(userId);
  const dayOf = dayKeyer(tz);
  const groupById = new Map(groups.map((g) => [id(g), g]));
  const currencyOf = (e) => groupById.get(id(e.groupId))?.settings?.currency || "INR";

  const rows = expenses
    .map((e) => ({ e, day: dayOf(e.date) }))
    .filter((r) => Number(r.day.slice(0, 4)) === year && new Date(r.e.date) <= now);
  const bills = rows.filter((r) => !isSettlementRow(r.e));
  const payments = rows.filter((r) => isSettlementRow(r.e) && id(r.e.paidBy) === me);

  const window = rewindWindow(now, tz);
  const base = {
    year, open: window.open && window.year === year,
    name: String(name || "").trim().split(/\s+/)[0] || "", bills: bills.length,
  };
  if (bills.length < MIN_BILLS) return { ...base, eligible: false, minBills: MIN_BILLS };

  const months = Array(12).fill(0);
  const days = new Set(), friends = new Set(), groupIds = new Set();
  const share = {}, billsIn = {}, category = {};
  let paidByMe = 0;

  const shareOf = (e) => {
    const mine = (e.splits || []).find((s) => id(s.userId) === me);
    if (mine) return Number(mine.share) || 0;
    if (e.splits?.length) return 0; // paid for others only
    const people = (e.participants || []).map(id); // old rows without splits
    return people.includes(me) ? e.amount / people.length : 0;
  };

  for (const { e, day } of bills) {
    const cur = currencyOf(e), part = shareOf(e);
    months[Number(day.slice(5, 7)) - 1] += 1;
    days.add(day);
    groupIds.add(id(e.groupId));
    share[cur] = (share[cur] || 0) + part;
    billsIn[cur] = (billsIn[cur] || 0) + 1;
    if (id(e.paidBy) === me) paidByMe += 1;
    for (const p of [id(e.paidBy), ...(e.splits || []).map((s) => id(s.userId)), ...(e.participants || []).map(id)]) if (p && p !== me) friends.add(p);
    const label = CATEGORY_LABEL[String(e.category || "").toLowerCase()] || "Other";
    ((category[cur] ||= {})[label] ||= { value: 0 }).value += part;
  }
  // Amounts in different currencies are never added together: the story is told
  // in the one used most, and says how many others there were.
  const currency = Object.keys(billsIn).sort((a, b) => billsIn[b] - billsIn[a] || share[b] - share[a])[0];

  // Busiest month, and the group behind most of it
  const topIndex = months.indexOf(Math.max(...months));
  const inTop = {};
  for (const { e, day } of bills) if (Number(day.slice(5, 7)) - 1 === topIndex) inTop[id(e.groupId)] = (inTop[id(e.groupId)] || 0) + 1;
  const [topGroupId, topGroupBills] = Object.entries(inTop).sort((a, b) => b[1] - a[1])[0];
  const topGroup = groupById.get(topGroupId);

  // Trips
  const trips = [];
  let tripBills = 0, tripPaid = 0;
  for (const g of groups) {
    if (g.groupType !== "trip") continue;
    const mine = bills.filter((r) => id(r.e.groupId) === id(g));
    if (!mine.length) continue;
    tripBills += mine.length;
    tripPaid += mine.filter((r) => id(r.e.paidBy) === me).length;
    const sorted = mine.map((r) => r.day).sort();
    let from = sorted[0], to = sorted[sorted.length - 1];
    if (g.trip?.startDate && g.trip?.endDate) {
      const s = dayOf(g.trip.startDate), f = dayOf(g.trip.endDate);
      if (s <= f && Number(s.slice(0, 4)) === year) [from, to] = [s, f];
    }
    const length = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
    trips.push({ place: placeFromGroupName(g.name), month: Number(from.slice(5, 7)) - 1, days: Math.min(length, 366), bills: mine.length, from });
  }
  trips.sort((a, b) => a.from.localeCompare(b.from));
  const shown = [...trips].sort((a, b) => b.bills - a.bills).slice(0, 4).sort((a, b) => a.from.localeCompare(b.from));

  // Who they paid back the most, in that same one currency
  const paidTo = {};
  for (const { e } of payments) {
    const to = id(e.splits?.[0]?.userId || e.participants?.[0]);
    if (!to || to === me || !names.get(to) || currencyOf(e) !== currency) continue;
    const p = (paidTo[to] ||= { name: names.get(to).trim().split(/\s+/)[0], amount: 0, count: 0 });
    p.amount += e.amount;
    p.count += 1;
  }
  const payees = Object.values(paidTo).sort((a, b) => b.amount - a.amount).slice(0, 3).map((p) => ({ ...p, amount: to2(p.amount) }));

  // What it went on: the top three and everything else
  const slices = Object.entries(category[currency]).map(([label, c]) => ({ label, value: c.value })).filter((c) => c.value > 0).sort((a, b) => b.value - a.value);
  let categories = [];
  if (slices.length && slices[0].label !== "Other") {
    const named = slices.filter((c) => c.label !== "Other").slice(0, 3);
    const rest = slices.filter((c) => !named.includes(c)).reduce((s, c) => s + c.value, 0);
    categories = roundTo100([...named, ...(rest > 0 ? [{ label: "Other", value: rest }] : [])])
      .filter((c) => c.pct > 0).map(({ label, pct: p }) => ({ label, pct: p }));
  }

  const yearStart = Date.UTC(year, 0, 1), yearEnd = Date.UTC(year + 1, 0, 1);
  const hours = (Math.min(now.getTime(), yearEnd) - yearStart) / 3_600_000;
  const paidPct = pct(paidByMe, bills.length), tripPaidPct = pct(tripPaid, tripBills);

  return {
    ...base,
    eligible: true,
    currency,
    otherCurrencies: Object.keys(billsIn).length - 1,
    share: to2(share[currency]),
    groups: groupIds.size,
    friends: friends.size,
    days: days.size,
    everyHours: Math.max(1, Math.round(hours / bills.length)),
    months,
    topMonth: { index: topIndex, bills: months[topIndex], group: topGroup ? { name: placeFromGroupName(topGroup.name), bills: topGroupBills } : null },
    trips: shown.map(({ place, month, days: d }) => ({ place, month, days: d })),
    tripCount: trips.length,
    tripDays: trips.reduce((s, t) => s + t.days, 0),
    tripPaidPct,
    paidPct,
    payees,
    payments: payments.length,
    categories,
    title: pickTitle({ trips: trips.length, tripPaidPct, paidPct, topCategory: categories[0]?.label, payments: payments.length, groups: groupIds.size }),
  };
}
