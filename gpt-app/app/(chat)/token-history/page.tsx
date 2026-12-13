import type { Metadata } from "next";
import TokenHistoryPage from "@/components/TokenHistoryPage/TokenHistoryPage";

export const metadata: Metadata = {
  title: "Token history | GPTiTi",
  description: "Your account balance and token activity on GPTiTi.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <TokenHistoryPage />;
}
