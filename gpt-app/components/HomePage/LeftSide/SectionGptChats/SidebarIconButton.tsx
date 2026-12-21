"use client";

import {
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
} from "react";
import styles from "./SidebarIconButton.module.css";

const durations = {
  newChat: 430,
  newProject: 500,
  projects: 590,
  chats: 540,
};

type Props = Omit<ComponentPropsWithoutRef<"button">, "type" | "onPointerDown"> & {
  icon: keyof typeof durations;
};

export default function SidebarIconButton({ icon, children, ...props }: Props) {
  const [tapped, setTapped] = useState(false);
  const resetTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  return (
    <button
      {...props}
      type="button"
      onPointerDown={(event) => {
        if (event.pointerType !== "touch" || props.disabled) return;
        // Start before the mobile drawer closes, without delaying its click.
        window.clearTimeout(resetTimer.current);
        setTapped(true);
        resetTimer.current = window.setTimeout(() => setTapped(false), durations[icon] + 350);
      }}
    >
      <span
        aria-hidden="true"
        data-sidebar-icon={icon}
        data-tapped={tapped || undefined}
        className={styles.icon}
        style={{ "--icon-duration": `${durations[icon]}ms` } as CSSProperties}
      />
      {children}
    </button>
  );
}
