// page.jsx is a client component and cannot export metadata, so it lives here.
import { pageMetadata } from "@/lib/pageMetadata";

export const metadata = pageMetadata({
  path: "/careers",
  title: "Careers at SplitEase: Open Roles",
  description:
    "Help build a simpler way for friends, flatmates and travel groups to share expenses. See open roles at SplitEase and apply online.",
});

export default function Layout({ children }) {
  return children;
}
