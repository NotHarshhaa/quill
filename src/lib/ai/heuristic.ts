import { findFencedLines, replaceOutsideCode } from "@/lib/markdown/code";
import { extractTags } from "@/lib/tagging";

/**
 * The built-in rules behind the writing tools. They are instant and need no
 * model download.
 */

const STOP_WORDS = new Set([
  "a", "about", "above", "after", "again", "against", "all", "am", "an", "and",
  "any", "are", "aren't", "as", "at", "be", "because", "been", "before", "being",
  "below", "between", "both", "but", "by", "can", "can't", "cannot", "could",
  "couldn't", "did", "didn't", "do", "does", "doesn't", "doing", "don't", "down",
  "during", "each", "few", "for", "from", "further", "had", "hadn't", "has",
  "hasn't", "have", "haven't", "having", "he", "he'd", "he'll", "he's", "her",
  "here", "here's", "hers", "herself", "him", "himself", "his", "how", "how's",
  "i", "i'd", "i'll", "i'm", "i've", "if", "in", "into", "is", "isn't", "it",
  "it's", "its", "itself", "let's", "me", "more", "most", "mustn't", "my",
  "myself", "no", "nor", "not", "of", "off", "on", "once", "only", "or",
  "other", "ought", "our", "ours", "ourselves", "out", "over", "own", "same",
  "shan't", "she", "she'd", "she'll", "she's", "should", "shouldn't", "so",
  "some", "such", "than", "that", "that's", "the", "their", "theirs", "them",
  "themselves", "then", "there", "there's", "these", "they", "they'd", "they'll",
  "they're", "they've", "this", "those", "through", "to", "too", "under", "until",
  "up", "very", "was", "wasn't", "we", "we'd", "we'll", "we're", "we've", "were",
  "weren't", "what", "what's", "when", "when's", "where", "where's", "which",
  "while", "who", "who's", "whom", "why", "why's", "with", "won't", "would",
  "wouldn't", "you", "you'd", "you'll", "you're", "you've", "your", "yours",
  "yourself", "yourselves", "will", "just", "also", "like"
]);

const ACTION_VERBS = new Set([
  "todo", "to-do", "fix", "review", "implement", "update", "create", "write",
  "send", "call", "email", "schedule", "prepare", "check", "verify", "deploy",
  "build", "design", "refactor", "investigate", "clean", "buy", "order", "test",
  "discuss", "follow", "complete", "finish", "publish", "add", "remove", "organize"
]);

/** The lines of a note that are not in a code block. */
function getTextLines(markdown: string): string[] {
  const lines = markdown.split("\n");
  const fenced = findFencedLines(lines);
  return lines.map((line, i) => (fenced[i] ? "" : line));
}

/** The sentences of a note, without headings, lists, tables or code. */
function getProse(markdown: string): string {
  return getTextLines(markdown)
    .join("\n")
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .split("\n")
        .filter((line) => line.trim() && !/^\s*(#{1,6}\s|\||>\s*\[!|-{3,}$)/.test(line))
        .map((line) => line.replace(/^\s*(?:>\s*)*(?:(?:[-*+]|\d+\.)\s+)?(?:\[[ xX]\]\s+)?/, ""))
        .join(" ")
    )
    .join("\n")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/(\*\*|__|~~|`)(.+?)\1/g, "$2")
    .replace(/(^|\s)#[\p{L}\p{N}_-]+/gu, "$1")
    .replace(/[ \t]+/g, " ")
    .trim();
}

/** The sentences that use the note's most common words, as a list. Empty when there are none. */
export function heuristicSummarize(markdown: string, maxSentences = 3): string {
  const prose = getProse(markdown);
  const sentences = prose
    .split(/(?<=[.?!])\s+|\n/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 20 && sentence.length < 350);

  const getWords = (text: string) =>
    (text.toLowerCase().match(/\p{L}{3,}/gu) || []).filter((word) => !STOP_WORDS.has(word));
  const counts = new Map<string, number>();
  for (const word of getWords(prose)) counts.set(word, (counts.get(word) || 0) + 1);

  return sentences
    .map((sentence, index) => {
      const words = getWords(sentence);
      const total = words.reduce((sum, word) => sum + (counts.get(word) || 0), 0);
      // Earlier sentences usually say what the note is about
      const score = (total / Math.max(1, words.length)) * (1 + 0.5 / (index + 1));
      return { sentence, score, index };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.index - b.index)
    .map(({ sentence }) => `- ${sentence}`)
    .join("\n");
}

/** What people write before something they have to do, such as "We need to". */
const TASK_INTRO =
  /^(?:(?:(?:i|we|you)\s+)?(?:still\s+)?(?:need|have|must remember)\s+to|(?:i|we|you)\s+(?:must|should)|(?:please\s+)?(?:remember|don't forget|do not forget)\s+to|to-?do:|please)\s+(?!be\b|have\b)/i;

/** Sentences that say something has to be done, as a checklist. Empty when there are none. */
export function heuristicExtractActions(markdown: string): string {
  const found = new Map<string, string>();
  for (const line of getTextLines(markdown)) {
    const text = line.trim().replace(/^(?:>\s*)*(?:(?:[-*+]|\d+\.)\s+)?/, "");
    if (/^\[[ xX]\]/.test(text)) continue; // already on a checklist
    for (const sentence of text.split(/(?<=[.?!])\s+/)) {
      if (sentence.endsWith("?")) continue;
      const task = sentence.replace(TASK_INTRO, "");
      const first = task.split(/\s+/)[0].toLowerCase().replace(/[^a-z-]/g, "");
      if (task === sentence && !ACTION_VERBS.has(first)) continue;
      if (task.length <= 5 || task.length >= 150) continue;
      found.set(task.toLowerCase(), `- [ ] ${task[0].toUpperCase()}${task.slice(1).replace(/\.$/, "")}`);
    }
  }
  return Array.from(found.values()).join("\n");
}

/** The note's most repeated words that are not tags yet. */
export function heuristicExtractTags(markdown: string): string[] {
  const existing = new Set(extractTags(markdown));
  const counts = new Map<string, number>();
  for (const word of getProse(markdown).toLowerCase().match(/\p{L}{4,}/gu) || []) {
    if (STOP_WORDS.has(word) || ACTION_VERBS.has(word) || existing.has(word)) continue;
    counts.set(word, (counts.get(word) || 0) + 1);
  }
  return Array.from(counts)
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([word]) => `#${word}`);
}

/** Tidy headings, lists and blank lines. The words and all code stay as they are. */
export function polishMarkdown(markdown: string): string {
  const rules: [RegExp, string][] = [
    // "##Heading" needs a space; a single "#word" is a tag
    [/(?<=^#{2,6})(?=[^\s#])/gm, " "],
    // Two spaces at the end of a line mean a line break, so only longer runs go
    [/[ \t]{3,}$/gm, ""],
    [/(?<=[^\n])\n(?=#{1,6}\s)/g, "\n\n"],
    [/(?<=^#{1,6}\s.*)\n(?=[^\n])/gm, "\n\n"],
    // A list needs a blank line above it, but not between its items
    [/(?<=^(?!(?:[-*+]|\d+\.)\s)[^\s#>|].*)\n(?=(?:[-*+]|\d+\.)\s)/gm, "\n\n"],
  ];
  return rules
    .reduce((text, [pattern, value]) => replaceOutsideCode(text, pattern, () => value), markdown)
    .split(/(^[ \t]*```[\s\S]*?^[ \t]*```.*$)/m)
    .map((part, i) => (i % 2 ? part : part.replace(/\n{3,}/g, "\n\n")))
    .join("")
    .trim();
}
