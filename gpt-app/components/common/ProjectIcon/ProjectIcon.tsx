import Image from "next/image";
import clsx from "clsx";
import create from "./create.webp";
import project from "./project.webp";
import projects from "./projects.webp";
import move from "./move.webp";
import remove from "./remove.webp";
import styles from "./ProjectIcon.module.css";

const icons = { create, project, projects, move, remove };

type ProjectIconProps = {
  kind?: keyof typeof icons;
  size: number;
  className?: string;
};

export default function ProjectIcon({ kind = "project", size, className }: ProjectIconProps) {
  return (
    <Image
      src={icons[kind]}
      alt=""
      aria-hidden="true"
      draggable={false}
      data-project-icon={kind}
      className={clsx(styles.icon, className)}
      width={size}
      height={size}
      unoptimized
    />
  );
}
