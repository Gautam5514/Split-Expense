import RewindStory from "@/components/rewind/RewindStory";

export const metadata = {
  title: "Your Rewind",
  description: "Your year of splitting, as a story.",
  robots: { index: false, follow: false }, // personal and signed-in
};

export default function RewindPage() {
  return <RewindStory />;
}
