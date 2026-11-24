"use client";

import Image, { type StaticImageData } from "next/image";
import eDataLogo from "@/assets/edata-logo-blue.png";

type BrandLogoProps = {
  width?: number;
  height?: number;
  className?: string;
  alt?: string;
  priority?: boolean;
};

/** Bundled logo — served from `/_next/static`, not `/_next/image?url=/images/...` */
export default function BrandLogo({
  width = 180,
  height = 50,
  className,
  alt = "eData Financial Group",
  priority = false,
}: BrandLogoProps) {
  return (
    <Image
      src={eDataLogo as StaticImageData}
      alt={alt}
      width={width}
      height={height}
      className={className}
      priority={priority}
      unoptimized
      style={{ width: "auto", height: "auto" }}
    />
  );
}

export { eDataLogo };
