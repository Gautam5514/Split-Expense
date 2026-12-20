// page.jsx is a client component and cannot export metadata, so it lives here.
import { pageMetadata } from "@/lib/pageMetadata";

export const metadata = pageMetadata({
  path: "/downloadapp",
  title: "Download SplitEase: Free Expense Splitting App",
  description:
    "Download the free SplitEase app from Google Play to add shared expenses, get instant alerts and settle up with your group from your phone.",
});

export default function Layout({ children }) {
  return children;
}
