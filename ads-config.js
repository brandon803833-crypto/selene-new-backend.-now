/* Lunar — Live Adsterra (and optional AdSense / Custom) Ad Configuration
 * ======================================================================
 * Adsterra is ON across all clean side & bottom placements using the live
 * unit snippets configured in the Adsterra dashboard.
 *
 * Edit ONLY this file to change unit keys/URLs, switch providers, or toggle
 * individual placements. Never paste raw ad snippets into index.html.
 *
 * Safety rules:
 *   - Ads load ONLY on top-level Lunar pages (never inside iframes or
 *     proxied third-party pages inside #frame).
 *   - Each Adsterra iframe banner runs in its own isolated srcdoc iframe so
 *     multiple banners on one page never overwrite each other's atOptions.
 */
window.LUNAR_ADS = {
  // Default OFF — live density preset (none | few | some | many) is controlled
  // server-side via GET /api/ads-config (node scripts/ads-mode.mjs <preset>).
  enabled: false,

  // Active ad network: "adsterra" | "adsense" | "custom"
  provider: "adsterra",

  // Optional fallback provider: null | "adsense" | "custom"
  fallback: null,

  // Toggle individual placements on or off
  placements: {
    popunder: false,   // Disabled: prevents click-hijack popunder takeovers
    socialBar: false,  // Disabled: prevents full-screen interstitial overlays
    home: true,        // Homepage horizontal Native Banner (4:1)
    homeBottom: true,  // Homepage bottom 728x90 / 468x60 / 320x50 leaderboard
    leftRail: true,    // Left desktop skyscraper (160x600, or 160x300 on short screens)
    rightRail: true,   // Right desktop skyscraper (160x600, or 160x300 on short screens)
    appsBottom: true,  // Bottom 300x250 rectangle in Apps view
    gamesBottom: true, // Bottom 728x90 / 468x60 / 320x50 leaderboard in Games view
    gameLeft: true,    // Left skyscraper beside active game (160x600 / 160x300)
    gameRight: true,   // Right skyscraper beside active game (160x600 / 160x300)
    gameViewer: true,  // Bottom 728x90 / 468x60 / 320x50 bar below active game
    chat: true,        // Compact 160x300 banner in full-screen Chat sidebar
    gamesFeed: true,   // In-feed ads between game tiles (every 16 games)
    proxyLeft: true,   // Left skyscraper beside the proxy browser (160x600 / 160x300)
    proxyRight: true,  // Right skyscraper beside the proxy browser (160x300)
    proxyBottom: true  // Bottom 728x90 / 468x60 / 320x50 bar below the proxy browser
  },

  // Refresh visible Adsterra banner slots every N seconds while the tab is active
  // (keeps long gaming/browsing sessions earning fresh impressions; 0 disables).
  refreshSeconds: 60,

  // Progressive ad ramp-up: start with 0 ads for a clean first impression,
  // then gradually unlock more placements as cumulative active time grows.
  rampUp: {
    enabled: true,
    stages: [
      { afterSeconds: 45,  placements: ["homeBottom", "appsBottom", "gamesBottom", "gameViewer", "proxyBottom"] },
      { afterSeconds: 150, placements: ["leftRail", "rightRail", "gameLeft", "gameRight", "proxyLeft", "proxyRight", "gamesFeed", "chat"] },
      { afterSeconds: 300, placements: ["home"] }
    ]
  },

  // 1. Adsterra display units (popunder, socialBar, and directLink removed to reduce Safe Browsing risk)
  adsterra: {
    popunderSrc: "",
    socialBarSrc: "",
    directLink: "",

    // Native Banner 4:1 (homepage #ad-slot & guide pages)
    native: {
      containerId: "container-27dccd2642bcd1f1ffee4834c67fd7ca",
      src: "https://bicea.org/21/27dccd2642bcd1f1ffee4834c67fd7ca"
    },

    // Display iframe banners (isolated per slot so atOptions never collide)
    banners: {
      banner728x90: {
        key: "44ee6a641430923f4e193f8b5a81f91e",
        src: "https://bicea.org/22/44ee6a641430923f4e193f8b5a81f91e",
        width: 728,
        height: 90
      },
      banner468x60: {
        key: "787445e87ce8ec38fff07a9a6bfd3b83",
        src: "https://bicea.org/22/787445e87ce8ec38fff07a9a6bfd3b83",
        width: 468,
        height: 60
      },
      banner320x50: {
        key: "68def12c03c1ca2c7b8a865f9616cc39",
        src: "https://bicea.org/22/68def12c03c1ca2c7b8a865f9616cc39",
        width: 320,
        height: 50
      },
      banner160x300: {
        key: "bb4827c9feee04ee1c09f3581c367d26",
        src: "https://bicea.org/22/bb4827c9feee04ee1c09f3581c367d26",
        width: 160,
        height: 300
      },
      banner160x600: {
        key: "8ad099ebc480974690714ebf0b8fa8be",
        src: "https://bicea.org/22/8ad099ebc480974690714ebf0b8fa8be",
        width: 160,
        height: 600
      },
      banner300x250: {
        key: "ecf27fd12d9cc052a651c58eaa2ff832",
        src: "https://bicea.org/22/ecf27fd12d9cc052a651c58eaa2ff832",
        width: 300,
        height: 250
      }
    }
  },

  // 2. Google AdSense (kept ready if you ever switch provider to "adsense")
  adsense: {
    client: "ca-pub-8494521897080567",
    slot: "9051116280",
    slots: {}
  },

  // 3. Optional custom HTML banner
  custom: {
    html: "",
    slots: {}
  }
};
