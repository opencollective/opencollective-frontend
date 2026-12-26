import React from 'react';
import { Markup } from 'interweave';

import { cn } from '@/lib/utils';

/**
 * Renders a search highlight (HTML with `<mark>` tags, as returned by the API), or `fallback` as plain text when the
 * field has no highlight.
 */
export function Highlight({
  content,
  fallback,
  className,
}: {
  content?: string | null;
  fallback?: React.ReactNode;
  className?: string;
}) {
  if (!content) {
    return <span className={className}>{fallback}</span>;
  }

  return (
    <Markup
      className={cn(
        '[&_mark]:relative [&_mark]:rounded-sm [&_mark]:bg-amber-200/30 [&_mark]:text-amber-950 [&_mark]:shadow-[0_0_0_2px_color-mix(in_oklab,var(--color-amber-200)_30%,transparent)]',
        className,
      )}
      allowList={['mark']}
      content={content}
      // Highlights only mark the matched text: `<mark>` keeps none of its attributes
      transform={(node, children) => (node.tagName.toLowerCase() === 'mark' ? <mark>{children}</mark> : undefined)}
    />
  );
}
