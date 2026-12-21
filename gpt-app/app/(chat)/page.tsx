"use client";

import { useLayoutEffect, useRef } from "react";

import { handleNewChat } from "@/redux/chat/slice";
import { useAppDispatch } from "@/redux/hooks";

import AppShell from "./_home/AppShell";
import ChatView from "./_home/ChatView";

export default function Home() {
  const dispatch = useAppDispatch();

  const opened = useRef(false);
  useLayoutEffect(() => {
    // Strict Mode can replay mount effects. Consume a guide choice only once.
    if (opened.current) return;
    opened.current = true;
    dispatch(handleNewChat({ fromHome: true }));
  }, [dispatch]);

  return <AppShell chatLayout>{(ctrl) => <ChatView ctrl={ctrl} />}</AppShell>;
}
