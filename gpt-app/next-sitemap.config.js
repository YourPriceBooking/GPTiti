// eslint-disable-next-line @typescript-eslint/no-require-imports -- next-sitemap loads this config as CommonJS.
const { frontendUrl } = require("./config/publicSite.json");

module.exports = {
  siteUrl: frontendUrl,
  generateRobotsTxt: false,
  generateIndexSitemap: true,
  exclude: ['/token-history', '/files', '/icon.svg', '/ai-models-guide/*/preview.png', '/ai-models-guide/open-tickets.png'],
  changefreq: 'weekly',
  priority: 0.7,
  sitemapSize: 5000,
};
