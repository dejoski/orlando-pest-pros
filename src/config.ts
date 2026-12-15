// ============================================================
// ORLANDO PEST PROS — SITE CONFIG
// Single source of truth for phone, verification, and snippets.
// ------------------------------------------------------------
// Contact CTAs use the configured tracking number or the quote form.
// ============================================================

export const SITE_NAME = "Orlando Pest Pros";
export const SITE_TAGLINE = "Local pest-control quote requests";

// Set a real routed call-tracking number at build time. Until configured,
// contact links send visitors to the quote form instead of a fake number.
const configuredPhone = (import.meta.env.PUBLIC_TRACKING_PHONE_NUMBER || "").trim();
const phoneDigits = configuredPhone.replace(/\D/g, "");
const nationalDigits = phoneDigits.length === 11 && phoneDigits.startsWith("1")
  ? phoneDigits.slice(1) : phoneDigits;
export const HAS_PHONE = /^[2-9]\d{2}[2-9]\d{6}$/.test(nationalDigits)
  && nationalDigits.slice(3, 6) !== "555";
export const PHONE_TEL = HAS_PHONE ? `+1${nationalDigits}` : "";
export const PHONE_DISPLAY = HAS_PHONE
  ? `(${nationalDigits.slice(0, 3)}) ${nationalDigits.slice(3, 6)}-${nationalDigits.slice(6)}`
  : "";
export const CONTACT_LABEL = HAS_PHONE ? `Call ${PHONE_DISPLAY}` : "Request a quote";

// Production origin (GitHub Pages custom domain, see public/CNAME).
export const SITE_URL = "https://orlandopestcontrol.top";

// --- Search Console / Bing verification ----------------------
// Paste tokens here when available; the <meta> tags render only
// when non-empty. File-based verification: drop the provider's
// file at the exact path requested by the provider under public/.
export const GOOGLE_SITE_VERIFICATION = "";
export const BING_SITE_VERIFICATION = "DCE6636598FD73CF1425C2DB24AE17CD";

// --- Analytics ------------------------------------------------
// Paste the snippet HTML here; it is injected before </head>.
// PostHog (same free project as the sod site; split by $host): pageviews,
// clicks, session replay, heatmaps. Form inputs are masked in replays.
export const ANALYTICS_SNIPPET = "<script>\n(function () {\n  try { if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return; } catch (e) {}\n  !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split('.');2==o.length&&(t=t[o[0]],e=o[1]);t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement('script')).type='text/javascript',p.crossOrigin='anonymous',p.async=!0,p.src=s.api_host.replace('.i.posthog.com','-assets.i.posthog.com')+'/static/array.js',(r=t.getElementsByTagName('script')[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a='posthog',u.people=u.people||[],u.toString=function(t){var e='posthog';return'posthog'!==a&&(e+='.'+a),t||(e+=' (stub)'),e},u.people.toString=function(){return u.toString(1)+'.people (stub)'},o='init capture register register_once unregister identify reset get_distinct_id get_session_id startSessionRecording stopSessionRecording captureException opt_in_capturing opt_out_capturing'.split(' '),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);\n  posthog.init('phc_fx1H0EZGJW6fmtzcqXYTzqGOPOj0UHpZRdEFMMW9pvQ', {\n    api_host: 'https://us.i.posthog.com',\n    person_profiles: 'identified_only',\n    capture_pageview: true,\n    capture_pageleave: true,\n    autocapture: true,\n    respect_dnt: true,\n    session_recording: { maskAllInputs: true }\n  });\n  posthog.register({ site: 'orlando-pest' });\n  function loadMore() {\n    try {\n      window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };\n      var c = document.createElement('script'); c.async = true; c.src = 'https://www.clarity.ms/tag/ztmke9dstq';\n      document.head.appendChild(c);\n      window.dataLayer = window.dataLayer || [];\n      window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };\n      window.gtag('js', new Date());\n      window.gtag('config', 'G-SFSSWKN1YN');\n      var g = document.createElement('script'); g.async = true; g.src = 'https://www.googletagmanager.com/gtag/js?id=G-SFSSWKN1YN';\n      document.head.appendChild(g);\n    } catch (e) {}\n  }\n  if ('requestIdleCallback' in window) window.requestIdleCallback(loadMore, { timeout: 4000 });\n  else window.addEventListener('load', loadMore, { once: true });\n})();\n</script>";

export const SERVICE_AREA = "Osceola & Orange Counties";
export const SERVICE_AREA_LONG = "Osceola and Orange Counties, Florida";
export const COUNTIES = ["Osceola County", "Orange County"];


// Quote form target. The site is static (GitHub Pages); leads post
// cross-origin to Orlando Pest Pros' OWN lead intake — the Pages Function
// on the Cloudflare Pages deployment, which stores leads in the OPP_KV
// namespace (opp:leads). It answers CORS preflights and accepts both JSON
// and URL-encoded form posts. (Previously this pointed at the sod site's
// contact endpoint; pest leads must never land there.)
export const LEAD_ENDPOINT = "https://orlando-pest-pros.pages.dev/api/quote";

export const telLink = HAS_PHONE ? `tel:${PHONE_TEL}` : "/#quote";

