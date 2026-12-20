// Deterministic public assets. Only prevalidated, published Wire data belongs here.
const html = value => String(value).replace(/[&<>"']/g, c =>
  ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c]);
const format = options => new Intl.DateTimeFormat("en-US", {timeZone:"America/New_York", ...options});
const day = format({month:"long", day:"numeric", year:"numeric"});
const clock = format({hour:"numeric", minute:"2-digit", timeZoneName:"short"});
const time = (iso, short = false) => {
  const d = new Date(iso);
  return `<time datetime="${d.toISOString()}">${short ? "" : day.format(d) + " · "}${clock.format(d)}</time>`;
};
const route = story => `/wire/${story.slug}/`;
const label = x => html(x.replaceAll("-", " "));
const source = ({url, label}) => {
  const u = new URL(url);
  if (u.protocol !== "https:" || u.username || u.password) throw new Error("Invalid source URL");
  return `<a href="${html(url)}" rel="noreferrer">${html(label)}<span aria-hidden="true"> ↗</span></a>`;
};

// Original two-ink illustration of a port, factories and the financial district.
const engraving = `<svg class="print" viewBox="0 0 450 278" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
<defs>
<pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path stroke="#283b38" stroke-width="1.2" d="M0 0V4"/></pattern>
<pattern id="windows" width="9" height="12" patternUnits="userSpaceOnUse"><path d="M1 0v8M4 0v8" stroke="#d2cbb7" stroke-width="1.1"/></pattern>
<pattern id="water" width="47" height="6" patternUnits="userSpaceOnUse"><path d="M0 1h23m4 0h10M5 4h13m4 0h21" stroke="#283b38" stroke-width=".9"/></pattern>
</defs>
<path fill="#e6e1d5" d="M0 0h450v278H0z"/>
<circle cx="143" cy="113" r="78" fill="#c55435"/>
<g fill="none" stroke="#f4efe3" stroke-width="2.5"><path d="M18 64h175m-79 5h40M0 92h126M77 97h83M175 111h108M8 122h101M135 137h154M17 153h208"/></g>
<path fill="url(#hatch)" d="M0 200v-58h17v-14h14v11h17v-35h21v36h14v-14h21v46h20v-28h25v-9h14v28h22v-61h27v15h19V89h15v56h28V65h14V55h14V32h6v23h11v40h11V75h21v40h18V55h25v52h23V96h27v15h21v89z"/>
<g fill="#243934"><path d="M198 200V131h23v35h12V88h10V74h19v14h10v59h9V110h24v25h7V60h7V42h5V29h5V7h2v22h5v13h5v18h8v42h16v47h14V81h34v62h12v-44h25v101z"/>
<path fill="url(#windows)" d="M237 95h30v61h-30zM315 64h31v86h-31zM382 87h27v69h-27zM426 104h24v55h-24zM282 117h20v40h-20z"/>
<path d="M0 200v-23l20-11v11l21-11v11l21-11v22h18v-32h10v24l28-10v18h54v-16h13v18h15v10z"/>
<path d="M23 172l3-78h6l3 78M44 174l3-55h6l3 55"/>
<path stroke="#243934" stroke-width="4" fill="none" d="M88 163v-58l91-24M89 105l19 68m-20-57 38 54m-39-65 24-33 67 9m-67-9-1 27M66 111l22-6m53 30v-19l77-19m-54 12V87l54 10m-78 19 25-29m-24 29 23 60m-14-48-23 51"/>
<path stroke="#243934" stroke-width="1.2" fill="none" d="M170 84v60m-4-59v54l4 5 4-5V83m38 16v40"/>
</g>
<path d="M0 200h450v78H0z" fill="url(#water)"/>
<path d="M133 202h46l-7 3h-49l2 5h44l-46 6h31l-15 7h25l-26 3h-18l18-7h-38l17-7H94l25-6z" fill="#c55435"/>
<g fill="#243934" stroke="#e6e1d5" stroke-width="1"><path d="M176 176h196v20H176zM189 163h65v13h-65zM257 163h60v13h-60zM324 163h38v13h-38zM367 191v-38h8v-15h19v15h10v39z"/><path d="M376 143h18m-18 4h18m-7-10v-17" fill="none" stroke="#243934" stroke-width="2"/><path d="M141 182l38 9h242l-11 22H174z"/></g>
<path fill="#b74a31" d="M170 209h242l-4 7H176z"/>
<path fill="none" stroke="#243934" stroke-width="2.5" d="M161 220h244m-166 6h149m-214-1h34m-21 6h109m64 9h66M12 254h106m-81-8h109m63 14h127"/>
</svg>`;

