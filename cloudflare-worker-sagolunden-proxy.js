// Cloudflare Worker proxy for sagolunden.axenhorn.app.
// Same pattern as axenhorn-ai-proxy (ai.axenhorn.app): the Worker
// fetches from the One.com origin https://sagolunden.axenhorn.se and
// serves it as https://sagolunden.axenhorn.app (attached as a Custom
// Domain — do NOT create a placeholder AAAA record for the .app
// address, it blocks attaching the Custom Domain).
// Unlike the forum, the origin serves from its webroot directly, so
// no path prefix is added. The origin's .htaccess sends direct .se
// visits to .app with 308, except requests via this proxy (it sets
// X-Forwarded-Host: sagolunden.axenhorn.app).
const ORIGIN = "https://sagolunden.axenhorn.se";
const PUBLIC = "https://sagolunden.axenhorn.app";
export default {
  async fetch(request) {
    const incoming = new URL(request.url);
    if (incoming.origin !== PUBLIC) {
      const canonical = new URL(PUBLIC);
      canonical.pathname = incoming.pathname;
      canonical.search = incoming.search;
      return Response.redirect(canonical.href, 308);
    }
    const target = new URL(ORIGIN);
    target.pathname = incoming.pathname;
    // Varnish på One.com cachar origin-svar utan att variera på
    // X-Forwarded-Host: utan detta skulle proxyns 200-svar för "/"
    // läcka ut till vanliga .se-besökare (som ska få 308). Därför
    // hämtas origin alltid med ?__axproxy=1, så proxyns cacheposter
    // aldrig kolliderar med vanliga förfrågningar. Apache ignorerar
    // parametern för statiska filer.
    target.search = incoming.search
      ? incoming.search + "&__axproxy=1"
      : "?__axproxy=1";
    const headers = new Headers(request.headers);
    headers.delete("host");
    headers.set("X-Forwarded-Host", incoming.host);
    headers.set("X-Forwarded-Proto", "https");
    if (headers.get("origin") === incoming.origin) headers.set("origin", ORIGIN);
    headers.set("X-Axenhorn-Proxy", incoming.host);
    // OBS: 'cache' får inte skickas med i init — Workers kastar
    // "The 'cache' field on 'RequestInitializerDict' is not implemented".
    const init = { method: request.method, headers, redirect: "manual" };
    if (!["GET", "HEAD"].includes(request.method)) init.body = request.body;
    try {
      const upstream = await fetch(target.href, init);
      const result = new Headers(upstream.headers);
      const location = result.get("location");
      if (location) {
        const redirect = new URL(location, target);
        if (redirect.origin === ORIGIN) {
          redirect.protocol = "https:";
          redirect.host = incoming.host;
          result.set("location", redirect.href);
        }
      }
      return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: result });
    } catch {
      return new Response("Sagolunden kan inte nå webbhotellet just nu. Försök igen om en stund.", { status: 502 });
    }
  }
};
