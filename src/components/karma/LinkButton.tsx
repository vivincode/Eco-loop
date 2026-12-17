import React from "react";
import Link from "next/link";
import { ButtonProps } from "@/components/ui/Primitives";

interface LinkButtonProps {
  href: string;
  children: React.ReactNode;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  fullWidth?: boolean;
  className?: string;
}

export function LinkButton({
  href,
  children,
  variant = "primary",
  size = "md",
  fullWidth = false,
  className = "",
}: LinkButtonProps) {
  const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary:
      "bg-[#1B4332] text-white border border-transparent hover:bg-[#143326] active:bg-[#0F261C] shadow-[0_1px_2px_rgba(27,67,50,0.18)]",
    secondary:
      "bg-[#D8F3DC] text-[#1B4332] border border-[#40916C]/20 hover:bg-[#C6ECCB] active:bg-[#B4E3BA]",
    outline:
      "bg-white text-[#1C2420] border border-[#E5E8E2] hover:border-[#40916C]/50 hover:bg-[#F7F7F2] active:bg-[#EFF1EA]",
    ghost:
      "bg-transparent text-[#5C6B63] border border-transparent hover:text-[#1B4332] hover:bg-[#D8F3DC]/45 active:bg-[#D8F3DC]/70",
    danger:
      "bg-rose-600 text-white border border-transparent hover:bg-rose-700 active:bg-rose-800 shadow-[0_1px_2px_rgba(190,18,60,0.2)]",
  };

  const sizeClasses: Record<NonNullable<ButtonProps["size"]>, string> = {
    sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
    md: "h-10 px-4 text-sm rounded-xl gap-2",
    lg: "h-12 px-5 text-sm sm:text-base rounded-xl gap-2",
  };

  return (
    <Link
      href={href}
      className={[
        "inline-flex items-center justify-center font-semibold tracking-[-0.01em] transition-all duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#40916C]",
        variantClasses[variant],
        sizeClasses[size],
        fullWidth ? "w-full" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </Link>
  );
}
