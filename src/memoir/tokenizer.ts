export function estimateTokens(text: string): number {
  // Approximation: CJK characters ≈ 2 chars/token, everything else ≈ 4 chars/token
  const cjkChars = (text.match(/[　-鿿＀-￯]/g) || []).length;
  const otherChars = text.length - cjkChars;
  return Math.ceil(cjkChars / 2 + otherChars / 4);
}

export function truncateToTokenLimit(text: string, limit: number): { text: string; truncated: boolean } {
  if (estimateTokens(text) <= limit) {
    return { text, truncated: false };
  }

  // Split into sections and drop from least-priority sections first
  const sections = text.split(/^(## .+)$/m);
  const PRIORITY_ORDER = [
    "## what we're doing",
    "## blocked / next",
    "## files in focus",
    "## decisions made this session",
  ];

  // Rebuild sections map: [header, body]
  const sectionMap: Array<{ header: string; body: string }> = [];
  let preamble = "";

  for (let i = 0; i < sections.length; i++) {
    if (i === 0) {
      preamble = sections[i];
    } else if (sections[i].startsWith("## ")) {
      sectionMap.push({ header: sections[i], body: sections[i + 1] || "" });
      i++;
    }
  }

  // Remove sections in reverse priority order until within limit
  const lowPriorityFirst = [...PRIORITY_ORDER].reverse();
  for (const target of lowPriorityFirst) {
    if (estimateTokens(text) <= limit) break;
    const idx = sectionMap.findIndex((s) => s.header.toLowerCase().trim() === target);
    if (idx !== -1) sectionMap.splice(idx, 1);
    text = preamble + sectionMap.map((s) => s.header + s.body).join("");
  }

  return { text, truncated: true };
}
