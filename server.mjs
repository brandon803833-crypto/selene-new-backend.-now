import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import express from "express";
import { scramjetPath } from "@mercuryworkshop/scramjet/path";
import { server as wisp } from "@mercuryworkshop/wisp-js/server";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = here;
const dirOf = (name) => path.dirname(require.resolve(name));
const app = express();

// Scramjet uses service workers, WebAssembly and cross-origin isolation.
app.use((_req, res, next) => {
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Embedder-Policy", "credentialless");
  res.setHeader("X-Content-Type-Options", "nosniff");
  next();
});

// Browser-side Scramjet runtime files. These paths match Selene's proxy.js.
app.use("/scram", express.static(scramjetPath, { fallthrough: false, setHeaders(res) {
  res.setHeader("Cache-Control", "public, max-age=3600");
}}));
app.use("/scram-controller", express.static(dirOf("@mercuryworkshop/scramjet-controller"), { fallthrough: false }));
app.use("/scram-utils", express.static(dirOf("@mercuryworkshop/scramjet-utils"), { fallthrough: false }));
app.use("/scram-epoxy", express.static(dirOf("@mercuryworkshop/epoxy-transport"), { fallthrough: false }));
app.use("/scram-libcurl", express.static(dirOf("@mercuryworkshop/libcurl-transport"), { fallthrough: false }));

// The worker must live at the site root so its /scramjet/ scope is allowed.
app.get("/scram-sw.js", (_req, res) => {
  res.setHeader("Content-Type", "application/javascript; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache");
  res.sendFile(path.join(here, "scram-sw.js"));
});

// Health check for Render and a quick browser test.
app.get("/health", (_req, res) => res.json({ ok: true, service: "selene-scramjet-backend" }));

// Serve the supplied Selene frontend and its supporting files.
app.use(express.static(publicDir, { index: "index.html", extensions: ["html"] }));

const server = http.createServer(app);
server.on("upgrade", (req, socket, head) => {
  const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
  if (pathname === "/wisp/") {
    req.url = pathname;
    wisp.routeRequest(req, socket, head);
    return;
  }
  socket.end();
});

const port = Number(process.env.PORT || 3000);
server.listen(port, "0.0.0.0", () => {
  console.log(`Selene server listening on ${port}`);
});
