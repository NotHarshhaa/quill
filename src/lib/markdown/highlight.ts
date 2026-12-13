export interface CodeToken {
  text: string;
  kind?: "comment" | "string" | "number" | "keyword" | "function";
}

const words = (list: string) => new Set(list.split(" "));

const KEYWORDS = words(
  "abstract as async await break case catch class const continue def default defer del do elif else end enum except export extends false False final finally fn for from func function go if impl implements import in interface is lambda let loop match module mut namespace new nil None not null or and package pass private protected pub public raise readonly return self static struct super switch then this throw trait true True try type typeof undefined use var void while with yield"
);
const SQL_KEYWORDS = words(
  "select from where insert into values update set delete create table drop alter join left right inner outer on group by order limit as and or not null primary key"
);
const HASH_COMMENTS = words(
  "bash sh shell zsh python py ruby rb yaml yml toml dockerfile makefile r perl elixir conf ini powershell ps1 hcl terraform tf"
);

/** Split code into coloured parts. Simple rules that fit most languages. */
export function highlight(code: string, language = ""): CodeToken[] {
  const name = language.toLowerCase();
  // Plain text has no keywords to colour
  if (!name || ["text", "txt", "plain", "plaintext", "markdown", "md"].includes(name)) {
    return [{ text: code }];
  }
  const isSql = name === "sql";
  const comment = HASH_COMMENTS.has(name)
    ? "#.*"
    : isSql
      ? "--.*"
      : ["html", "xml", "svg"].includes(name)
        ? "<!--[\\s\\S]*?-->"
        : "\\/\\/.*|\\/\\*[\\s\\S]*?(?:\\*\\/|$)";
  const pattern = new RegExp(
    `(${comment})|("(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*'|\`(?:\\\\[\\s\\S]|[^\`\\\\])*\`)|(\\b\\d[\\w.]*)|([A-Za-z_$][\\w$]*)(?=(\\s*\\()?)`,
    "g"
  );

  const tokens: CodeToken[] = [];
  let last = 0;
  for (const match of code.matchAll(pattern)) {
    const [text, commentText, string, number, word, call] = match;
    const isKeyword = word && (isSql ? SQL_KEYWORDS.has(word.toLowerCase()) : KEYWORDS.has(word));
    const kind = commentText
      ? "comment"
      : string
        ? "string"
        : number
          ? "number"
          : isKeyword
            ? "keyword"
            : call
              ? "function"
              : undefined;
    if (!kind) continue;
    if (match.index > last) tokens.push({ text: code.slice(last, match.index) });
    tokens.push({ text, kind });
    last = match.index + text.length;
  }
  if (last < code.length) tokens.push({ text: code.slice(last) });
  return tokens;
}
