import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { remarkAutoLink } from './src/plugins/remarkAutoLink.mjs';

export default defineConfig({
  site: 'https://www.cmnafi.com',
  integrations: [mdx(), sitemap()],
  markdown: {
    syntaxHighlight: 'shiki',
    remarkPlugins: [remarkAutoLink]
  },
  redirects: {
    '/blog': '/field-notes',
    '/field-notes/seven-to-defend-swat-vs-royal-phoenix': '/field-notes/seven-to-defend-swat-vs-hurricanes/',
    '/projects': '/garage',
    '/projects/field-notes': '/field-notes'
  }
});
