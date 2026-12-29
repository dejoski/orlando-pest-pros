import { SITE_NAME, SITE_URL, SERVICE_AREA, COUNTIES } from "../config";

export interface Faq { q: string; a: string }
export interface Crumb { name: string; url: string }

const abs = (path: string) => `${SITE_URL}${path}`;

export function localBusinessSchema(opts: {
  url: string;
  areaServed: string[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": abs("/#business"),
    name: SITE_NAME,
    url: SITE_URL,
    description: "Independent pest-control information and quote-request website for Osceola and Orange Counties, Florida. This website does not perform pest-control treatments.",
    areaServed: [
      ...COUNTIES.map((c) => ({ "@type": "AdministrativeArea", name: c })),
      ...opts.areaServed.map((a) => ({ "@type": "City", name: a })),
    ],
  };
}

export function serviceSchema(service: { name: string; description: string; url: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: `${service.name} quote requests`,
    description: `Information and quote requests for ${service.name.toLowerCase()}. Treatment availability and terms must be confirmed with an independent provider.`,
    url: abs(service.url),
    provider: { "@id": abs("/#business") },
    areaServed: { "@type": "AdministrativeArea", name: SERVICE_AREA },
  };
}

export function articleSchema(opts: {
  headline: string;
  description: string;
  url: string;
  image: string;
  datePublished: string;
  dateModified: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": abs(`${opts.url}#article`),
    headline: opts.headline,
    description: opts.description,
    url: abs(opts.url),
    mainEntityOfPage: { "@type": "WebPage", "@id": abs(opts.url) },
    image: abs(opts.image),
    datePublished: opts.datePublished,
    dateModified: opts.dateModified,
    inLanguage: "en-US",
    author: { "@type": "Organization", "@id": abs("/#business"), name: SITE_NAME, url: SITE_URL },
    publisher: { "@type": "Organization", "@id": abs("/#business"), name: SITE_NAME, url: SITE_URL },
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_URL },
  };
}

export function faqSchema(faqs: Faq[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function collectionPageSchema(opts: {
  name: string;
  description: string;
  url: string;
  items: { name: string; url: string }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": abs(`${opts.url}#collection`),
    name: opts.name,
    description: opts.description,
    url: abs(opts.url),
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_URL },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: opts.items.length,
      itemListElement: opts.items.map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: item.name,
        url: abs(item.url),
      })),
    },
  };
}

export function breadcrumbSchema(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: abs(c.url),
    })),
  };
}

/** Render one or more JSON-LD blocks. */
export function jsonLd(...blocks: unknown[]) {
  return blocks.map((b) => `<script type="application/ld+json">${JSON.stringify(b).replace(/</g, "\\u003c")}</script>`).join("\n");
}

