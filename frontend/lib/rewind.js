import { api } from "@/lib/api";

/** The signed-in person's year, cut in their own time zone. */
export const fetchYearReview = () =>
  api
    .get("/users/me/year-review", { params: { tz: Intl.DateTimeFormat().resolvedOptions().timeZone } })
    .then((res) => res.data);

export const shareText = ({ year, title, link }) =>
  `My ${year} on SplitEase: ${title}. Split your bills with friends: ${link}`;

/** "data:image/png;base64,..." -> File, for the share menu and for saving. */
export function pictureFile(dataUrl, year) {
  const [head, body] = String(dataUrl).split(",");
  if (!/^data:image\/png;base64$/.test(head) || !body) return null;
  const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return new File([bytes], `splitease-rewind-${year}.png`, { type: "image/png" });
}
