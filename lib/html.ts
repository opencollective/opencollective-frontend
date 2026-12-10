import sanitizeHtml from 'sanitize-html';

export const stripHTML = (htmlContent: string) => sanitizeHtml(htmlContent, { allowedTags: [], allowedAttributes: {} });
