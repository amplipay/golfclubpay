"use client";

import React from "react";

type UserAvatarProps = {
  name?: string;
  size?: number;
  className?: string;
  src?: string | null;
};

function initialsFromName(name?: string) {
  if (!name?.trim()) return "U";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

/** Deployment-safe avatar: remote/staff photo when available, otherwise initials (no missing local JPG). */
export default function UserAvatar({
  name,
  size = 44,
  className = "",
  src,
}: UserAvatarProps) {
  const initials = initialsFromName(name);
  const [failed, setFailed] = React.useState(false);
  const showImage = Boolean(src) && !failed;

  if (showImage && src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name || "User"}
        width={size}
        height={size}
        className={`object-cover w-full h-full ${className}`}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span
      className={`flex items-center justify-center w-full h-full rounded-full bg-brand-500 text-white font-semibold ${className}`}
      style={{ fontSize: Math.max(12, Math.floor(size * 0.36)) }}
      aria-label={name || "User"}
    >
      {initials}
    </span>
  );
}
