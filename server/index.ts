import "dotenv/config";
import { createApp } from "./app";

(async () => {
  const { server } = await createApp();

  const port = parseInt(process.env.PORT || "5000", 10);
  const host = process.env.HOST || "0.0.0.0";
  server.listen({ port, host }, () => {
    console.log(`express server serving on port ${port}`);
  });
})();
