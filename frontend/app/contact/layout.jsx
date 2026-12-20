// page.jsx is a client component and cannot export metadata, so it lives here.
import { pageMetadata } from "@/lib/pageMetadata";

export const metadata = pageMetadata({
  path: "/contact",
  title: "Contact SplitEase: Support, Bugs & Partnerships",
  description:
    "Get in touch with the SplitEase team for support, bug reports, security issues or partnerships. Most messages get a reply within one business day.",
});

export default function Layout({ children }) {
  return children;
}
