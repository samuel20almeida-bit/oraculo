import "server-only";
import fs from "node:fs";
import path from "node:path";

/**
 * Envio de e-mail pelo Resend (API HTTP).
 *   RESEND_API_KEY      chave de envio
 *   ORACULO_EMAIL_FROM  remetente; sem domínio verificado no Resend, só o
 *                       endereço de testes funciona e a entrega se limita
 *                       ao e-mail do dono da conta Resend
 *   ORACULO_EMAIL_OUTBOX  pasta local: grava o e-mail em arquivo em vez de
 *                       enviar (desenvolvimento e testes)
 */
export interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY || process.env.ORACULO_EMAIL_OUTBOX);

export async function sendEmail(mail: Email): Promise<void> {
  const outbox = process.env.ORACULO_EMAIL_OUTBOX;
  if (outbox) {
    fs.mkdirSync(outbox, { recursive: true });
    fs.writeFileSync(path.join(outbox, `${Date.now()}-${mail.to.replace(/[^a-z0-9.@-]/gi, "_")}.json`), JSON.stringify(mail, null, 2));
    return;
  }
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY não configurado.");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: process.env.ORACULO_EMAIL_FROM || "ORÁCULO <onboarding@resend.dev>",
      to: [mail.to],
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend respondeu ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** E-mail de redefinição de senha, nas cores do kit. */
export function resetEmail(name: string, link: string, minutes: number): Omit<Email, "to"> {
  const first = esc(name.split(" ")[0]);
  return {
    subject: "Redefina sua senha do ORÁCULO",
    text: `Olá, ${name.split(" ")[0]}.\n\nRecebemos um pedido para redefinir a senha da sua conta no ORÁCULO.\nAbra o endereço abaixo para criar uma nova senha. Ele vale por ${minutes} minutos e só pode ser usado uma vez.\n\n${link}\n\nSe você não pediu isso, ignore este e-mail: sua senha continua a mesma.\n\nORÁCULO · Projeto Laplace`,
    html: `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#050505;padding:32px 16px;font-family:'Open Sans',Arial,sans-serif;color:#f4f2ea">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#141414;border:1px solid #282828;border-radius:16px">
<tr><td style="padding:32px 28px">
<p style="margin:0 0 24px;font-family:'DejaVu Sans Mono',Menlo,monospace;font-size:13px;letter-spacing:.24em;color:#d9bc75">ORÁCULO</p>
<h1 style="margin:0 0 16px;font-size:24px;font-weight:300;line-height:1.25;color:#f4f2ea">Redefina sua senha</h1>
<p style="margin:0 0 12px;font-size:16px;line-height:1.6;color:#f4f2ea">Olá, ${first}.</p>
<p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#a1a1a1">Recebemos um pedido para redefinir a senha da sua conta. O botão abaixo vale por ${minutes} minutos e só pode ser usado uma vez.</p>
<p style="margin:0 0 24px"><a href="${esc(link)}" style="display:inline-block;background:#f4f2ea;color:#050505;font-weight:600;font-size:16px;text-decoration:none;padding:14px 24px;border-radius:12px">Criar nova senha</a></p>
<p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#a1a1a1">Se o botão não abrir, copie este endereço:</p>
<p style="margin:0 0 24px;font-size:13px;line-height:1.5;word-break:break-all;color:#d9bc75">${esc(link)}</p>
<p style="margin:0;font-size:13px;line-height:1.6;color:#a1a1a1">Se você não pediu isso, ignore este e-mail: sua senha continua a mesma.</p>
</td></tr></table>
<p style="margin:20px 0 0;font-size:12px;color:#6b6b6b">ORÁCULO · Projeto Laplace</p>
</td></tr></table></body></html>`,
  };
}

export interface ReminderItem {
  modality: string;
  /** Datas já no formato dd/mm/aaaa. */
  drawDate: string;
  deadline: string;
  daysLeft: number;
  action: "conferir" | "decidir" | "resgatar";
}

const leftText = (n: number) => (n === 0 ? "termina hoje" : n === 1 ? "falta 1 dia" : `faltam ${n} dias`);
const actionText = (it: ReminderItem) =>
  it.action === "resgatar" ? `prêmio a resgatar até ${it.deadline} (${leftText(it.daysLeft)})`
    : it.action === "decidir" ? `conferido, falta dizer se tem prêmio. O prazo de resgate vai até ${it.deadline} (${leftText(it.daysLeft)})`
      : `ainda não conferido. Se houver prêmio, o prazo vai até ${it.deadline} (${leftText(it.daysLeft)})`;

/** Lembrete de jogos sem conferir e de prêmios perto do prazo. */
export function reminderEmail(name: string, items: ReminderItem[], link: string): Omit<Email, "to"> {
  const first = name.split(" ")[0];
  const claim = items.filter((i) => i.action === "resgatar");
  const urgent = Math.min(...items.map((i) => i.daysLeft));
  const subject = claim.length
    ? `Prêmio a resgatar: ${leftText(Math.min(...claim.map((i) => i.daysLeft)))}`
    : items.length === 1 ? `Você tem 1 jogo para conferir` : `Você tem ${items.length} jogos para conferir`;
  const lines = items.map((it) => `${it.modality}, sorteio de ${it.drawDate}: ${actionText(it)}.`);
  return {
    subject,
    text: `Olá, ${first}.\n\n${lines.join("\n")}\n\nO prêmio é pago a quem apresenta o bilhete original. Abra seus jogos:\n${link}\n\nPara não receber estes avisos, desligue "Avisar por e-mail" em Minha conta.\n\nORÁCULO · Projeto Laplace`,
    html: `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#050505;padding:32px 16px;font-family:'Open Sans',Arial,sans-serif;color:#f4f2ea">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#141414;border:1px solid #282828;border-radius:16px">
<tr><td style="padding:32px 28px">
<p style="margin:0 0 24px;font-family:'DejaVu Sans Mono',Menlo,monospace;font-size:13px;letter-spacing:.24em;color:#d9bc75">ORÁCULO</p>
<h1 style="margin:0 0 16px;font-size:24px;font-weight:300;line-height:1.25;color:#f4f2ea">${claim.length ? "Você tem prêmio a resgatar" : "Você tem jogo para conferir"}</h1>
<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#f4f2ea">Olá, ${esc(first)}.${urgent <= 7 ? " O prazo está perto." : ""}</p>
${items.map((it) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#a1a1a1"><span style="color:#f4f2ea">${esc(it.modality)}, sorteio de ${esc(it.drawDate)}</span><br>${esc(actionText(it))}.</p>`).join("\n")}
<p style="margin:12px 0 24px"><a href="${esc(link)}" style="display:inline-block;background:#f4f2ea;color:#050505;font-weight:600;font-size:16px;text-decoration:none;padding:14px 24px;border-radius:12px">Abrir meus jogos</a></p>
<p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#a1a1a1">O prêmio é pago a quem apresenta o bilhete original.</p>
<p style="margin:0;font-size:13px;line-height:1.6;color:#a1a1a1">Para não receber estes avisos, desligue “Avisar por e-mail” em Minha conta.</p>
</td></tr></table>
<p style="margin:20px 0 0;font-size:12px;color:#6b6b6b">ORÁCULO · Projeto Laplace</p>
</td></tr></table></body></html>`,
  };
}
