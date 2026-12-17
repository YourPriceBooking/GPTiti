import { ImageResponse } from "next/og";
import { createElement } from "react";
import TicketTableImage from "@/components/AIModelGuide/TicketTableImage";

export const dynamic = "force-static";

export function GET() {
  return new ImageResponse(createElement(TicketTableImage), { width: 1080, height: 572 });
}
