// SPDX-License-Identifier: Apache-2.0

// Builds the static site for geocourse.org into _site/. Run with
// `npm run site`. Pages are rendered from the Markdown and JSON in the repo;
// the source repository address is set once, in SOURCE, for the header link and the
// /source/, /request/ and /feedback/ redirects.

import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { Marked } from "marked";

/** The only place the source host is named. Change it here if the repository moves. */
const SOURCE = "https://github.com/atropical/geocourse";
const REQUEST = `${SOURCE}/issues/new?template=registry-name.yml`;
const FEEDBACK = `${SOURCE}/issues`;

const root = process.cwd();
const out = join(root, "_site");
const read = (p: string) => readFileSync(join(root, p), "utf8");

/** Repo files with a page or copy on the site, and where. */
const SITE_PATH: Record<string, string> = {
  "README.md": "/",
  "spec/0.1/geocourse-0.1.md": "/spec/0.1/",
  "spec/scenery-0.1/geocourse-scenery-0.1.md": "/spec/scenery-0.1/",
  "registry/README.md": "/registry/",
  "tests/0.1/README.md": "/tests/0.1/",
  "src/README.md": "/validator/",
  "CONTRIBUTING.md": "/contributing/",
  "CHANGELOG.md": "/changelog/",
  "LICENSE": "/LICENSE.txt",
  "spec/LICENSE": "/spec/LICENSE.txt",
  "tests/LICENSE": "/tests/LICENSE.txt",
  "registry/LICENSE": "/registry/LICENSE.txt",
};

const slug = (s: string) => s.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const NEW_WINDOW = ' target="_blank" rel="noopener"';
/** Sites whose links open in a new window. */
const OUTSIDE = /^https:\/\/(stroq\.club|atropical\.no)(\/|$)/;
const GITHUB_MARK = '<svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.5 7.5 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>';

/** Renders Markdown from a repo file, mapping relative links to their site paths. */
function render(md: string, from: string): string {
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        return `<h${depth} id="${slug(html)}">${html}</h${depth}>\n`;
      },
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens);
        return `<a href="${esc(siteHref(href, from))}"${title ? ` title="${esc(title)}"` : ""}${OUTSIDE.test(href) ? NEW_WINDOW : ""}>${text}</a>`;
      },
    },
  });
  return marked.parse(md, { async: false });
}

function siteHref(href: string, from: string): string {
  if (/^[a-z]+:|^#|^\//i.test(href)) return href;
  const [path, hash] = href.split("#");
  const repoPath = posix.normalize(posix.join(posix.dirname(from), path)).replace(/\/$/, "");
  const mapped = SITE_PATH[repoPath];
  const target = mapped ?? `/${repoPath}${path.endsWith("/") ? "/" : ""}`;
  return hash ? `${target}#${hash}` : target;
}

const NAV: [string, string][] = [
  ["/", "Home"],
  ["/spec/0.1/", "Spec"],
  ["/schema/", "Schema"],
  ["/registry/", "Registry"],
  ["/tests/0.1/", "Tests"],
];

/** Wraps a rendered spec in a layout with a contents menu built from its h2 and h3 ids. */
function withToc(html: string): string {
  const items: string[] = [];
  let open = false;
  for (const m of html.matchAll(/<h([23]) id="([^"]+)">(.*?)<\/h\1>/g)) {
    const link = `<a href="#${m[2]}">${m[3].replace(/<[^>]+>/g, "")}</a>`;
    if (m[1] === "2") {
      if (open) items.push("</ol></li>");
      else if (items.length) items.push("</li>");
      items.push(`<li>${link}`);
      open = false;
    } else {
      if (!open) items.push("<ol>");
      items.push(`<li>${link}</li>`);
      open = true;
    }
  }
  if (items.length) items.push(open ? "</ol></li>" : "</li>");
  return `<div class="spec-layout">
<nav class="toc" aria-label="Contents"><button type="button" class="toc-toggle" aria-expanded="false" aria-controls="toc-list" hidden>Contents</button><ol id="toc-list">${items.join("")}</ol></nav>
<div class="spec-body">
${html}
</div>
</div>`;
}

/** Adds a copyable link anchor to every heading with an id. */
function withAnchors(html: string): string {
  return html.replace(/<h([1-6]) id="([^"]+)">(.*?)<\/h\1>/g, (_, d, id, inner) => `<h${d} id="${id}">${inner}<a class="anchor" href="#${id}" aria-label="Link to this section">#</a></h${d}>`);
}

