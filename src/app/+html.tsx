import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

/**
 * The HTML page around every route of the web build (not used on Android/iOS).
 * - The viewport is locked to 1x so the page doesn't zoom: iOS Safari zooms
 *   into any input under 16px on focus, and pinch / double-tap zoom made the
 *   app feel like a web page instead of an app.
 * - The browser's own focus box is removed from inputs; our Input component
 *   already shows focus with its orange border.
 */
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
        />
        {/* Installable app (PWA): Android "Install app" and iPhone "Add to Home Screen". */}
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="theme-color" content="#F57D1C" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="KOOL Logistics" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: css }} />
        <script dangerouslySetInnerHTML={{ __html: registerSw }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

const registerSw = `
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
}
// Account > Install app: keep the browser's one-time install prompt (src/lib/install.ts).
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  window.__kbInstallPrompt = e;
  window.dispatchEvent(new Event('kb-install-ready'));
});
`;

const css = `
html, body { touch-action: manipulation; -webkit-text-size-adjust: 100%; }
input, textarea, select { outline: none !important; box-shadow: none !important; -webkit-appearance: none; appearance: none; }
input:focus, input:focus-visible, textarea:focus, textarea:focus-visible { outline: none !important; }
* { -webkit-tap-highlight-color: transparent; }
/* Glass buttons: the icon sits above the blur layers (GlassSurface.tsx). */
[data-glass="surface"] > :not([data-glass-layer]) { position: relative; }
`;
