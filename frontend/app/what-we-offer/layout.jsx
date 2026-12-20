// page.jsx is a client component and cannot export metadata, so it lives here.
import { pageMetadata } from "@/lib/pageMetadata";

export const metadata = pageMetadata({
  path: "/what-we-offer",
  title: "What SplitEase Offers: Free Group Expense Features",
  description:
    "Everything SplitEase does for shared money: flexible bill splits, live balances, simple settle-ups, group chat and QR invites. Free on web and Android.",
});

export default function Layout({ children }) {
  return children;
}
