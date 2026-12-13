// Vercel serverless function: runs the same Express app as server/index.ts.
// server_dist/app.cjs is built by `npm run vercel-build` (esbuild) before functions are packaged.
// vercel.json rewrites /api/*, /admin, /uploads/* and /get-app here.
const { createApp } = require("../server_dist/app.cjs");

const ready = createApp().then(({ app }) => app);

module.exports = async (req, res) => {
  const app = await ready;
  return app(req, res);
};
