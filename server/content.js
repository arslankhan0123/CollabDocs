import sanitizeHtml from 'sanitize-html';
import { marked } from 'marked';
import mammoth from 'mammoth';

export const SUPPORTED_EXTENSIONS = ['.txt', '.md', '.docx'];
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

// Allow only the structures the editor can produce. Everything else is stripped.
export function clean(html) {
  return sanitizeHtml(html, {
    allowedTags: ['p', 'br', 'h1', 'h2', 'h3', 'strong', 'em', 'u', 's', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'hr'],
    allowedAttributes: { ol: ['start'] },
    transformTags: { b: 'strong', i: 'em', h4: 'h3', h5: 'h3', h6: 'h3' },
  });
}

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function fileToHtml(filename, buffer) {
  const ext = filename.slice(filename.lastIndexOf('.')).toLowerCase();
  if (ext === '.docx') {
    const { value } = await mammoth.convertToHtml({ buffer }, { styleMap: ['u => u'] });
    return clean(value);
  }
  if (ext === '.md' || ext === '.txt') {
    if (buffer.includes(0)) throw new Error('This file is not plain text.');
    const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
    if (ext === '.md') return clean(await marked.parse(text));
    return text.split(/\r?\n/).map((line) => `<p>${escape(line)}</p>`).join('');
  }
  throw new Error(`Unsupported file type. Use ${SUPPORTED_EXTENSIONS.join(', ')}.`);
}
