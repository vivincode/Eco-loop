import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Leaf,
  MinusCircle,
  Package,
  Recycle,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import {
  ListingStatus,
  ReusePotential,
  WasteBinCategory,
} from "@/types/ecoloop";

function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: "none" | "sm" | "md" | "lg";
  hover?: boolean;
}

export function Card({
  children,
  className,
  padding = "md",
  hover = false,
  ...props
}: CardProps) {
  const paddingClasses: Record<NonNullable<CardProps["padding"]>, string> = {
    none: "",
    sm: "p-4",
    md: "p-5 sm:p-6",
    lg: "p-6 sm:p-8",
  };

  const hasCustomBg = Boolean(className && /\bbg-/.test(className));

  return (
    <div
      className={cn(
        !hasCustomBg && "bg-white",
        "border border-[#E5E8E2] rounded-2xl shadow-[0_1px_2px_rgba(27,67,50,0.04)]",
        paddingClasses[padding],
        hover &&
          "transition-all duration-200 hover:border-[#40916C]/45 hover:shadow-[0_10px_28px_-12px_rgba(27,67,50,0.16)] hover:-translate-y-0.5",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  fullWidth?: boolean;
}

export function Button({
  children,
  className,
  variant = "primary",
  size = "md",
  fullWidth = false,
  type = "button",
  ...props
}: ButtonProps) {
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
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center font-semibold tracking-[-0.01em] transition-all duration-150 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#40916C] disabled:opacity-50 disabled:pointer-events-none",
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && "w-full",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export interface BadgeProps {
  variant?: "forest" | "mint" | "neutral" | "amber" | "blue" | "rose";
  children: React.ReactNode;
  className?: string;
}

export function Badge({
  variant = "neutral",
  children,
  className,
}: BadgeProps) {
  const variantClasses: Record<NonNullable<BadgeProps["variant"]>, string> = {
    forest: "bg-[#1B4332] text-white border-[#1B4332]",
    mint: "bg-[#D8F3DC] text-[#1B4332] border-[#40916C]/25",
    neutral: "bg-[#F7F7F2] text-[#5C6B63] border-[#E5E8E2]",
    amber: "bg-amber-50 text-amber-800 border-amber-200",
    blue: "bg-sky-50 text-sky-800 border-sky-200",
    rose: "bg-rose-50 text-rose-800 border-rose-200",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-tight whitespace-nowrap",
        variantClasses[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function BinCategoryBadge({
  category,
  className,
}: {
  category: WasteBinCategory;
  className?: string;
}) {
  const config: Record<
    WasteBinCategory,
    { variant: NonNullable<BadgeProps["variant"]>; icon: React.ReactNode }
  > = {
    "Dry Waste": {
      variant: "blue",
      icon: <Recycle className="h-3.5 w-3.5 shrink-0" />,
    },
    "Wet Waste": {
      variant: "mint",
      icon: <Leaf className="h-3.5 w-3.5 shrink-0" />,
    },
    Hazardous: {
      variant: "rose",
      icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" />,
    },
    "E-Waste": {
      variant: "amber",
      icon: <Cpu className="h-3.5 w-3.5 shrink-0" />,
    },
    Reusable: {
      variant: "forest",
      icon: <Sparkles className="h-3.5 w-3.5 shrink-0" />,
    },
  };

  const entry = config[category];
  return (
    <Badge variant={entry.variant} className={className}>
      {entry.icon}
      <span>{category}</span>
    </Badge>
  );
}

export function ReusePotentialBadge({
  potential,
  className,
}: {
  potential: ReusePotential;
  className?: string;
}) {
  const config: Record<
    ReusePotential,
    {
      variant: NonNullable<BadgeProps["variant"]>;
      icon: React.ReactNode;
      label: string;
    }
  > = {
    High: {
      variant: "mint",
      icon: <Sparkles className="h-3.5 w-3.5 shrink-0" />,
      label: "High Reuse Potential",
    },
    Medium: {
      variant: "amber",
      icon: <RefreshCw className="h-3.5 w-3.5 shrink-0" />,
      label: "Medium Reuse Potential",
    },
    Low: {
      variant: "neutral",
      icon: <MinusCircle className="h-3.5 w-3.5 shrink-0" />,
      label: "Low Reuse Potential",
    },
  };

  const entry = config[potential];
  return (
    <Badge variant={entry.variant} className={className}>
      {entry.icon}
      <span>{entry.label}</span>
    </Badge>
  );
}

export function ListingStatusBadge({
  status,
  className,
}: {
  status: ListingStatus;
  className?: string;
}) {
  const config: Record<
    ListingStatus,
    { variant: NonNullable<BadgeProps["variant"]>; icon: React.ReactNode }
  > = {
    Available: {
      variant: "mint",
      icon: <Package className="h-3.5 w-3.5 shrink-0" />,
    },
    Claimed: {
      variant: "amber",
      icon: <Clock className="h-3.5 w-3.5 shrink-0" />,
    },
    "Picked Up": {
      variant: "forest",
      icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />,
    },
  };

  const entry = config[status];
  return (
    <Badge variant={entry.variant} className={className}>
      {entry.icon}
      <span>{status}</span>
    </Badge>
  );
}

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  actions?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between pb-1",
        className
      )}
    >
      <div className="space-y-1.5 min-w-0">
        {eyebrow && (
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#40916C]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#40916C]" />
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#1C2420] leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm sm:text-[15px] text-[#5C6B63] max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

export interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  accent?: "forest" | "mint" | "amber";
  className?: string;
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  accent = "mint",
  className,
}: StatCardProps) {
  const accentStyles: Record<
    NonNullable<StatCardProps["accent"]>,
    { iconBg: string; borderHover: string; dot: string }
  > = {
    forest: {
      iconBg: "bg-[#1B4332] text-white",
      borderHover: "hover:border-[#1B4332]/35",
      dot: "bg-[#1B4332]",
    },
    mint: {
      iconBg: "bg-[#D8F3DC] text-[#1B4332]",
      borderHover: "hover:border-[#40916C]/45",
      dot: "bg-[#40916C]",
    },
    amber: {
      iconBg: "bg-amber-50 text-amber-700 border border-amber-200/80",
      borderHover: "hover:border-amber-300",
      dot: "bg-amber-500",
    },
  };

  const styles = accentStyles[accent];

  return (
    <Card
      padding="md"
      className={cn(
        "relative overflow-hidden transition-colors duration-150",
        styles.borderHover,
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5C6B63]">
            {label}
          </p>
          <p className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1C2420] tabular-nums">
            {value}
          </p>
        </div>
        {icon && (
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
              styles.iconBg
            )}
          >
            {icon}
          </div>
        )}
      </div>
      {hint && (
        <div className="mt-3 flex items-center gap-2 text-xs text-[#5C6B63]">
          <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", styles.dot)} />
          <span className="truncate">{hint}</span>
        </div>
      )}
    </Card>
  );
}

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-[#E5E8E2] bg-white/80 px-6 py-12 sm:py-14",
        className
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D8F3DC]/70 text-[#1B4332] mb-4">
        {icon}
      </div>
      <h3 className="text-base sm:text-lg font-semibold text-[#1C2420]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-[#5C6B63] leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
