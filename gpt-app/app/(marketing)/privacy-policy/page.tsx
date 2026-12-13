import { buildMetadata } from "@/lib/metadata";
import PrivacyPolicy from "@/components/PrivacyPolicy/PrivacyPolicy";

export const metadata = buildMetadata(
  "Privacy Policy | GPTiTi — Data Protection & User Privacy",
  "Learn how GPTiTi collects, uses, and protects your data. No cookies tracking, secure Google login, and full control over your chats and information.",
);

export default function PrivacyPage() {
  return <PrivacyPolicy />;
}
