// Vercel serverless function: runs the same Express app as server/index.ts.
// server_dist/app.cjs is built by `npm run vercel-build` (esbuild) before functions are packaged.
// vercel.json rewrites /api/*, /admin, /uploads/* and /get-app here.
//
// If the app can't start (missing or malformed env var, bad credentials JSON, …) every request
// gets a plain 500 and the error is printed to the function log (never to the response).

let ready = null;

function start() {
  if (!ready) {
    ready = Promise.resolve()
      .then(() => require("../server_dist/app.cjs").createApp())
      .then(({ app }) => app)
      .catch((err) => {
        console.error("API failed to start:", (err && err.message) || err);
        ready = null; // try again on the next request
        throw err;
      });
  }
  return ready;
}

module.exports = async (req, res) => {
  let app;
  try {
    app = await start();
  } catch (err) {
    res.statusCode = 500;
    res.setHeader("content-type", "application/json");
    // Never put the reason in the response: it can contain env values. It is in the function log.
    res.end(JSON.stringify({ error: "API failed to start. See the Vercel function log for the reason." }));
    return;
  }
  return app(req, res);
};
