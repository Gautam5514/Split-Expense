/**
 * Rules for expenses that were saved on a phone first and sent later (offline
 * sync). A request is one of these only when it carries a `clientId`; every
 * other request behaves exactly as before.
 *
 * The phone freezes what the user saw when tapping "Add": who is in the split,
 * the split type with its weights, the group currency and the time. The server
 * records exactly that, or refuses with a reason - it never quietly re-splits.
 */

const CLIENT_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

export const isValidClientId = (id) => typeof id === "string" && CLIENT_ID_RE.test(id);

const conflict = (status, code, message, extra = {}) => ({ status, body: { code, message, ...extra } });

/**
 * Why this offline expense can't be recorded as the user saw it, or null.
 * `splitMemberIds` is everyone the request wants in the split.
 */
export const offlineConflict = ({ group, userId, splitMemberIds, groupCurrency, fileUrl }) => {
  if (!group) return conflict(404, "GROUP_NOT_FOUND", "This group no longer exists.");
  const members = new Set((group.members || []).map(String));
  if (!members.has(String(userId)))
    return conflict(403, "NOT_MEMBER", "You are no longer a member of this group.");
  if (group.isCompleted)
    return conflict(409, "GROUP_COMPLETED", "This group is marked as completed, so no new expenses can be added.");
  // Without the frozen list the server would split among whoever is a member now.
  if (!splitMemberIds.length)
    return conflict(400, "PARTICIPANTS_REQUIRED", "Choose who shares this expense.");
  const missingUserIds = [...new Set(splitMemberIds.map(String))].filter((id) => !members.has(id));
  if (missingUserIds.length)
    return conflict(409, "MEMBER_LEFT", "Someone in this split is no longer in the group.", { missingUserIds });
  const currency = group.settings?.currency || "INR";
  if (groupCurrency && groupCurrency !== currency)
    return conflict(409, "CURRENCY_CHANGED", `This group now uses ${currency}. Check the amount and save it again.`);
  if (group.settings?.receiptRequired && !fileUrl)
    return conflict(409, "RECEIPT_REQUIRED", "This group now requires a receipt photo for every expense.");
  return null;
};

/**
 * When the expense was made, from the phone's clock. A clock that is ahead, or
 * set to before the group existed, is not believed - the server time is used.
 */
export const resolveSpentAt = (spentAt, groupCreatedAt, now = new Date()) => {
  const date = typeof spentAt === "string" ? new Date(spentAt) : null;
  if (!date || Number.isNaN(date.getTime()) || date > now) return now;
  const earliest = groupCreatedAt ? new Date(groupCreatedAt).getTime() - 24 * 60 * 60 * 1000 : 0;
  return date.getTime() < earliest ? now : date;
};

/**
 * True when the request itself is wrong, so sending it again can't help.
 * Anything else (database down, timeout, unexpected failure) is worth a retry.
 */
export const isPermanentError = (err) =>
  ["Error", "ValidationError", "CastError", "BSONError"].includes(err?.name);

export const isDuplicateClientId = (err) =>
  err?.code === 11000 && Object.keys(err.keyPattern || {}).includes("clientId");
