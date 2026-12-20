export interface FounderEntry {
  name: string;
  title: string;
  bio: string[];
  linkedin?: string;
  email?: string;
  photo?: string;
}

export interface ContactEntry {
  email: string;
  linkedin?: string;
}

export interface NormalizedSiteContent {
  site_url: string;
  stealth: boolean;
  banking_site_url: string;
  meta: {
    title: string;
    description: string;
    case_study_title: string;
    case_study_description: string;
  };
  contact: ContactEntry;
  founders: FounderEntry[];
}

export const ARROW_ICON_SVG =
  '<svg class="arrow-icon" viewBox="0 0 15 15" aria-hidden="true"><path d="M3 12L12 3M5 3H12V10"/></svg>';

export const ARROW_LEFT_ICON_SVG =
  '<svg class="arrow-icon" viewBox="0 0 15 15" aria-hidden="true"><path d="M12 7.5H3M7 3.5L3 7.5L7 11.5"/></svg>';

export function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

const TODO = "TODO:";

export function isTodo(v: unknown): v is string {
  return typeof v === "string" && v.startsWith(TODO);
}

export function textOrTodo(v: string): string {
  return isTodo(v) ? `<span class="todo">${esc(v)}</span>` : esc(v);
}

export interface PageShellOptions {
  title: string;
  description: string;
  canonicalPath: string;
  assetPrefix: string;
  homeHref: string;
  snapshotStamp?: string;
  navLinks: Array<{ href: string; label: string }>;
  buildMode: "preview" | "release";
  stealth: boolean;
  siteUrl: string;
  ogAlt: string;
  heroHtml?: string;
  mainHtml: string;
  footerNote: string;
}

export function renderPageShell(opts: PageShellOptions): string {
  const robots = opts.buildMode === "release" && !opts.stealth ? "index, follow" : "noindex, nofollow";
  const banner =
    opts.buildMode === "release"
      ? ""
      : '    <p class="preview-banner" role="note">Preview build. Items marked TODO: are placeholders; do not share this link.</p>\n';
  const ogUrl = `${opts.siteUrl}${opts.canonicalPath}`;
  const ogImage = `${opts.siteUrl}/og.png`;
  const p = opts.assetPrefix;

  const stampHtml = opts.snapshotStamp
    ? `\n          <p class="snapshot-stamp">${esc(opts.snapshotStamp)}</p>`
    : "";

  const navClass = opts.navLinks.length > 5 ? "top-nav top-nav--dense" : "top-nav";
  const navHtml = opts.navLinks
    .map((item) => `          <a href="${esc(item.href)}">${esc(item.label)}</a>`)
    .join("\n");

  const heroSection = opts.heroHtml ? `\n${opts.heroHtml}\n` : "\n";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="site-build" content="${opts.buildMode}">
<meta name="sieve-build" content="${opts.buildMode}">
<title>${esc(opts.title)}</title>
<meta name="description" content="${esc(opts.description)}">
<meta name="robots" content="${robots}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Sieve Technology">
<meta property="og:title" content="${esc(opts.title)}">
<meta property="og:description" content="${esc(opts.description)}">
<meta property="og:url" content="${esc(ogUrl)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(opts.ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(opts.title)}">
<meta name="twitter:description" content="${esc(opts.description)}">
<meta name="twitter:image" content="${esc(ogImage)}">
<link rel="icon" href="${esc(p)}favicon.ico" sizes="16x16 32x32 48x48">
<link rel="apple-touch-icon" href="${esc(p)}brand/apple-touch-icon-180.png">
<link rel="stylesheet" href="${esc(p)}brand/sieve.css">
<link rel="stylesheet" href="${esc(p)}style.css">
</head>
<body id="top">
<a class="skip-link" href="#main">Skip to main content</a>

<div class="hero-field-shell">
  <header class="site-header">
${banner}    <div class="header-inner">
      <div class="wrap header-row">
        <div class="header-brand-group">
          <a class="brand-link" href="${esc(opts.homeHref)}" aria-label="Sieve Technology — Home">
            <img class="logo-light" src="${esc(p)}brand/sieve-lockup-color.svg" alt="" width="184" height="24">
            <img class="logo-dark" src="${esc(p)}brand/sieve-lockup-reverse.svg" alt="" width="184" height="24">
          </a>${stampHtml}
        </div>
        <nav class="${navClass}" aria-label="Sections">
${navHtml}
        </nav>
      </div>
    </div>
  </header>${heroSection}</div>

<main id="main">
${opts.mainHtml}
</main>

<footer class="site-footer">
  <div class="wrap footer-row">
    <p>${esc(opts.footerNote)}</p>
    <p><a href="#top">Back to top</a></p>
  </div>
</footer>
</body>
</html>
`;
}

export function renderFoundersBlock(
  founders: Array<{ founder: FounderEntry; photoHref: string | null }>,
): string {
  const rows = founders.map(({ founder: f, photoHref }) => {
    const img = photoHref
      ? `          <img class="founder-photo" src="${esc(photoHref)}" alt="${esc(f.name)}" width="96" height="96">\n`
      : "";
    const bio = f.bio.map(textOrTodo).join(" ");
    const link = !f.linkedin
      ? ""
      : isTodo(f.linkedin)
        ? `\n          <p class="founder-link">${textOrTodo(f.linkedin)}</p>`
        : `\n          <p class="founder-link"><a href="${esc(f.linkedin)}">LinkedIn profile</a></p>`;
    return `      <article class="founder founder-row">
        <div class="founder-meta">
${img}          <div>
            <p class="founder-name">${textOrTodo(f.name)}</p>
            <p class="founder-title">${textOrTodo(f.title)}</p>
          </div>
        </div>
        <div class="founder-body">
          <p class="founder-bio">${bio}</p>${link}
        </div>
      </article>`;
  });
  return `    <div class="founders-list">\n${rows.join("\n")}\n    </div>`;
}

export function renderContactBlock(contact: ContactEntry): string {
  const emailHtml = isTodo(contact.email)
    ? `<p class="contact-email-todo">${textOrTodo(contact.email)}</p>`
    : `<a class="contact-email" href="mailto:${esc(contact.email)}"><span>${esc(contact.email)}</span>${ARROW_ICON_SVG}</a>`;
  const linkedinHtml = !contact.linkedin
    ? ""
    : isTodo(contact.linkedin)
      ? `\n      <p class="contact-secondary"><span class="contact-secondary-label">LinkedIn</span> ${textOrTodo(contact.linkedin)}</p>`
      : `\n      <p class="contact-secondary"><span class="contact-secondary-label">LinkedIn</span> <a href="${esc(contact.linkedin)}">${esc(contact.linkedin)}</a></p>`;
  return `    <div class="contact-block">\n      ${emailHtml}${linkedinHtml}\n    </div>`;
}