function shell(site, path, title, description, main) {
  const canonical = html(site.origin + path);
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${html(title)}</title>
<meta name="description" content="${html(description)}">
<link rel="canonical" href="${canonical}">
<link rel="alternate" type="application/rss+xml" title="${html(site.title)} Wire" href="/wire/rss.xml">
<link rel="stylesheet" href="/styles.css">
</head><body>
<a class="skip" href="#main">Skip to content</a>
<header class="wrap">
<div class="mast"><a class="brand" href="${site.home}" aria-label="${html(site.title)} home">${site.coinfox ? "COIN<b>FOX</b>" : html(site.title)}</a>
${site.coinfox ? '<span class="motto">What changed. Why it matters. What happened next.</span>' : ''}</div>
<nav aria-label="Publication"><a href="/wire/"${path === "/wire/" ? ' aria-current="page"' : ""}>Wire</a>
${site.coinfox ? '<a href="https://coinfox.us/markets">Markets</a><a href="https://coinfox.us/futures-calls">Futures calls</a>' : `<a href="${site.home}">Home</a>`}
<a class="rss" href="/wire/rss.xml">RSS <span aria-hidden="true">↗</span></a></nav></header>
<main class="wrap" id="main">${main}</main>
<footer class="wrap"><a href="${site.home}">${html(site.title)}</a>${site.coinfox ? '<a href="https://coinfox.us/method">Our method</a>' : ''}<a href="#main">Back to top ↑</a></footer>
</body></html>
`;
}

function archive(site, stories) {
  const [lead, ...rest] = stories;
  const intro = lead ? `<section class="lead" aria-labelledby="headline">
    <div><p class="label">Latest · ${time(lead.published_at)}</p>
    <h1 id="headline"><a href="${route(lead)}">${html(lead.headline)}</a></h1>
    <p class="deck">${html(lead.deck)}</p>
    <a class="read" href="${route(lead)}">Read the story <span aria-hidden="true">→</span></a></div>
    ${engraving}</section>` : `<h1 class="empty">${html(site.title)} Wire</h1><p>No stories published yet.</p>`;
  const days = new Map();
  for (const story of rest) {
    const date = day.format(new Date(story.published_at));
    if (!days.has(date)) days.set(date, []);
    days.get(date).push(story);
  }
  const issues = [...days].map(([date, rows]) => `<section class="day">
    <h2>${date}</h2><ol>${rows.map(item => `<li><div class="dateline">${time(item.published_at,true)}
    ${item.market_view ? `<span>${item.market_view.kind === "call" ? "Futures call" : "Call review"}</span>` : ""}</div>
    <div><h3><a href="${route(item)}">${html(item.headline)}</a></h3>
    <p>${html(item.deck)}</p></div></li>`).join("")}</ol></section>`).join("");
  return shell(site, "/wire/", site.title+" Wire", "Market stories from "+site.title+", with sources and publication times.",
    intro + (rest.length ? '<p class="section-label">Earlier on the Wire</p>' + issues : ""));
}

function detail(story, stories) {
  const view = story.market_view;
  if (!view) return "";
  if (view.kind === "call") {
    const reviews = stories.filter(s => s.market_view?.kind === "review" && s.market_view.call_slug === story.slug);
    return `<section class="view"><h2>Futures call</h2><p class="label">${html(view.instrument)} · ${html(view.contract_month)} · ${html(view.direction)}</p>
    <p>${html(view.thesis)}</p><h3>What would invalidate it</h3><p>${html(view.invalidation)}</p>
    <p class="meta">Review scheduled for ${time(view.review_at)}</p>
    ${reviews.map(r => `<p><a href="${route(r)}">${html(r.headline)}</a> · ${label(r.market_view.verdict)}</p>`).join("")}</section>`;
  }
  const original = stories.find(s => s.slug === view.call_slug && s.market_view?.kind === "call");
  if (!original) throw new Error("Missing call for Wire review");
  return `<section class="view"><h2>Call review</h2><p class="label">${label(view.verdict)}</p>
  <p>${html(view.note)}</p><p><a href="${route(original)}">Original call · ${html(original.headline)}</a></p>
  ${view.call_seen_live_at ? `<p class="meta">Call seen live ${time(view.call_seen_live_at)}</p>` : ""}
  ${view.evidence_at ? `<p class="meta">Evidence as of ${time(view.evidence_at)}</p>` : ""}</section>`;
}

function article(site, story, stories, index) {
  const {headline, deck, tickers, tags, sources, catalysts = []} = story;
  const older = stories[index + 1];
  const events = catalysts.length ? `<section class="view"><h2>Calendar at publication</h2>
    ${catalysts.map(c => `<div class="event"><h3>${html(c.title)}</h3>
    <p>${label(c.status)} · ${time(c.scheduled_at)}</p><p>${source(sources[c.source_index])}</p></div>`).join("")}</section>` : "";
  return shell(site, route(story), headline + " · " + site.title + " Wire", deck, `<article>
    <header class="headline"><p class="label"><a href="/wire/">Wire</a>${tickers.map(x=>" · "+html(x)).join("")}</p>
    <h1>${html(headline)}</h1><p class="deck">${html(deck)}</p>
    <p class="meta">${time(story.published_at)}${tags.length ? " &nbsp; / &nbsp; " + tags.map(label).join(" · ") : ""}</p></header>
    <div class="story"><div class="copy">${story.body.map(p=>`<p>${html(p)}</p>`).join("\n")}${detail(story,stories)}${events}</div>
    <aside aria-labelledby="sources"><h2 id="sources">Sources</h2><ol>${sources.map(s=>`<li>${source(s)}</li>`).join("")}</ol></aside></div>
    </article>
    ${older ? `<section class="previous"><p class="label">Earlier on the Wire</p><h2><a href="${route(older)}">${html(older.headline)}</a></h2></section>` : ""}
    <a class="read" href="/wire/">← All stories</a>`);
}

function feed(site, stories) {
  const base = html(site.origin);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel><title>${html(site.title)} Wire</title><link>${base}/wire/</link>
<atom:link href="${base}/wire/rss.xml" rel="self" type="application/rss+xml"/>
<description>Market stories from ${html(site.title)}, with sources and publication times.</description><language>en-us</language>
${stories.map(s => `<item><title>${html(s.headline)}</title><link>${base}${route(s)}</link><guid isPermaLink="true">${base}${route(s)}</guid><pubDate>${new Date(s.published_at).toUTCString()}</pubDate><description>${html(s.deck)}</description>${s.tags.map(t=>`<category>${html(t)}</category>`).join("")}</item>`).join("\n")}
</channel></rss>
`;
}

