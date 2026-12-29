// Responsive WebP variants in public/images (generated from the original
// JPEG illustrations at quality 80; widths are encoded in the filenames).
// `src` fallbacks point at a mid-size variant for browsers without srcset.

const srcSet = (base: string, widths: number[]) =>
  widths.map((w) => `/images/${base}-${w}.webp ${w}w`).join(", ");

const WIDE_WIDTHS = [640, 960, 1280, 1600];

export const heroSrc = "/images/hero-1280.webp";
export const heroSrcSet = srcSet("hero", WIDE_WIDTHS);

export const serviceSrc = (slug: string) => `/images/service-${slug}-1280.webp`;
export const serviceSrcSet = (slug: string) => srcSet(`service-${slug}`, WIDE_WIDTHS);

export const technicianSrc = "/images/technician-trust-768.webp";
export const technicianSrcSet = srcSet("technician-trust", [480, 768, 1024]);
