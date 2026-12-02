export function money(cents: number, currency = "BRL"): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(cents / 100);
}

export function dateTime(d: Date | string, timeZone = "America/Sao_Paulo"): string {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(d));
}

export function dateLong(d: Date | string, timeZone = "America/Sao_Paulo"): string {
  return new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone }).format(new Date(d));
}

export function decimal(n: number, digits = 2): string {
  return n.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function epsilonLabel(e: number): string {
  if (e === 0) return "exata";
  const exp = Math.round(Math.log10(e));
  if (exp === 0) return "1";
  const sup = String(exp).replace("-", "⁻").replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[+d]);
  return `10${sup}`;
}

export type Environment = "real" | "ficcional";

export const ENV_COPY: Record<Environment, { name: string; kind: string; short: string }> = {
  real: { name: "Mundo real", kind: "Combinação simulada", short: "Simulação" },
  ficcional: { name: "Universo Laplace", kind: "Previsão ficcional", short: "Ficção" },
};

export async function api<T>(url: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(url, {
    method: init?.method ?? "GET",
    headers: init?.body !== undefined ? { "content-type": "application/json" } : undefined,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message ?? "Não foi possível concluir a operação.");
  return data as T;
}
