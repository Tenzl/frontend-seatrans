export function contentSecurityPolicy(nonce: string, development: boolean) {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""} https://challenges.cloudflare.com https://www.googletagmanager.com`,
    `style-src 'self' ${development ? "'unsafe-inline'" : `'nonce-${nonce}'`} https://fonts.googleapis.com`,
    "style-src-attr 'unsafe-inline'",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://res.cloudinary.com https://images.unsplash.com https://www.google-analytics.com",
    "frame-src 'self' blob: https://challenges.cloudflare.com https://www.google.com https://maps.google.com",
    `connect-src 'self' https://challenges.cloudflare.com https://www.google-analytics.com https://region1.google-analytics.com${development ? " ws: http://127.0.0.1:* http://localhost:*" : ""}${process.env.NEXT_PUBLIC_INQUIRY_UPLOAD_ORIGIN ? ` ${new URL(process.env.NEXT_PUBLIC_INQUIRY_UPLOAD_ORIGIN).origin}` : ""}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
  ].join("; ");
}
