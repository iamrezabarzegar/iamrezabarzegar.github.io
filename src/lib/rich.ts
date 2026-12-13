import katex from 'katex';

/**
 * Build-time rendering of the small text markup used in content files:
 * $inline math$, $$display math$$, **strong**, *emphasis*, `code`, [label](href),
 * paragraphs separated by blank lines and "- " list items. Math errors fail the build.
 */

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function tex(src: string, display = false): string {
  return katex.renderToString(src, { displayMode: display, throwOnError: true, output: 'htmlAndMathml', strict: 'ignore' });
}

export function inline(text: string): string {
  const parts: string[] = [];
  const hold = (html: string) => {
    parts.push(html);
    return `\u0000${parts.length - 1}\u0000`;
  };
  let t = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, m: string) => hold(tex(m, true)));
  t = t.replace(/\$([^$\n]+?)\$/g, (_, m: string) => hold(tex(m)));
  t = esc(t);
  t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[\s(])\*(\S(?:[^*\n]*\S)?)\*(?=[\s.,;:)!?]|$)/g, '$1<em>$2</em>');
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, href: string) => {
    const external = /^https?:/.test(href);
    return `<a href="${href}"${external ? ' class="ext"' : ''}>${label}</a>`;
  });
  return t.replace(/\u0000(\d+)\u0000/g, (_, i: string) => parts[Number(i)]);
}

export function blocks(text: string): string {
  return text
    .trim()
    .split(/\n\s*\n/)
    .map((para) => {
      const p = para.trim();
      const lines = p.split('\n');
      if (lines.every((l) => /^\s*-\s+/.test(l))) {
        return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^\s*-\s+/, ''))}</li>`).join('')}</ul>`;
      }
      if (/^\$\$[\s\S]*\$\$$/.test(p)) return `<div class="math-block">${inline(p)}</div>`;
      return `<p>${inline(lines.join(' '))}</p>`;
    })
    .join('\n');
}

/** Plain text for meta descriptions: strips markup and math delimiters. */
export function plain(text: string): string {
  return text
    .replace(/\$\$?([^$]+)\$\$?/g, '$1')
    .replace(/\*\*|`/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}
