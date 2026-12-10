const { frontendUrl } = require("./config/publicSite.json");

module.exports = {
  siteUrl: frontendUrl,
  generateRobotsTxt: false,
  generateIndexSitemap: true,
  exclude: ['/token-history', '/files', '/icon.svg'],
  changefreq: 'weekly',
  priority: 0.7,
  sitemapSize: 5000,
};
