import type { PhraseRecord } from "./types";

export const MAX_MARKDOWN_BYTES = 200 * 1024;
export const MAX_IMPORT_PHRASES = 300;
export const MAX_PHRASE_LENGTH = 500;

export interface ParsedMarkdownPhrase {
  phraseText: string;
  contextTag: string;
}

export interface MarkdownParseResult {
  phrases: ParsedMarkdownPhrase[];
  skippedDuplicates: number;
  truncated: boolean;
}

function sanitizeTag(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, "")
    .replace(/\s+/g, "-")
    .slice(0, 32);
  return cleaned || "general";
}

function stripPlainMarkdown(line: string): string {
  return line
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\[([^\]]+)\]\((?:[^)]+)\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function parseMarkdownPhrases(
  markdown: string,
  existingTexts: string[] = []
): MarkdownParseResult {
  const byteSize = new TextEncoder().encode(markdown).byteLength;
  if (byteSize > MAX_MARKDOWN_BYTES) {
    throw new Error("Markdown file exceeds the 200 KB limit.");
  }

  // Strip YAML frontmatter when present
  const content = markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");
  const lines = content.split(/\r?\n/);

  const seen = new Set(existingTexts.map((t) => t.trim().toLowerCase()));
  const phrases: ParsedMarkdownPhrase[] = [];
  let activeTag = "general";
  let skippedDuplicates = 0;
  let truncated = false;
  let inCodeFence = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith("```")) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;
    if (trimmed.startsWith("<!--") && trimmed.endsWith("-->")) continue;

    const headingMatch = trimmed.match(/^#{1,6}\s+(.+)$/);
    if (headingMatch) {
      activeTag = sanitizeTag(stripPlainMarkdown(headingMatch[1]));
      continue;
    }

    const bulletMatch = trimmed.match(/^(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?(.+)$/);
    if (!bulletMatch) continue;

    let itemBody = bulletMatch[1].trim();
    let tag = activeTag;

    // Optional inline tag syntax: - [standup] I merged the retry logic yesterday.
    const inlineTagMatch = itemBody.match(/^\[([A-Za-z0-9\s_-]{1,32})\]\s+(.+)$/);
    if (inlineTagMatch) {
      tag = sanitizeTag(inlineTagMatch[1]);
      itemBody = inlineTagMatch[2].trim();
    }

    // Strip any raw HTML tags as plain-text defense
    const plain = stripPlainMarkdown(itemBody.replace(/<[^>]+>/g, ""));
    if (plain.length < 4) continue;

    const bounded = plain.slice(0, MAX_PHRASE_LENGTH);
    const dedupeKey = bounded.toLowerCase();
    if (seen.has(dedupeKey)) {
      skippedDuplicates += 1;
      continue;
    }

    if (phrases.length >= MAX_IMPORT_PHRASES) {
      truncated = true;
      break;
    }

    seen.add(dedupeKey);
    phrases.push({ phraseText: bounded, contextTag: tag });
  }

  return { phrases, skippedDuplicates, truncated };
}

function neutralizeExportText(text: string): string {
  return text.replace(/\r?\n/g, " ").replace(/[<>]/g, "").trim();
}

export function exportPhrasesToMarkdown(phrases: PhraseRecord[]): string {
  const groups = new Map<string, PhraseRecord[]>();
  for (const phrase of phrases) {
    const tag = phrase.contextTag || "general";
    const list = groups.get(tag) ?? [];
    list.push(phrase);
    groups.set(tag, list);
  }

  const lines: string[] = [
    "# standupcoach Phrase Bank",
    "",
    `Exported ${phrases.length} phrases.`,
    "",
  ];

  const sortedTags = Array.from(groups.keys()).sort();
  for (const tag of sortedTags) {
    const label = tag.replace(/-/g, " ");
    const capitalized = label.charAt(0).toUpperCase() + label.slice(1);
    lines.push(`## ${capitalized}`);
    lines.push("");
    for (const item of groups.get(tag) ?? []) {
      lines.push(`- ${neutralizeExportText(item.phraseText)}`);
    }
    lines.push("");
  }

  return lines.join("\n").trimEnd() + "\n";
}
