/**
 * Rastreamento próprio (primeira parte). Nada é enviado a terceiros.
 * Só registra depois que o visitante aceita o aviso de cookies, e nunca
 * no modo de gravação. Os identificadores são aleatórios, criados aqui.
 */
export type TrackEvent =
  | "page_view" | "section_view" | "vsl_play" | "vsl_act" | "vsl_progress"
  | "choice_click" | "checkout_view" | "checkout_confirm" | "checkout_done" | "app_enter";

export type Consent = "granted" | "denied" | null;

const CONSENT_KEY = "oraculo:consentimento";
const VISITOR_KEY = "oraculo:visitante";
const SESSION_KEY = "oraculo:sessao";
const UTM_KEY = "oraculo:utm";
const UTM_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

const listeners = new Set<() => void>();
let disabled = false;

function read(storage: "local" | "session", key: string): string | null {
  try { return (storage === "local" ? localStorage : sessionStorage).getItem(key); } catch { return null; }
}
function write(storage: "local" | "session", key: string, value: string): void {
  try { (storage === "local" ? localStorage : sessionStorage).setItem(key, value); } catch { /* armazenamento indisponível */ }
}

export function getConsent(): Consent {
  const v = read("local", CONSENT_KEY);
  return v === "granted" || v === "denied" ? v : null;
}

export function setConsent(value: "granted" | "denied"): void {
  write("local", CONSENT_KEY, value);
  if (value === "denied") { try { localStorage.removeItem(VISITOR_KEY); } catch { /* nada a remover */ } }
  listeners.forEach((fn) => fn());
}

export function onConsentChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Desliga o rastreamento nesta página (modo de gravação). */
export function disableTracking(): void { disabled = true; }

function id(storage: "local" | "session", key: string): string {
  let v = read(storage, key);
  if (!v) { v = crypto.randomUUID(); write(storage, key, v); }
  return v;
}

/** UTMs da primeira página da sessão: de qual anúncio a visita veio. */
function utm(): Record<string, string> {
  const saved = read("session", UTM_KEY);
  if (saved) { try { return JSON.parse(saved) as Record<string, string>; } catch { /* regrava abaixo */ } }
  const q = new URLSearchParams(window.location.search);
  const out: Record<string, string> = {};
  for (const f of UTM_FIELDS) { const v = q.get(f); if (v) out[f] = v.slice(0, 80); }
  write("session", UTM_KEY, JSON.stringify(out));
  return out;
}

export function track(name: TrackEvent, props: Record<string, string | number> = {}): void {
  if (disabled || typeof window === "undefined" || getConsent() !== "granted") return;
  let referrerHost: string | undefined;
  try { const r = document.referrer && new URL(document.referrer); if (r && r.host !== window.location.host) referrerHost = r.host; } catch { /* sem referência */ }
  const body = JSON.stringify({
    name, props,
    visitor: id("local", VISITOR_KEY),
    session: id("session", SESSION_KEY),
    path: window.location.pathname,
    device: window.matchMedia("(max-width: 767px)").matches ? "celular" : "desktop",
    referrerHost,
    ...utm(),
  });
  try {
    void fetch("/api/track", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => undefined);
  } catch { /* rastreamento nunca quebra a página */ }
}
