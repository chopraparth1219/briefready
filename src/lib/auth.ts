import { useSyncExternalStore } from "react";
import type { UserRecord, UserRole } from "./types";

const SESSION_STORAGE_KEY = "briefready_user_session";
const SESSION_EVENT = "briefready-session-change";
const subscribeHydration = () => () => {};
const getBrowserHydration = () => true;
const getServerHydration = () => false;

let cachedRawSession: string | null | undefined = undefined;
let cachedParsedSession: UserRecord | null = null;

export function getStoredSession(): UserRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (raw === cachedRawSession) {
      return cachedParsedSession;
    }
    cachedRawSession = raw;
    cachedParsedSession = raw ? (JSON.parse(raw) as UserRecord) : null;
    return cachedParsedSession;
  } catch {
    return null;
  }
}

function subscribeSession(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(SESSION_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(SESSION_EVENT, handler);
  };
}

export function useStoredSession(): UserRecord | null {
  return useSyncExternalStore(
    subscribeSession,
    getStoredSession,
    () => null
  );
}

export function useClientHydrated(): boolean {
  return useSyncExternalStore(
    subscribeHydration,
    getBrowserHydration,
    getServerHydration
  );
}

export function saveStoredSession(user: UserRecord): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(user);
    window.localStorage.setItem(SESSION_STORAGE_KEY, serialized);
    cachedRawSession = serialized;
    cachedParsedSession = user;
    window.dispatchEvent(new Event(SESSION_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function clearStoredSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    cachedRawSession = null;
    cachedParsedSession = null;
    window.dispatchEvent(new Event(SESSION_EVENT));
  } catch {
    // ignore
  }
}

export async function signOutUser(): Promise<void> {
  clearStoredSession();
  try {
    await fetch("/api/auth/signout", { method: "POST" });
  } catch {
    // ignore network errors on signout
  }
}

export async function authenticateUser(params: {
  email: string;
  password: string;
  name?: string;
  role: UserRole;
  specialty?: string | null;
  mode: "signin" | "signup";
}): Promise<{ user?: UserRecord; verificationRequired?: boolean; email?: string }> {
  const endpoint =
    params.mode === "signup" ? "/api/auth/signup" : "/api/auth/signin";

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: params.email,
      password: params.password,
      name: params.name,
      role: params.role,
      specialty: params.specialty,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Authentication failed.");
  }

  if (params.mode === "signup" && data.verificationRequired) {
    return { verificationRequired: true, email: data.email as string };
  }

  if (!data.user) throw new Error("Sign-in did not return an account.");
  const user = data.user as UserRecord;
  saveStoredSession(user);
  return { user };
}
