import { buildMetadata } from "@/lib/metadata";
import OurMission from "@/components/OurMission/OurMission";

export const metadata = buildMetadata(
  "Our Mission | GPTiTi — Free Access to Advanced AI Models",
  "GPTiTi brings all advanced AI models into one place and gives everyone free access without subscriptions. Our mission is global, open AI for every human.",
);

export default function OurMissionPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Our Mission | GPTiTi",
            description:
              "GPTiTi brings all advanced AI models into one place and gives everyone free access without subscriptions.",
            url: "https://ypbooking.chost.com.ua/our-mission",
            publisher: {
              "@type": "Organization",
              name: "GPTiTi",
              url: "https://ypbooking.chost.com.ua",
            },
          }),
        }}
      />
      <OurMission />
    </>
  );
}
