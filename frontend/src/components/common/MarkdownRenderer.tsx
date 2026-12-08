import React, { useMemo } from 'react';
import Markdown, { Components, defaultUrlTransform } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Link } from 'react-router-dom';

export interface DocumentCitationTarget {
  noticeId: number;
  fileName?: string;
  documentRole?: string;
}

export interface MarkdownRendererProps {
  content: string | null | undefined;
  documentCitations?: DocumentCitationTarget[];
  onLegalSourceClick?: (sourceNumber?: number) => void;
  emptyFallback?: React.ReactNode;
  className?: string;
  compact?: boolean;
}

const CITATION_TOKEN_REGEX = /(\bDOC-(\d+)\b|\bLegal Source\s+(\d+)\b)/gi;

/**
 * Normalize whitespace and line breaks so malformed CRLF/blank gaps stay clean
 * without altering response wording or language.
 */
function normalizeMarkdownInput(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Allow only safe HTTP(S), mailto, fragment, and internal app route URLs.
 */
function sanitizeMarkdownUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) {
    return trimmed;
  }
  const transformed = defaultUrlTransform(trimmed);
  if (/^(https?:|mailto:)/i.test(transformed)) {
    return transformed;
  }
  return '';
}

function buildDocumentMap(
  targets?: DocumentCitationTarget[]
): Map<number, DocumentCitationTarget> {
  const map = new Map<number, DocumentCitationTarget>();
  if (!targets) return map;
  for (const item of targets) {
    if (Number.isFinite(item.noticeId) && item.noticeId > 0) {
      map.set(item.noticeId, item);
    }
  }
  return map;
}

/**
 * Preserve inline document references (e.g. DOC-20) and legal source tokens
 * cleanly inside rendered React children, turning matching case documents into
 * clickable navigation links.
 */
function transformInlineCitations(
  nodes: React.ReactNode,
  docMap: Map<number, DocumentCitationTarget>,
  onLegalSourceClick?: (sourceNumber?: number) => void,
  keyPrefix = 'cit'
): React.ReactNode {
  return React.Children.map(nodes, (child, childIdx) => {
    if (typeof child === 'string') {
      CITATION_TOKEN_REGEX.lastIndex = 0;
      if (!CITATION_TOKEN_REGEX.test(child)) {
        return child;
      }

      CITATION_TOKEN_REGEX.lastIndex = 0;
      const parts: React.ReactNode[] = [];
      let lastIndex = 0;
      let match: RegExpExecArray | null;
      let tokenIdx = 0;

      while ((match = CITATION_TOKEN_REGEX.exec(child)) !== null) {
        if (match.index > lastIndex) {
          parts.push(child.slice(lastIndex, match.index));
        }

        const fullToken = match[0];
        const docIdStr = match[2];
        const legalSourceNumStr = match[3];

        if (docIdStr) {
          const noticeId = parseInt(docIdStr, 10);
          const docTarget = docMap.get(noticeId);
          const label = `DOC-${noticeId}`;

          if (docTarget) {
            const titleText = docTarget.fileName
              ? `Open Notice #${noticeId}: ${docTarget.fileName}`
              : `Open Notice #${noticeId}`;
            parts.push(
              <Link
                key={`${keyPrefix}-${childIdx}-${tokenIdx}`}
                to={`/citizen/notices/${noticeId}`}
                title={titleText}
                className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 hover:bg-blue-100 hover:border-blue-300 font-bold text-[11px] leading-none align-baseline underline decoration-blue-400/70 underline-offset-2 transition-colors"
              >
                {label}
              </Link>
            );
          } else {
            parts.push(
              <span
                key={`${keyPrefix}-${childIdx}-${tokenIdx}`}
                className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded bg-slate-100 text-slate-800 border border-slate-300 font-semibold text-[11px] leading-none align-baseline"
              >
                {fullToken}
              </span>
            );
          }
        } else if (legalSourceNumStr) {
          const sourceNum = parseInt(legalSourceNumStr, 10);
          if (onLegalSourceClick) {
            parts.push(
              <button
                key={`${keyPrefix}-${childIdx}-${tokenIdx}`}
                type="button"
                onClick={() => onLegalSourceClick(sourceNum)}
                className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 hover:border-teal-300 font-semibold text-[11px] leading-none align-baseline underline decoration-teal-500/60 underline-offset-2 transition-colors cursor-pointer"
              >
                {fullToken}
              </button>
            );
          } else {
            parts.push(
              <span
                key={`${keyPrefix}-${childIdx}-${tokenIdx}`}
                className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 font-semibold text-[11px] leading-none align-baseline"
              >
                {fullToken}
              </span>
            );
          }
        } else {
          parts.push(fullToken);
        }

        lastIndex = CITATION_TOKEN_REGEX.lastIndex;
        tokenIdx += 1;
      }

      if (lastIndex < child.length) {
        parts.push(child.slice(lastIndex));
      }

      return parts;
    }

    if (React.isValidElement<{ children?: React.ReactNode }>(child)) {
      const tagName = typeof child.type === 'string' ? child.type : '';
      // Keep raw code spans, links, and nested interactive nodes untouched.
      if (
        tagName === 'code' ||
        tagName === 'pre' ||
        tagName === 'a' ||
        tagName === 'button' ||
        child.type === Link
      ) {
        return child;
      }
      if (child.props && child.props.children !== undefined) {
        return React.cloneElement(child, {
          ...child.props,
          children: transformInlineCitations(
            child.props.children,
            docMap,
            onLegalSourceClick,
            `${keyPrefix}-${childIdx}`
          ),
        });
      }
    }

    return child;
  });
}

