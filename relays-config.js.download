/* Lunar — the public Wisp relays used by Settings → Relay → Auto.
 *
 * The ONE place to add or remove a relay. The browser (proxy.js) probes all of
 * them at once and uses the fastest; Lunar's own relay is always the last
 * resort. The server reads this same file (src/relays.mjs) for the owner's
 * relay health view and to accept relay ids in stats. Visitors never see
 * these names or URLs in the UI — only "Public relay" / "Lunar" / "Custom".
 *
 * id:  short, lowercase, stable (it's the key in stats). url: wss:// only.
 *
 * Lunar's OWN relay servers (docs/relay-node.md) are in the same list with
 * own: true and a region. Browsers try them before the public ones, show them
 * as "Lunar", and send the relay pass with them. Add or remove them with
 * `npm run relay -- add <id> <wss-url> [region]` / `remove <id>` / `list`.
 */
window.LUNAR_RELAYS = [
  { id: "holywisp", url: "wss://holywisp.fracit.al/", by: "Fracital" },
  { id: "wispbaby", url: "wss://wisp.baby/", by: "Fracital" },
  { id: "freewisp", url: "wss://wisp.freewisp.org/", by: "@ohonbob" },
  { id: "webmc", url: "wss://webmc.xyz/api/wisp" },
  { id: "webmc-wisp", url: "wss://wisp.webmc.xyz/" },
  { id: "holyunblocker", url: "wss://holyunblocker.org/wisp/" },
  { id: "fern", url: "wss://fern.best/wisp/" },
  { id: "lunar-1", url: "wss://cdn.seleneon.top/", region: "US East", own: true },
];
// Removed Dec 2026: q13x-eu / q13x-us accepted the WebSocket but dropped every
// TLS handshake ("tls handshake eof"). Check a relay with `npm run smoke`
// before adding it.
