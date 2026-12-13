import { createElement, Fragment, ReactNode } from "react";
import { CopyButton } from "./figure";

/* A small LaTeX reader that makes MathML, which the browser lays out itself. */

const SYMBOLS: Record<string, string> = {
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε", zeta: "ζ",
  eta: "η", theta: "θ", iota: "ι", kappa: "κ", lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", pi: "π",
  rho: "ρ", sigma: "σ", tau: "τ", upsilon: "υ", phi: "φ", varphi: "φ", chi: "χ", psi: "ψ",
  omega: "ω", Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Xi: "Ξ", Pi: "Π", Sigma: "Σ",
  Phi: "Φ", Psi: "Ψ", Omega: "Ω", infty: "∞", partial: "∂", nabla: "∇", hbar: "ℏ", ell: "ℓ",
  emptyset: "∅", angle: "∠", degree: "°",
};

const OPERATORS: Record<string, string> = {
  times: "×", div: "÷", pm: "±", mp: "∓", cdot: "·", ast: "∗", leq: "≤", le: "≤", geq: "≥",
  ge: "≥", neq: "≠", ne: "≠", approx: "≈", equiv: "≡", sim: "∼", propto: "∝", ll: "≪", gg: "≫",
  forall: "∀", exists: "∃", in: "∈", notin: "∉", subset: "⊂", subseteq: "⊆", supset: "⊃",
  cup: "∪", cap: "∩", setminus: "∖", land: "∧", lor: "∨", neg: "¬", to: "→", rightarrow: "→",
  leftarrow: "←", leftrightarrow: "↔", Rightarrow: "⇒", Leftarrow: "⇐", Leftrightarrow: "⇔",
  iff: "⇔", implies: "⇒", mapsto: "↦", ldots: "…", dots: "…", cdots: "⋯", mid: "|", perp: "⊥",
  parallel: "∥", langle: "⟨", rangle: "⟩", lfloor: "⌊", rfloor: "⌋", lceil: "⌈", rceil: "⌉",
  "{": "{", "}": "}", "|": "‖", "%": "%", "#": "#", $: "$", "&": "&", _: "_",
};

/** Signs whose limits stand above and below them. */
const LARGE: Record<string, string> = { sum: "∑", prod: "∏", bigcup: "⋃", bigcap: "⋂" };
const INTEGRALS: Record<string, string> = { int: "∫", iint: "∬", oint: "∮" };
const FUNCTIONS = new Set(
  "sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh log ln exp det dim gcd arg deg ker".split(" ")
);
const LIMITS = new Set(["lim", "max", "min", "sup", "inf"]);
const SPACES: Record<string, string> = { ",": "0.17em", ":": "0.22em", ";": "0.28em", " ": "0.3em", quad: "1em", qquad: "2em", "!": "0" };
const ACCENTS: Record<string, string> = { hat: "^", bar: "¯", overline: "¯", vec: "→", dot: "˙", ddot: "¨", tilde: "~" };
const FENCES: Record<string, [string, string]> = {
  matrix: ["", ""], pmatrix: ["(", ")"], bmatrix: ["[", "]"], vmatrix: ["|", "|"], cases: ["{", ""],
  aligned: ["", ""], align: ["", ""], "align*": ["", ""],
};

const tag = (name: string, ...children: ReactNode[]) => createElement(name, null, ...children);
const operator = (text: string, props: object = {}) => createElement("mo", props, text);
const row = (items: ReactNode[]) =>
  items.length === 1 ? items[0] : tag("mrow", ...items.map((item, i) => <Fragment key={i}>{item}</Fragment>));

class MathReader {
  private position = 0;
  private tokens: string[];

  constructor(latex: string) {
    this.tokens = latex.match(/\\[a-zA-Z]+|\\[\s\S]|\d+(?:[.,]\d+)*|\s+|[\s\S]/g) ?? [];
  }

  private skipSpace() {
    while (/^\s/.test(this.tokens[this.position] ?? "")) this.position++;
  }

  private peek(): string | undefined {
    this.skipSpace();
    return this.tokens[this.position];
  }

  /** The text between braces as it is, for names and units. */
  private readText(): string {
    if (this.peek() !== "{") return this.tokens[this.position++] ?? "";
    this.position++;
    let text = "";
    while (this.position < this.tokens.length && this.tokens[this.position] !== "}") {
      text += this.tokens[this.position++];
    }
    this.position++;
    return text;
  }

  /** One argument: a group in braces or a single sign. */
  private readArgument(): ReactNode {
    if (this.peek() === "{") {
      this.position++;
      const items = this.readUntil(["}"]);
      this.position++;
      return row(items);
    }
    return this.readAtom() ?? tag("mrow");
  }

  readUntil(ends: string[]): ReactNode[] {
    const items: ReactNode[] = [];
    while (this.peek() !== undefined && !ends.includes(this.peek()!)) {
      const item = this.readScripted();
      if (item !== null) items.push(item);
    }
    return items;
  }

