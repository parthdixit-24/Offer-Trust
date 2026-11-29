# OfferTrust — Accessibility Documentation

OfferTrust targets WCAG 2.2 Level AA principles (without claiming formal certification).

## Implemented Accessibility Features
- **Skip-to-Main-Content Links**: Added keyboard-accessible skip links in `components/navigation/PublicNavbar.tsx` and `components/dashboard/DashboardShell.tsx` targeting `<main id="main-content">`.
- **Semantic Landmarks & Headings**: Uses `<header>`, `<nav aria-label="...">`, `<main>`, `<section aria-label="...">`, and `<footer>` with sequential heading hierarchy.
- **Keyboard Navigation & Modals**: `RoleSelectionModal` supports `role="dialog"`, `aria-modal="true"`, and `Escape` key dismissal.
- **Dialog Focus Management**: Opening the role dialog focuses its close button; Tab and Shift+Tab remain inside; closing restores focus to the trigger. Playwright verifies these keyboard interactions.
- **Color Contrast & Theme Support**: Light and dark modes scoped via `@custom-variant dark (&:where(.dark, .dark *));` in `app/globals.css`; statuses pair color badges with explicit text labels and icons.
- **Reduced Motion**: `prefers-reduced-motion: reduce` media query disables non-essential transitions in `app/globals.css`.
- **Responsive Design**: Verified zero horizontal overflow at `390×844` (mobile) and `1366×768` (desktop) in Playwright E2E tests.
