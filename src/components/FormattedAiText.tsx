import { Fragment, memo } from 'react';

function renderInlineFormatting(line: string, keyPrefix: string) {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong
          key={`${keyPrefix}-${idx}`}
          className="font-semibold text-ui-text"
        >
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={`${keyPrefix}-${idx}`}
          className="rounded bg-ui-subtle px-1.5 py-0.5 font-mono text-[12px] text-ui-accent-text"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={`${keyPrefix}-${idx}`}>{part}</Fragment>;
  });
}

export const FormattedAiText = memo(function FormattedAiText({
  text,
  compact = false,
}: {
  text: string;
  compact?: boolean;
}) {
  const blocks = text.split(/(```[\s\S]*?```)/g);

  return (
    <div
      className={
        compact
          ? 'space-y-1.5 text-xs leading-relaxed text-ui-text sm:text-sm'
          : 'space-y-2.5 text-sm leading-relaxed text-ui-text'
      }
    >
      {blocks.map((block, bIdx) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const inner = block.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, '');
          return (
            <pre
              key={`code-${bIdx}`}
              className="overflow-x-auto rounded-xl border border-ui-border bg-ui-subtle p-3 font-mono text-xs text-ui-text"
            >
              <code>{inner}</code>
            </pre>
          );
        }

        const lines = block.split('\n');
        return (
          <div key={`blk-${bIdx}`} className={compact ? 'space-y-1' : 'space-y-1.5'}>
            {lines.map((rawLine, lIdx) => {
              const line = rawLine.trimEnd();
              if (!line.trim()) {
                return <div key={`sp-${bIdx}-${lIdx}`} className="h-1" />;
              }

              const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
              if (headingMatch) {
                return (
                  <p
                    key={`hd-${bIdx}-${lIdx}`}
                    className={`font-display pt-1 font-bold text-ui-text ${
                      compact ? 'text-sm' : 'text-base'
                    }`}
                  >
                    {renderInlineFormatting(
                      headingMatch[2],
                      `h-${bIdx}-${lIdx}`
                    )}
                  </p>
                );
              }

              const bulletMatch = line.match(/^\s*[-*•]\s+(.*)$/);
              if (bulletMatch) {
                return (
                  <div
                    key={`bl-${bIdx}-${lIdx}`}
                    className="flex items-start gap-2 pl-1"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-ui-accent"
                    />
                    <span className="flex-1">
                      {renderInlineFormatting(
                        bulletMatch[1],
                        `b-${bIdx}-${lIdx}`
                      )}
                    </span>
                  </div>
                );
              }

              const numMatch = line.match(/^\s*(\d+\.)\s+(.*)$/);
              if (numMatch) {
                return (
                  <div
                    key={`nm-${bIdx}-${lIdx}`}
                    className="flex items-start gap-2 pl-1"
                  >
                    <span className="pt-0.5 font-mono text-xs font-semibold text-ui-accent-text tabular-nums">
                      {numMatch[1]}
                    </span>
                    <span className="flex-1">
                      {renderInlineFormatting(
                        numMatch[2],
                        `n-${bIdx}-${lIdx}`
                      )}
                    </span>
                  </div>
                );
              }

              return (
                <p key={`p-${bIdx}-${lIdx}`}>
                  {renderInlineFormatting(line, `p-${bIdx}-${lIdx}`)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
});
