"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import css from "./SharedLayoutChat.module.css";

type SharedLayoutChatProps = {
  children: React.ReactNode;
};

export default function SharedLayoutChat({ children }: SharedLayoutChatProps) {
  // This layout survives draft changes and navigation to saved chats. Only a
  // direct landing on Home gets the intro. Returning already has Soft Fade.
  const pathname = usePathname();
  const [entering, setEntering] = useState(pathname === "/");
  useEffect(() => {
    if (!entering) return;
    const timer = window.setTimeout(() => setEntering(false), 460);
    return () => window.clearTimeout(timer);
  }, [entering]);

  const finish = entering ? () => setEntering(false) : undefined;
  return <div className={css.container} data-chat-intro={entering && pathname === "/" || undefined}
    onPointerDownCapture={finish} onFocusCapture={finish} onKeyDownCapture={finish} onInputCapture={finish}>
    {children}
  </div>;
}
