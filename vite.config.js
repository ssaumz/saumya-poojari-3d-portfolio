import { defineConfig } from 'vite';

// The Recruiter view is written out as plain HTML, so it opens fast and works without JavaScript.
const recruiterPage = {
  name: 'recruiter-page',
  transformIndexHtml: {
    order: 'pre',
    async handler(html, ctx) {
      if (!html.includes('<!--content-->')) return html;
      const module = ctx.server ? await ctx.server.ssrLoadModule('/src/recruiter/render.js') : await import('./src/recruiter/render.js');
      return html.replace('<!--content-->', () => module.render());
    },
  },
};

export default defineConfig({
  base: './', // relative paths, so the build works on any host or subfolder
  plugins: [recruiterPage],
  server: { open: true },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 800, // three.js is most of the 3D code. It has a file of its own, which stays in the visitor's cache when the site changes
    rolldownOptions: { input: { world: 'index.html', recruiter: 'recruiter/index.html' }, output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three/ }] } } },
  },
});