/**
 * Centralized, XSS-safe Markdown renderer for JANTA-AI AI-generated content.
 * Supports GFM tables, headings, formatted text, nested lists, blockquotes,
 * Kannada/Hindi/English scripts, and clickable inline document/legal references.
 */
export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  documentCitations,
  onLegalSourceClick,
  emptyFallback = null,
  className = '',
  compact = false,
}) => {
  const normalized = useMemo(() => normalizeMarkdownInput(content), [content]);
  const docMap = useMemo(
    () => buildDocumentMap(documentCitations),
    [documentCitations]
  );

  const components = useMemo<Components>(() => {
    const withCitations = (children: React.ReactNode) =>
      transformInlineCitations(children, docMap, onLegalSourceClick);

    const baseText = compact
      ? 'text-xs sm:text-sm leading-relaxed text-slate-800'
      : 'text-sm sm:text-[15px] leading-relaxed text-slate-800';

    return {
      h1: ({ children }) => (
        <h1 className="text-lg sm:text-xl font-extrabold text-[#0F294A] mt-4 first:mt-0 mb-2.5 pb-1.5 border-b border-slate-200 tracking-tight break-words">
          {withCitations(children)}
        </h1>
      ),
      h2: ({ children }) => (
        <h2 className="text-base sm:text-lg font-bold text-[#0F294A] mt-4 first:mt-0 mb-2 pb-1 border-b border-slate-100 break-words">
          {withCitations(children)}
        </h2>
      ),
      h3: ({ children }) => (
        <h3 className="text-sm sm:text-base font-bold text-[#0F294A] mt-3.5 first:mt-0 mb-1.5 break-words">
          {withCitations(children)}
        </h3>
      ),
      h4: ({ children }) => (
        <h4 className="text-sm font-bold text-slate-900 mt-3 first:mt-0 mb-1 break-words">
          {withCitations(children)}
        </h4>
      ),
      h5: ({ children }) => (
        <h5 className="text-xs sm:text-sm font-bold text-slate-900 mt-2.5 first:mt-0 mb-1 break-words">
          {withCitations(children)}
        </h5>
      ),
      h6: ({ children }) => (
        <h6 className="text-xs font-bold uppercase tracking-wide text-slate-700 mt-2.5 first:mt-0 mb-1 break-words">
          {withCitations(children)}
        </h6>
      ),
      p: ({ children }) => (
        <p
          className={`${baseText} whitespace-pre-line break-words my-2 first:mt-0 last:mb-0 [li_&]:my-1`}
        >
          {withCitations(children)}
        </p>
      ),
      strong: ({ children }) => (
        <strong className="font-semibold text-slate-950">
          {withCitations(children)}
        </strong>
      ),
      em: ({ children }) => (
        <em className="italic text-slate-800">{withCitations(children)}</em>
      ),
      del: ({ children }) => (
        <del className="line-through text-slate-500">{withCitations(children)}</del>
      ),
      ul: ({ children }) => (
        <ul className="list-disc pl-5 sm:pl-6 space-y-1.5 my-2.5 first:mt-0 last:mb-0 text-slate-800 [ul_&]:mt-1.5 [ul_&]:mb-1 [ol_&]:mt-1.5 [ol_&]:mb-1">
          {children}
        </ul>
      ),
      ol: ({ children }) => (
        <ol className="list-decimal pl-5 sm:pl-6 space-y-1.5 my-2.5 first:mt-0 last:mb-0 text-slate-800 [ul_&]:mt-1.5 [ul_&]:mb-1 [ol_&]:mt-1.5 [ol_&]:mb-1">
          {children}
        </ol>
      ),
      li: ({ children }) => (
        <li
          className={`${baseText} pl-0.5 break-words marker:text-slate-600 marker:font-semibold`}
        >
          {withCitations(children)}
        </li>
      ),
      blockquote: ({ children }) => (
        <blockquote className="my-3 pl-4 pr-3 py-2 border-l-4 border-teal-600 bg-teal-50/50 rounded-r-lg text-slate-700 italic space-y-1">
          {children}
        </blockquote>
      ),
      hr: () => <hr className="my-4 border-t border-slate-200" />,
      pre: ({ children }) => (
        <pre className="my-3 p-3.5 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto max-w-full leading-relaxed">
          {children}
        </pre>
      ),
      code: ({ children }) => (
        <code className="font-mono text-[0.875em] bg-slate-100 text-[#0F294A] px-1.5 py-0.5 rounded border border-slate-200 break-words [pre_&]:bg-transparent [pre_&]:text-slate-100 [pre_&]:p-0 [pre_&]:border-0 [pre_&]:text-xs">
          {children}
        </code>
      ),
      a: ({ href, children }) => {
        const safeHref = href ? sanitizeMarkdownUrl(href) : '';
        if (!safeHref) {
          return <span className="text-slate-800">{children}</span>;
        }
        if (safeHref.startsWith('/')) {
          return (
            <Link
              to={safeHref}
              className="text-blue-700 hover:text-blue-800 font-medium underline underline-offset-2 break-words"
            >
              {children}
            </Link>
          );
        }
        if (safeHref.startsWith('#')) {
          return (
            <a
              href={safeHref}
              className="text-blue-700 hover:text-blue-800 font-medium underline underline-offset-2 break-words"
            >
              {children}
            </a>
          );
        }
        return (
          <a
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-700 hover:text-blue-800 font-medium underline underline-offset-2 break-words"
          >
            {children}
          </a>
        );
      },
      table: ({ children }) => (
        <div className="my-3 w-full max-w-full overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-2xs">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            {children}
          </table>
        </div>
      ),
      thead: ({ children }) => (
        <thead className="bg-[#0F294A]/5 border-b border-slate-200">
          {children}
        </thead>
      ),
      tbody: ({ children }) => <tbody className="divide-y divide-slate-100">{children}</tbody>,
      tr: ({ children }) => (
        <tr className="even:bg-slate-50/60 hover:bg-slate-50/90 transition-colors">
          {children}
        </tr>
      ),
      th: ({ children, style }) => (
        <th
          style={style}
          className="px-3 py-2.5 font-bold text-[#0F294A] align-top border-b border-slate-200 whitespace-nowrap sm:whitespace-normal break-words"
        >
          {withCitations(children)}
        </th>
      ),
      td: ({ children, style }) => (
        <td
          style={style}
          className="px-3 py-2.5 text-slate-700 align-top break-words"
        >
          {withCitations(children)}
        </td>
      ),
    };
  }, [compact, docMap, onLegalSourceClick]);

  if (!normalized) {
    return emptyFallback ? <>{emptyFallback}</> : null;
  }

  return (
    <div className={`min-w-0 max-w-full break-words ${className}`}>
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        urlTransform={sanitizeMarkdownUrl}
        components={components}
      >
        {normalized}
      </Markdown>
    </div>
  );
};