function page(path: string, title: string, body: string) {
  if ((body.match(/<h[23] id=/g) ?? []).length >= 2) body = withToc(body);
  body = withAnchors(body);
  const nav = NAV.map(([href, label]) => `<a href="${href}"${(href === "/" ? path === "/" : path.startsWith(href.replace(/0\.1\/$/, ""))) ? ' aria-current="page"' : ""}>${label}</a>`).join("");
  const html = `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="stylesheet" href="/style.css">
<script src="/toc.js" defer></script>
</head>
<body>
<header><a class="brand" href="/">GeoCourse</a><nav>${nav}</nav><a class="repo" href="${SOURCE}"${NEW_WINDOW}>${GITHUB_MARK}Source</a></header>
<main>
${body}
</main>
<footer>GeoCourse 0.1, proposed open standard (draft for comment) · <a href="/feedback/">Feedback</a> · <a href="/source/">Source</a> · <a href="/contributing/">Contributing</a> · <a href="/changelog/">Changelog</a> · Spec <a href="/spec/LICENSE.txt">CC BY 4.0</a>, schema and tools <a href="/LICENSE.txt">Apache-2.0</a>, test files and registry <a href="/tests/LICENSE.txt">CC0</a></footer>
</body>
</html>
`;
  const file = join(out, path.endsWith("/") ? `${path}index.html` : path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

function redirect(path: string, to: string) {
  const file = join(out, path, "index.html");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><title>Redirecting</title><meta http-equiv="refresh" content="0; url=${esc(to)}"><link rel="canonical" href="${esc(to)}"></head><body><a href="${esc(to)}">${esc(to)}</a></body></html>\n`);
}

const table = (head: string[], rows: string[][]) =>
  `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const code = (s: string) => `<code>${esc(s)}</code>`;

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// Home.
page("/", "GeoCourse: a proposed open standard for courses", render(read("README.md"), "README.md"));

// Spec.
page("/spec/0.1/", "GeoCourse specification, draft 0.1", render(read("spec/0.1/geocourse-0.1.md"), "spec/0.1/geocourse-0.1.md"));
copyFileSync(join(root, "spec/0.1/geocourse-0.1.md"), join(out, "spec/0.1/geocourse-0.1.md"));
redirect("/spec/", "/spec/0.1/");
page("/spec/scenery-0.1/", "GeoCourse Scenery, draft 0.1 (outline)", render(read("spec/scenery-0.1/geocourse-scenery-0.1.md"), "spec/scenery-0.1/geocourse-scenery-0.1.md"));

// Schema.
const schemaText = read("schema/0.1/geocourse.schema.json");
const schemaId = JSON.parse(schemaText).$id as string;
mkdirSync(join(out, "schema/0.1"), { recursive: true });
copyFileSync(join(root, "schema/0.1/geocourse.schema.json"), join(out, "schema/0.1/geocourse.schema.json"));
page("/schema/", "GeoCourse schema", `<h1 id="schema">Schema</h1>
<p>JSON Schema 2020-12 for GeoCourse 0.1. It checks structure, types, patterns and value ranges. Sample counts, coverage and other cross-references need the <a href="/validator/">reference validator</a>, which checks every rule of section 8.</p>
${table(["Version", "$id", "Spec"], [["0.1", `<a href="${esc(schemaId)}">${esc(schemaId)}</a>`, `<a href="/spec/0.1/#8-validation-rules">Draft 0.1, section 8</a>`]])}
<p>A file may name the schema in <code>$schema</code> so editors find it. Readers must not depend on it or fetch it to read a file (spec 3). A draft such as 0.1 may change until it is declared released; after that it is frozen and fixes go into a new version.</p>
<h2 id="schema-0-1">0.1</h2>
<pre><code>${esc(schemaText)}</code></pre>`);

// Registry.
const reg = (f: string) => JSON.parse(read(`registry/${f}`));
const types = reg("range-types.json"), kinds = reg("kinds.json"), exts = reg("extensions.json"), lic = reg("attribution-licences.json"), roads = reg("road-standards.json");
cpSync(join(root, "registry"), join(out, "registry"), { recursive: true, filter: (p) => !p.endsWith(".md") && !p.endsWith("LICENSE") });
copyFileSync(join(root, "registry/LICENSE"), join(out, "registry/LICENSE.txt"));
page("/registry/", "GeoCourse registry", `${render(read("registry/README.md"), "registry/README.md")}
<h2 id="range-types">Range types</h2>
${table(["Type", "Spec", "Since"], types.entries.map((e: { name: string; spec: string; since: string }) => [code(e.name), `<a href="/spec/0.1/">${e.spec}</a>`, e.since]))}
<h2 id="kind-values">Kind values</h2>
${table(["Range type", "kind", "OSM tags", "Since"], kinds.entries.map((e: { type: string; kind: string; osm?: string; since: string }) => [code(e.type), code(e.kind), e.osm ? code(e.osm) : "", e.since]))}
<h2 id="extensions">Extensions</h2>
${exts.entries.length ? table(["Name", "Vendor", "Description"], exts.entries.map((e: { name: string; vendor: string; description: string }) => [code(e.name), esc(e.vendor), esc(e.description)])) : "<p>None registered yet.</p>"}
<p>Reserved vendor prefixes: ${exts.reserved.map(code).join(", ")}.</p>
<h2 id="road-standards">Road standards</h2>
<p>Values for <code>roadRules.signs</code> and <code>roadRules.markings</code> (spec 3). <code>markings</code> may also be an ISO 3166-1 alpha-2 country code.</p>
${table(["Member", "id", "Standard", "Since"], roads.entries.map((e: { kind: string; id: string; name: string; since: string }) => [code(e.kind), code(e.id), esc(e.name), e.since]))}
<h2 id="attribution-licences">Attribution licences</h2>
<p>A source under one of these licences makes <code>attribution</code> required (rule 14): ${lic.requireAttribution.map(code).join(", ")}.</p>
<p>No attribution needed: ${lic.noAttribution.map(code).join(", ")}. Any other licence id is reported as a warning.</p>`);
redirect("/request/", REQUEST);

// Tests.
const manifest = JSON.parse(read("tests/0.1/manifest.json"));
cpSync(join(root, "tests/0.1"), join(out, "tests/0.1"), { recursive: true, filter: (p) => !p.endsWith(".md") });
copyFileSync(join(root, "tests/LICENSE"), join(out, "tests/LICENSE.txt"));
type T = { file: string; valid: boolean; rule?: number; code?: string; message?: string; description: string };
const link = (f: string) => `<a href="/tests/0.1/${f}">${esc(f.split("/")[1])}</a>`;
page("/tests/0.1/", "GeoCourse 0.1 test files", `${render(read("tests/0.1/README.md"), "tests/0.1/README.md")}
<h2 id="valid-files">Valid files</h2>
${table(["File", "Description"], manifest.tests.filter((t: T) => t.valid).map((t: T) => [link(t.file), esc(t.description)]))}
<h2 id="invalid-files">Invalid files</h2>
${table(["Rule", "File", "Description", "Expected error contains"], manifest.tests.filter((t: T) => !t.valid).map((t: T) => [t.rule ? String(t.rule) : esc(t.code ?? ""), link(t.file), esc(t.description), code(t.message ?? "")]))}`);

// Other pages, licences and redirects.
page("/validator/", "GeoCourse reference validator", render(read("src/README.md"), "src/README.md"));
page("/contributing/", "Contributing to GeoCourse", render(read("CONTRIBUTING.md"), "CONTRIBUTING.md"));
page("/changelog/", "GeoCourse changelog", render(read("CHANGELOG.md"), "CHANGELOG.md"));
copyFileSync(join(root, "LICENSE"), join(out, "LICENSE.txt"));
copyFileSync(join(root, "spec/LICENSE"), join(out, "spec/LICENSE.txt"));
redirect("/source/", SOURCE);
redirect("/feedback/", FEEDBACK);
page("/404.html", "Not found", `<h1 id="not-found">Not found</h1><p>Try the <a href="/">home page</a> or the <a href="/spec/0.1/">spec</a>.</p>`);
copyFileSync(join(root, "site/style.css"), join(out, "style.css"));
copyFileSync(join(root, "site/toc.js"), join(out, "toc.js"));
// Geist and Geist Mono (SIL OFL 1.1), served from the site; italics are synthesised.
mkdirSync(join(out, "fonts"), { recursive: true });
for (const font of ["geist", "geist-mono"]) {
  const pkg = join(root, "node_modules/@fontsource-variable", font);
  for (const subset of ["latin", "latin-ext"]) {
    const file = `${font}-${subset}-wght-normal.woff2`;
    copyFileSync(join(pkg, "files", file), join(out, "fonts", file));
  }
  copyFileSync(join(pkg, "LICENSE"), join(out, "fonts", `${font}-LICENSE.txt`));
}
copyFileSync(join(root, "CNAME"), join(out, "CNAME"));
writeFileSync(join(out, ".nojekyll"), "");
console.log(`site built in ${out}`);
