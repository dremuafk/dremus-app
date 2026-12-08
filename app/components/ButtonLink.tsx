"use client";

import Link from "next/link";
import { Icon } from "@iconify/react";

interface ButtonLinkProps {
  href: string;
  color?: string;
  text?: string;
  className?: string;
  external?: boolean;
}

function ButtonLink({
  href,
  color = "#152238",
  text = "Explore more",
  className = "",
  external = false,
}: ButtonLinkProps) {
  const content = (
    <>
      <div
        className="border lg:h-[1.5vw] h-[30px] lg:w-[1.5vw] w-[30px] rounded-[60px] flex items-center justify-center"
        style={{ borderColor: color }}
      >
        <Icon
          icon="solar:arrow-right-linear"
          className="lg:w-[0.9vw] w-[16px] lg:h-[0.9vw] h-[16px]"
          style={{ color }}
        />
      </div>
      <span
        className="lg:text-[0.9vw] text-[12px] font-normal leading-[12px] tracking-[0.2em] uppercase whitespace-normal"
        style={{ color }}
      >
        {text}
      </span>
    </>
  );

  const sharedClass =
    "h-[34px] rounded-[60px] flex items-center flex-wrap gap-[20px] pr-[18px] relative hover:opacity-80 transition-opacity cursor-pointer";

  return (
    <div className={`relative mt-[40px] ${className}`}>
      {external ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className={sharedClass}>
          {content}
        </a>
      ) : (
        <Link href={href} className={sharedClass}>
          {content}
        </Link>
      )}
    </div>
  );
}

export default ButtonLink;
