"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Segmented } from "@/components/ui/segmented";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    // The `dark` class moves the switch, which avoids a hydration mismatch.
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label="Toggle theme"
      title="Toggle theme"
      className="theme-switch"
    >
      <span>
        <Sun className="dark:hidden" />
        <Moon className="hidden dark:block" />
      </span>
    </button>
  );
}

/** The same choice with "same as the device" added, for the settings. */
export function ThemePicker() {
  const { theme = "system", setTheme } = useTheme();
  return (
    <Segmented
      label="Theme"
      value={theme}
      onChange={setTheme}
      segments={[
        { value: "light", label: "Light", icon: Sun },
        { value: "dark", label: "Dark", icon: Moon },
        { value: "system", label: "Auto", icon: Monitor },
      ]}
    />
  );
}