function sitemap(site, stories) {
  const base = html(site.origin);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${base}/wire/</loc></url>
${stories.map(s=>`<url><loc>${base}${route(s)}</loc><lastmod>${new Date(s.published_at).toISOString()}</lastmod></url>`).join("\n")}
</urlset>
`;
}

const css = `:root{--paper:#f2efe8;--ink:#181914;--grey:#585b53;--hair:#c8c4b8;--accent:#9b3524;--serif:Georgia,"Times New Roman",serif;--sans:Arial,Helvetica,sans-serif}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.5 var(--serif);overflow-wrap:anywhere}
.wrap{width:min(1120px,92%);margin-inline:auto}
a{color:inherit;text-underline-offset:.19em;text-decoration-thickness:1px}
h1,h2,h3,p,ol{margin:0}
h1,h2,h3{font-weight:500;line-height:1.1;letter-spacing:-.026em;text-wrap:pretty}
h1{font-size:clamp(2.25rem,4.3vw,3.85rem);line-height:1.06;letter-spacing:-.04em}
h1 a,h2 a,h3 a,.brand,nav a,.read,footer a{text-decoration:none}
a:hover{color:var(--accent);text-decoration:underline}
a:focus-visible{outline:3px solid var(--accent);outline-offset:4px}
.skip{position:absolute;left:1em;top:-5rem;background:white;padding:12px}
.skip:focus{top:.5rem}
.mast{text-align:center;padding:28px 0 19px}
.brand{display:inline-block;font:bold clamp(2.4rem,6vw,4.35rem)/.95 var(--serif);letter-spacing:-.05em}
.brand b{color:#b1412d}
.motto{display:block;font-size:.8rem;font-style:italic;color:var(--grey);margin-top:5px}
nav,footer{display:flex;align-items:center;gap:clamp(16px,3vw,37px);font:700 .77rem/1.4 var(--sans)}
nav{border-top:1px solid var(--hair);border-bottom:2px solid;letter-spacing:.075em;text-transform:uppercase}
nav a,footer a{padding-block:15px}
nav a:first-child{color:var(--accent);box-shadow:inset 0 -3px}
.rss,footer a:last-child{margin-left:auto}
.lead,.story,.day{display:grid;gap:5%}
.lead{grid-template-columns:55fr 40fr;align-items:center;padding:clamp(2rem,4vw,3.7rem) 0}
.print{width:100%;height:auto;display:block}
.deck{font-size:clamp(1.15rem,1.6vw,1.4rem);line-height:1.45;color:var(--grey);margin-top:16px}
.label,.section-label,.read,.dateline,.meta,.event p,.view h3,aside{font:700 .76rem/1.5 var(--sans)}
.label,.section-label{color:var(--accent);text-transform:uppercase;letter-spacing:.1em;margin-bottom:13px}
.label time{color:var(--grey);letter-spacing:.05em}
.read{display:inline-block;color:var(--accent);margin-top:20px;font-size:.88rem}
.read span{display:inline-block}
.section-label{border-block:1px solid var(--ink);padding:11px 0;color:var(--ink);margin:0}
.day{grid-template-columns:21fr 74fr;border-bottom:1px solid var(--ink)}
.day h2{margin-top:27px;font-size:1.4rem;line-height:1.3}
.day ol{list-style:none;padding:0}
.day li{display:grid;grid-template-columns:125px 1fr;gap:20px;padding:26px 0}
.day li+li{border-top:1px solid var(--hair)}
.dateline{padding-top:4px;color:var(--grey);font-weight:400;font-variant-numeric:tabular-nums}
.dateline span{display:block;color:var(--accent);font-weight:bold}
.day h3,.previous h2{font-size:clamp(1.4rem,2.15vw,1.87rem);line-height:1.15}
.day li p{margin-top:8px;color:var(--grey);font-size:1.08rem}
.headline{max-width:900px;padding-top:clamp(30px,5vw,56px)}
.headline .deck{max-width:48rem}
.meta{color:var(--grey);font-weight:400;font-size:.84rem;margin-top:20px}
.story{margin-top:25px;padding:28px 0 40px;border-top:1px solid var(--hair);grid-template-columns:minmax(0,43rem) minmax(0,1fr);gap:8%}
.copy{font-size:clamp(1.14rem,1.6vw,1.26rem);line-height:1.7}
.copy>p+p,.view p{margin-top:1em}
.view,aside,.previous{border-top:1px solid var(--ink);padding-top:18px}
.view{margin-top:32px}
.view h2{font-size:1.58rem;margin-bottom:15px}
.view h3{margin-top:22px;font-size:.92rem;letter-spacing:0}
.view h3+p{margin-top:3px}
.view a,aside a{color:var(--accent)}
.event p{font-weight:400;font-size:.92rem}
aside{font-weight:400;font-size:.95rem;align-self:start}
aside h2{font:bold 1rem/1.5 var(--sans);letter-spacing:0}
aside ol{padding-left:1.35em}
aside li{padding:12px 0;border-bottom:1px solid var(--hair)}
.previous h2{max-width:45rem}
footer{border-top:2px solid var(--ink);margin-top:48px;margin-bottom:22px}
.empty{margin:50px 0 12px}
@media(min-width:890px) and (min-height:850px){.day h2{position:sticky;top:19px;align-self:start;margin-bottom:24px}}
@media(prefers-reduced-motion:no-preference){a{transition:color .16s}.read span{transition:transform .2s}.read:hover span{transform:translateX(4px)}}
@media(max-width:860px){.wrap{width:min(92%,710px)}.lead,.story,.day{display:block}.print{margin-top:26px;max-height:300px;width:100%;object-fit:contain}.day h2{font:700 .83rem/1.5 var(--sans);letter-spacing:.03em;color:var(--accent);margin-top:21px}.day li{padding:19px 0}.story aside{margin-top:34px}.mast{padding-top:23px}}
@media(max-width:540px){.wrap{width:calc(100% - 36px)}.day li{display:block}.dateline{padding:0 0 6px}.dateline span{display:inline;margin-left:15px}nav,footer{font-size:.69rem;gap:13px;letter-spacing:.02em;flex-wrap:wrap}.motto{font-size:.71rem}.deck{font-size:1.12rem}.label{font-size:.7rem}.copy{font-size:1.12rem}.print{max-height:none}.rss span{display:none}}
@media print{body{background:white;color:black}.wrap{width:100%}nav,.skip,.read,.previous,footer,.print,.motto{display:none}.mast{text-align:left;padding-top:0}.brand{font-size:22pt}.lead,.story,.day,.day li{display:block}.day h2{position:static}h1{font-size:26pt}.copy,.deck,.view,.meta,.day li p,aside{font-size:11pt;line-height:1.45;color:black}p{widows:3;orphans:3}h1,h2,h3{break-after:avoid}aside{margin-top:1.5em}aside a:after{content:" (" attr(href) ")";font-size:9pt}a{color:black}}
`;

export function renderPages(stories, origin, {title = "CoinFox", home = "https://coinfox.us"} = {}) {
  const base = new URL(origin);
  const homepage = new URL(home);
  for (const url of [base, homepage]) {
    const local = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if ((!local && url.protocol !== "https:") || url.username || url.password) throw new Error("Unsafe site URL");
  }
  if (base.pathname !== "/" || base.search || base.hash) throw new Error("Expected an origin without a path");
  const site = {origin:base.origin, title, home:html(homepage.href),
    coinfox:title === "CoinFox" && homepage.origin === "https://coinfox.us"};
  const slugs = new Set();
  for (const s of stories) {
    if (s.status !== "published" || s.example || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s.slug)
        || slugs.has(s.slug)) throw new Error("Only unique, published Wire stories can be rendered");
    slugs.add(s.slug);
  }
  const index = archive(site, stories);
  const pages = new Map([["index.html",index],["wire/index.html",index],["styles.css",css],
    ["wire/rss.xml",feed(site,stories)],["sitemap.xml",sitemap(site,stories)]]);
  stories.forEach((s, i) => pages.set(`wire/${s.slug}/index.html`, article(site,s,stories,i)));
  return pages;
}
