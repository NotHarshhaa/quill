import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

// On touch screens every size grows to a 44px target
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-[background-color,border-radius] duration-200 select-none active:rounded-xl disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4.5",
  {
    variants: {
      variant: {
        filled:
          "bg-primary text-primary-foreground hover:bg-[color-mix(in_oklab,var(--primary)_90%,var(--foreground))]",
        tonal:
          "bg-tonal text-tonal-foreground hover:bg-[color-mix(in_oklab,var(--tonal)_88%,var(--foreground))]",
        text: "text-primary state-layer",
        ghost: "text-muted-foreground state-layer hover:text-foreground",
        danger:
          "bg-error-container text-error-container-foreground hover:bg-[color-mix(in_oklab,var(--error-container)_88%,var(--foreground))]",
      },
      size: {
        md: "h-11 px-5 text-sm",
        sm: "h-9 px-4 text-sm pointer-coarse:h-11",
        icon: "size-10 pointer-coarse:size-11 [&_svg:not([class*='size-'])]:size-5",
        "icon-sm": "size-8 pointer-coarse:size-11",
      },
    },
    defaultVariants: { variant: "filled", size: "md" },
  }
);

export function Button({
  className,
  variant,
  size,
  asChild = false,
  type = "button",
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      type={asChild ? undefined : type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
