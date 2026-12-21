/**
 * The driver's CRM sign-in, kept apart from the rider session.
 *
 * Attendance lives in the Koolboks CRM (the same clock-in as the CRM website),
 * so the Clock in tab signs the driver in to the CRM with their CRM User ID or
 * email and password (CRM /team-members/login). Only the CRM token and who it
 * belongs to are kept, never the password. The CRM token lasts 7 days; a 401
 * from the CRM clears it and the tab asks them to sign in again.
 *
 * Signing out of the app (or the rider session ending) clears it too.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { onTokensChange } from './token-storage';

const KEY = 'kl_crm_session';

export type CrmSession = {
  token: string;
  memberId: string;
  name: string;
  role: string;
};

let cache: CrmSession | null = null;
let loaded = false;
const listeners = new Set<(s: CrmSession | null) => void>();

function emit() {
  listeners.forEach((fn) => {
    try {
      fn(cache);
    } catch {
      // A listener must never break the store.
    }
  });
}

/** Read the saved CRM sign-in into memory. Safe to call more than once. */
export async function loadCrmSession(): Promise<CrmSession | null> {
  if (loaded) return cache;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as CrmSession) : null;
  } catch {
    cache = null;
  }
  loaded = true;
  emit();
  return cache;
}

export function readCrmSession(): CrmSession | null {
  return cache;
}

export function writeCrmSession(s: CrmSession): void {
  cache = s;
  loaded = true;
  void AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {});
  emit();
}

export function clearCrmSession(): void {
  if (!cache && loaded) return;
  cache = null;
  loaded = true;
  void AsyncStorage.removeItem(KEY).catch(() => {});
  emit();
}

export function onCrmSessionChange(fn: (s: CrmSession | null) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

// The rider signed out (or their session ended): the CRM sign-in goes with it,
// so the next person on this phone can't clock in as them.
onTokensChange((tokens) => {
  if (!tokens?.access) clearCrmSession();
});
