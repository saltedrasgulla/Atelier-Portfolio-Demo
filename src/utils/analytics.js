// Google Analytics 4 events. The Google tag itself is added to the built pages by the
// `seoPages` plugin in vite.config.js and only loads on the live site (saltedrasgulla.com),
// so on localhost / Vercel previews `window.gtag` doesn't exist and this does nothing.
// Never pass personal details (names, emails, anything typed): only what kind of thing happened.
export function track(name, params) {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return
  window.gtag('event', name, params ?? {})
}
