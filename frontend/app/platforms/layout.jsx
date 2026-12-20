// page.jsx is a client component and cannot export metadata, so it lives here.
import { pageMetadata } from "@/lib/pageMetadata";

export const metadata = pageMetadata({
  path: "/platforms",
  title: "SplitEase on Web, Android & AI Assistants (MCP)",
  description:
    "Use SplitEase in your browser, on Android, or through AI assistants like Claude and ChatGPT with MCP. One account, always in sync, free to use.",
});

export default function Layout({ children }) {
  return children;
}
