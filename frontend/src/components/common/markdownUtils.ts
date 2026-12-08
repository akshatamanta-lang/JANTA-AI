/**
 * Strip Markdown syntax for compact plain-text previews (such as Q&A history cards)
 * while preserving text, numbers, scripts, and citation identifiers like [DOC-20].
 */
export function stripMarkdownForPreview(raw: string | null | undefined): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•>+]\s+/gm, '')
    .replace(/^(?:\s*\|)?(?:\s*:?-{2,}:?\s*\|?)+\s*$/gm, ' ')
    .replace(/\|/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
