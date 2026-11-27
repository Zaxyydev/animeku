// Nontonime server: serves the site + proxies the API (fixes CORS) and images (fixes http/https mixed content).
const http = require("http"), fs = require("fs"), path = require("path");
const PORT = process.env.PORT || 3000;
const UPSTREAM = "https://api.zyvor.my.id/api/anime/";
const SOURCES = new Set(["anichin-help","anichi","animeav1","animein","animeindo","animeku","animexin"]);
const send = (res, code, body, type = "text/plain") => { res.writeHead(code, { "Content-Type": type }); res.end(body); };
const readBody = req => new Promise((ok, no) => {
  let b = ""; req.on("data", c => { b += c; if (b.length > 1e5) req.destroy(); });
  req.on("end", () => ok(b)); req.on("error", no);
});

http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://localhost");
  try {
    if (req.method === "POST" && u.pathname.startsWith("/api/")) {
      const s = u.pathname.slice(5);
      if (!SOURCES.has(s)) return send(res, 404, "Unknown source");
      const r = await fetch(UPSTREAM + s, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: await readBody(req), signal: AbortSignal.timeout(25000),
      });
      return send(res, r.status, await r.text(), "application/json");
    }
    if (u.pathname === "/img") {
      const t = u.searchParams.get("u") || "";
      if (!/^https?:\/\//.test(t)) return send(res, 400, "Bad url");
      const r = await fetch(t, { signal: AbortSignal.timeout(10000) });
      const type = r.headers.get("content-type") || "";
      if (!r.ok || !type.startsWith("image/")) return send(res, 404, "Not an image");
      res.writeHead(200, { "Content-Type": type, "Cache-Control": "public, max-age=86400" });
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    if (u.pathname === "/") return send(res, 200, fs.readFileSync(path.join(__dirname, "public", "index.html")), "text/html; charset=utf-8");
    send(res, 404, "Not found");
  } catch (e) { send(res, 502, JSON.stringify({ error: e.message }), "application/json"); }
}).listen(PORT, () => console.log("Nontonime jalan di http://localhost:" + PORT));