  /** A sign together with what is written above and below it. */
  private readScripted(): ReactNode {
    const name = this.peek()!.slice(1);
    const hasLimits = this.peek()![0] === "\\" && (name in LARGE || LIMITS.has(name));
    const base = this.readAtom();
    let under: ReactNode = null;
    let over: ReactNode = null;
    for (let next = this.peek(); next === "^" || next === "_" || next === "'"; next = this.peek()) {
      this.position++;
      if (next === "'") over = operator("′");
      else if (next === "^") over = this.readArgument();
      else under = this.readArgument();
    }
    const target = base ?? tag("mrow");
    if (under && over) return tag(hasLimits ? "munderover" : "msubsup", target, under, over);
    if (under) return tag(hasLimits ? "munder" : "msub", target, under);
    if (over) return tag(hasLimits ? "mover" : "msup", target, over);
    return base;
  }

  private readTable(name: string): ReactNode {
    const rows: ReactNode[][] = [[]];
    while (this.peek() !== undefined && this.peek() !== "\\end") {
      rows[rows.length - 1].push(row(this.readUntil(["&", "\\\\", "\\end"])));
      if (this.peek() === "&") this.position++;
      else if (this.peek() === "\\\\") {
        this.position++;
        rows.push([]);
      }
    }
    this.position++;
    this.readText();
    const [open, close] = FENCES[name] ?? ["", ""];
    return row([
      open && operator(open, { stretchy: "true" }),
      tag(
        "mtable",
        ...rows
          .filter((cells) => cells.length > 0)
          .map((cells, i) => (
            <Fragment key={i}>{tag("mtr", ...cells.map((cell, j) => <Fragment key={j}>{tag("mtd", cell)}</Fragment>))}</Fragment>
          ))
      ),
      close && operator(close, { stretchy: "true" }),
    ]);
  }

  private readAtom(): ReactNode {
    const token = this.peek();
    if (token === undefined) return null;
    if (token === "{") return this.readArgument();
    // Nothing before it to attach to
    if (token === "^" || token === "_") return null;
    this.position++;

    if (token[0] !== "\\") {
      if (token === "}" || token === "&") return null;
      if (/^\d/.test(token)) return tag("mn", token);
      if (/^[\p{L}]$/u.test(token)) return tag("mi", token);
      return operator(token === "-" ? "−" : token);
    }

    const name = token.slice(1);
    if (name in SYMBOLS) return tag("mi", SYMBOLS[name]);
    if (name in OPERATORS) return operator(OPERATORS[name]);
    if (name in LARGE) return operator(LARGE[name], { largeop: "true" });
    if (name in INTEGRALS) return operator(INTEGRALS[name], { largeop: "true" });
    if (FUNCTIONS.has(name) || LIMITS.has(name)) return tag("mi", name);
    if (name in SPACES) return createElement("mspace", { width: SPACES[name] });
    if (name in ACCENTS) {
      return createElement("mover", { accent: "true" }, this.readArgument(), operator(ACCENTS[name]));
    }
    switch (name) {
      case "frac":
      case "dfrac":
      case "tfrac":
        return tag("mfrac", this.readArgument(), this.readArgument());
      case "binom":
        return row([
          operator("("),
          createElement("mfrac", { linethickness: "0" }, this.readArgument(), this.readArgument()),
          operator(")"),
        ]);
      case "sqrt": {
        if (this.peek() !== "[") return tag("msqrt", this.readArgument());
        this.position++;
        const index = row(this.readUntil(["]"]));
        this.position++;
        return tag("mroot", this.readArgument(), index);
      }
      case "text":
      case "textbf":
      case "mathrm":
      case "operatorname":
        return tag("mtext", this.readText());
      case "mathbf":
      case "mathbb":
      case "mathcal":
        return createElement("mi", { className: "font-bold" }, this.readText());
      case "left":
      case "right": {
        const fence = this.peek() ?? ".";
        this.position++;
        if (fence === ".") return null;
        const sign = fence[0] === "\\" ? (OPERATORS[fence.slice(1)] ?? "") : fence;
        return operator(sign, { stretchy: "true", form: name === "left" ? "prefix" : "postfix" });
      }
      case "begin":
        return this.readTable(this.readText());
      case "\\":
        return createElement("mspace", { linebreak: "newline" });
      case "displaystyle":
      case "limits":
      case "end":
        return null;
      default:
        return tag("mtext", token);
    }
  }
}

function readMath(latex: string): ReactNode {
  return row(new MathReader(latex.trim().replace(/^\$\$?|\$\$?$/g, "")).readUntil([]));
}

export function MathBlockRenderer({ code }: { code: string }) {
  // An empty line or \\ outside a table starts a new formula
  const lines = code.includes("\\begin") ? [code] : code.split(/\\\\|\n/).filter((line) => line.trim());
  return (
    <div className="relative my-5 rounded-xl bg-card px-4 py-5">
      <div className="absolute top-2 right-2">
        <CopyButton text={code.trim()} label="Copy LaTeX" />
      </div>
      <div className="space-y-2 overflow-x-auto overflow-y-hidden py-1 pr-8 text-xl">
        {lines.map((line, i) => (
          <div key={i}>{createElement("math", { display: "block" }, readMath(line))}</div>
        ))}
      </div>
    </div>
  );
}

export function InlineMathRenderer({ latex }: { latex: string }) {
  return createElement("math", null, readMath(latex));
}
