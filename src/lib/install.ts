/**
 * "Install app" for the web version (kool-logistics-mobile.vercel.app):
 *
 *   - Android / Chrome / Edge: the browser's own install prompt. The browser
 *     fires `beforeinstallprompt` once, early; +html.tsx keeps it on
 *     `window.__kbInstallPrompt` so it isn't missed before React starts.
 *   - iPhone / iPad (Safari): there's no prompt; Share → Add to Home Screen.
 *   - Already installed (opened from the home screen): nothing to do.
 *   - The Android / iOS app builds: not shown (they are installed already).
 */
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
type Win = Window & { __kbInstallPrompt?: PromptEvent | null };

export type InstallState = 'native' | 'installed' | 'prompt' | 'ios' | 'manual';

const isWeb = Platform.OS === 'web' && typeof window !== 'undefined';

const standalone = () =>
  isWeb &&
  (window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true);

const isIos = () =>
  isWeb && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

export function installState(): InstallState {
  if (!isWeb) return 'native';
  if (standalone()) return 'installed';
  if ((window as Win).__kbInstallPrompt) return 'prompt';
  if (isIos()) return 'ios';
  return 'manual';
}

/** Opens the browser's install prompt. True when the person installed it. */
export async function promptInstall(): Promise<boolean> {
  const w = window as Win;
  const ev = w.__kbInstallPrompt;
  if (!ev) return false;
  w.__kbInstallPrompt = null; // a prompt can only be shown once
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  return outcome === 'accepted';
}

/** The install state, kept current (the prompt can arrive late; installing ends it). */
export function useInstall(): InstallState {
  const [state, setState] = useState<InstallState>(installState);
  useEffect(() => {
    if (!isWeb) return;
    const update = () => setState(installState());
    const onPrompt = (e: Event) => {
      e.preventDefault();
      (window as Win).__kbInstallPrompt = e as PromptEvent;
      update();
    };
    const onInstalled = () => {
      (window as Win).__kbInstallPrompt = null;
      setState('installed');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('kb-install-ready', update);
    update();
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('kb-install-ready', update);
    };
  }, []);
  return state;
}
