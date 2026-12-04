// /llms.txt — plain-text site map for AI answer engines (llmstxt.org).
// Generated at build time from src/data so it never drifts from the pages.
// Prerendered like every other page (static hosting, no runtime).
import type { APIRoute } from "astro";
import { SITE_NAME, SITE_URL, SERVICE_AREA_LONG } from "../config";
import servicesData from "../data/services.json";
import citiesData from "../data/cities.json";
import guidesData from "../data/guides.json";

export const prerender = true;

const url = (path: string) => `${SITE_URL}${path}`;
const oneLine = (s: string) => (s || "").replace(/\s+/g, " ").trim();

export const GET: APIRoute = () => {
  const { services } = servicesData as { services: any[] };
  const { cities } = citiesData as { cities: any[] };
  const { guides } = guidesData as { guides: any[] };

  const byCounty = new Map<string, any[]>();
  for (const c of cities) byCounty.set(c.county, [...(byCounty.get(c.county) || []), c]);

  const lines = [
    `# ${SITE_NAME}`,
    "",
    `> Independent pest-control quote-request website for ${SERVICE_AREA_LONG}. ` +
      "Visitors describe their pest problem and are matched with a local provider. " +
      "This site does not perform treatments itself.",
    "",
    "## Services",
    ...services.map((s) => `- [${s.name}](${url(`/services/${s.slug}/`)})`),
    "",
    ...[...byCounty].flatMap(([county, list]) => [
      `## Service area: ${county}`,
      ...list.map((c) => `- [${c.name}, FL](${url(`/locations/${c.slug}/`)})`),
      "",
    ]),
    "## Guides",
    ...guides.map((g) => `- [${oneLine(g.title)}](${url(`/guides/${g.slug}/`)}): ${oneLine(g.metaDescription)}`),
    "",
    "## Optional",
    `- [Request a quote](${url("/#quote")})`,
    `- [Sitemap](${url("/sitemap-index.xml")})`,
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
