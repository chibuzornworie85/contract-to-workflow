/**
 * Visually hidden until focused. Lets keyboard users jump past the topbar
 * and sidebar straight to the main content.
 */
export function SkipToMain() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-brand-500 focus:px-3 focus:py-2 focus:text-[13px] focus:font-semibold focus:text-white focus:shadow-card"
    >
      Skip to main content
    </a>
  );
}
