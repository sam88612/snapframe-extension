// Monetization & Sponsor Configuration for SnapFrame
// 100% Chrome Web Store compliant: sponsors/upgrades appear ONLY inside SnapFrame's own Studio tab.

export const MONETIZATION = {
  // Optional Pro checkout URL (Lemon Squeezy / Gumroad / Stripe Payment Link)
  // Leave blank to show a "Coming Soon / Contact" message or plug in your live checkout URL.
  proCheckoutUrl: "https://your-store.lemonsqueezy.com/checkout/buy/snapframe-pro",
  // Lemon Squeezy license validation endpoint (works out of the box when you sell via Lemon Squeezy)
  licenseValidateApi: "https://api.lemonsqueezy.com/v1/licenses/validate",
  // Set to true to keep Pro features free during initial launch to gather 5-star reviews faster
  freeLaunchPromo: false,

  // Tasteful non-intrusive affiliate/sponsor card shown at the bottom of the Studio sidebar.
  // Replace with your real affiliate link (e.g., Hosting, VPN, Notion, Cloudflare, SaaS tools).
  sponsorCard: {
    enabled: true,
    badge: "RECOMMENDED",
    title: "Need fast global hosting?",
    desc: "Deploy your sites & tools in seconds with generous free tiers.",
    cta: "Explore Tools →",
    url: "https://pages.cloudflare.com/",
  },
};

export const GRADIENTS = [
  { id: "aurora",   name: "Aurora",   colors: ["#0ea5e9", "#6366f1", "#a855f7"], angle: 135 },
  { id: "sunset",   name: "Sunset",   colors: ["#f43f5e", "#fb923c", "#facc15"], angle: 135 },
  { id: "emerald",  name: "Emerald",  colors: ["#10b981", "#06b6d4", "#3b82f6"], angle: 130 },
  { id: "obsidian", name: "Obsidian", colors: ["#0f172a", "#1e293b", "#334155"], angle: 145 },
  { id: "peach",    name: "Peach",    colors: ["#ff758c", "#ff7eb3", "#fad0c4"], angle: 125 },
  { id: "cyber",    name: "Cyber",    colors: ["#ec4899", "#8b5cf6", "#06b6d4"], angle: 140 },
  { id: "mint",     name: "Mint",     colors: ["#a7f3d0", "#6ee7b7", "#38bdf8"], angle: 135 },
  { id: "gold",     name: "Gold",     colors: ["#fde047", "#f59e0b", "#ea580c"], angle: 135 },
  { id: "clean",    name: "Clean",    colors: ["#f1f5f9", "#e2e8f0", "#cbd5e1"], angle: 135 },
  { id: "midnight", name: "Midnight", colors: ["#020617", "#1e1b4b", "#312e81"], angle: 140 },
];
