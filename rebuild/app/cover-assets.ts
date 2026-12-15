const prefix = '/assets/manual-cats/2026/manual-cats-capa-digital-2026';
export const coverMobileSrcSet = [480, 768, 961].map(width => `${prefix}-w${width}.webp ${width}w`).join(', ');
export const coverMobileSizes = 'calc(100vw - 24px)';
