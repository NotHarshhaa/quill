"use client";

import { useRef, useState } from "react";
import { Check, Code, Copy, ImageDown } from "lucide-react";
import { toast } from "sonner";
import { IconButton } from "@/components/ui/icon-button";
import { downloadFile } from "@/lib/utils";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <IconButton
      icon={copied ? Check : Copy}
      label={copied ? "Copied" : label}
      size="icon-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          toast.error("Could not copy");
        }
      }}
    />
  );
}

const SVG_STYLES = ["fill", "stroke", "stroke-width", "stroke-dasharray", "opacity", "font-size", "font-weight", "text-anchor"];

/** The picture as a file that looks the same outside the app, without its style sheet. */
function toStandaloneSvg(svg: SVGSVGElement): string {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const copies = copy.querySelectorAll<SVGElement>("*");
  svg.querySelectorAll("*").forEach((element, i) => {
    const style = getComputedStyle(element);
    copies[i].removeAttribute("class");
    for (const name of SVG_STYLES) copies[i].style.setProperty(name, style.getPropertyValue(name));
  });
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.style.fontFamily = "sans-serif";
  copy.style.background = getComputedStyle(document.body).backgroundColor;
  return new XMLSerializer().serializeToString(copy);
}

/** The card around a chart or diagram, with its title and the source behind it. */
export function Figure({
  title,
  code,
  actions,
  children,
}: {
  title: string;
  code: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [showSource, setShowSource] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  const save = () => {
    const svg = bodyRef.current?.querySelector("svg");
    if (svg) downloadFile(`${title}.svg`, toStandaloneSvg(svg), "image/svg+xml");
  };

  return (
    <figure className="my-5 rounded-xl bg-card p-2">
      <figcaption className="flex flex-wrap items-center gap-x-1 gap-y-2 pl-3">
        <span className="mr-auto min-w-0 py-1.5 text-sm font-medium">{title}</span>
        {actions}
        <IconButton icon={ImageDown} label="Save as picture" size="icon-sm" onClick={save} />
        <IconButton
          icon={Code}
          label="Show source"
          size="icon-sm"
          active={showSource}
          onClick={() => setShowSource((shown) => !shown)}
        />
      </figcaption>
      {showSource && (
        <pre className="mt-2 overflow-x-auto rounded-lg bg-muted p-3 font-mono text-sm">{code}</pre>
      )}
      <div ref={bodyRef} className="overflow-x-auto p-3">
        {children}
      </div>
    </figure>
  );
}
