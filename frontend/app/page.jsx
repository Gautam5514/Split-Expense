import HomePageClient from "@/components/home/HomePageClient";
import { pageMetadata } from "@/lib/pageMetadata";

export const metadata = pageMetadata({
  path: "",
  title: "SplitEase: Free Bill Splitting App for Trips & Flatmates",
  description:
    "Split trip costs, rent and group bills for free. SplitEase tracks who owes whom, keeps balances live and settles everyone up in fewer payments.",
});

export default function HomePage() {
  return <HomePageClient />;
}
