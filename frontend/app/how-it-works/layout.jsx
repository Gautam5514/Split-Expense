// page.jsx is a client component and cannot export metadata, so it lives here.
import { pageMetadata } from "@/lib/pageMetadata";

export const metadata = pageMetadata({
  path: "/how-it-works",
  title: "How SplitEase Works: Split Bills in a Few Simple Steps",
  description:
    "See how SplitEase works, step by step: create a group, invite friends, add shared bills, check who owes whom and settle up in fewer payments.",
});

export default function Layout({ children }) {
  return children;
}
