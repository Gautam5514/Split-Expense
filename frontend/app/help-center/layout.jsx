// page.jsx is a client component and cannot export metadata, so it lives here.
import { pageMetadata } from "@/lib/pageMetadata";

export const metadata = pageMetadata({
  path: "/help-center",
  title: "Help Center: Groups, Splits & Settling Up | SplitEase",
  description:
    "Answers to common SplitEase questions: creating groups, invite links, ways to split a bill, how balances are calculated and how to settle up.",
});

export default function Layout({ children }) {
  return children;
}
