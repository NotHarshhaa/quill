"use client";

import { useTheme } from "next-themes";
import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster(props: ToasterProps) {
  const { resolvedTheme } = useTheme();
  // Always float above whatever is docked at the bottom of the screen
  const bottom = "calc(var(--safe-bottom) + var(--bottom-bar-h) + 12px)";

  return (
    <Sonner
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      offset={{ bottom, right: 16 }}
      mobileOffset={{ bottom, left: 16, right: 16 }}
      style={
        {
          // Material's message bar: dark on light, light on dark
          "--normal-bg": "var(--foreground)",
          "--normal-text": "var(--background)",
          "--normal-border": "transparent",
          "--border-radius": "var(--radius-xl)",
          fontFamily: "inherit",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          actionButton: "!h-9 !rounded-full !bg-background/15 !px-4 !text-sm !text-background",
        },
      }}
      {...props}
    />
  );
}
