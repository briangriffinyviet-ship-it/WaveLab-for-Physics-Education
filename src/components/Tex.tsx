import katex from 'katex';
import { useMemo } from 'react';

interface TexProps {
  latex: string;
  block?: boolean;
  className?: string;
}

/**
 * Static formula rendering through KaTeX. Formula strings are built by the
 * application from validated numeric parameters; user-supplied source names
 * are deliberately never interpolated into TeX.
 */
export function Tex({ latex, block = false, className }: TexProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode: block,
        throwOnError: false,
        strict: 'ignore',
        trust: false,
        output: 'htmlAndMathml',
      });
    } catch {
      return '';
    }
  }, [latex, block]);

  return (
    <span
      className={className ? `tex ${className}` : 'tex'}
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
