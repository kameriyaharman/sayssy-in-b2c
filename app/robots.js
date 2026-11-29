export default function robots() {
  const site = process.env.SITE_URL || 'https://sayssy.in';
  return { rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api', '/checkout', '/cart', '/order'] }], sitemap: `${site}/sitemap.xml` };
}
