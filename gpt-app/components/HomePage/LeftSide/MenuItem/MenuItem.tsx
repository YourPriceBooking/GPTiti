import type { ReactElement } from "react";
import Image from "next/image";
import styles from "./MenuItem.module.css";

type MenuItemProps = {
  label: string;
  subtitle?: string;
  danger?: boolean;
  onClick?: () => void;
} & (
  | { icon: string; iconWidth: number; iconHeight: number }
  | { icon: ReactElement; iconWidth?: never; iconHeight?: never }
);

export default function MenuItem({
  icon,
  iconWidth,
  iconHeight,
  label,
  subtitle,
  danger,
  onClick,
}: MenuItemProps) {
  return (
    <button type="button" className={styles.button} onClick={onClick}>
      <span className={styles.iconWrap}>
        {typeof icon === "string" ? (
          <Image src={icon} alt="" width={iconWidth} height={iconHeight} />
        ) : icon}
      </span>
      <span className={styles.content}>
        <span className={`${styles.label} ${danger ? styles.danger : ""}`}>
          {label}
        </span>
        {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
      </span>
    </button>
  );
}
