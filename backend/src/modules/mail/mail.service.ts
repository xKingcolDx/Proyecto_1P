import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdirSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';
import * as nodemailer from 'nodemailer';

export interface Correo {
  para: string;
  asunto: string;
  titulo: string;
  parrafos: string[];
  boton?: { texto: string; url: string };
  nota?: string;
}

/**
 * Envío de correos. Prioridad: API de Brevo (BREVO_API_KEY, por HTTPS, funciona en hostings
 * que bloquean SMTP), luego SMTP (SMTP_HOST: Gmail, Outlook, Mailtrap…).
 * Sin ninguno (desarrollo) guarda cada correo como HTML en la carpeta MAIL_OUTBOX_DIR
 * y escribe el enlace en la consola, para poder probar los flujos sin un servidor de correo.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger('Correo');
  private readonly transporte?: nodemailer.Transporter;
  private readonly brevoKey?: string;
  private readonly remitente: string;
  private readonly bandeja: string;

  constructor(config: ConfigService) {
    this.remitente = config.get('MAIL_FROM') ?? 'ServiGest Ecuador <no-responder@servigest.ec>';
    this.bandeja = resolve(config.get('MAIL_OUTBOX_DIR') ?? 'outbox');
    this.brevoKey = config.get<string>('BREVO_API_KEY');
    const host = config.get<string>('SMTP_HOST');
    if (host) {
      const puerto = parseInt(config.get('SMTP_PORT') ?? '587', 10);
      this.transporte = nodemailer.createTransport({
        host,
        port: puerto,
        secure: (config.get('SMTP_SECURE') ?? String(puerto === 465)) === 'true',
        auth: config.get('SMTP_USER') ? { user: config.get('SMTP_USER'), pass: config.get('SMTP_PASS') } : undefined,
        // Sin estos límites, un puerto SMTP bloqueado deja la conexión colgada ~2 min
        // y la función serverless (Vercel) se corta antes de responder.
        connectionTimeout: 6_000,
        greetingTimeout: 6_000,
        socketTimeout: 10_000,
      });
    }
  }

  get modo(): 'smtp' | 'bandeja-local' {
    return this.transporte || this.brevoKey ? 'smtp' : 'bandeja-local';
  }

  /**
   * Envía y espera el resultado, pero nunca lanza error: si el correo falla, la operación
   * (registro, recuperación) igual responde y el usuario puede pedir el reenvío.
   * Se espera el envío porque en Vercel la función se congela al responder y un envío
   * "en segundo plano" no llegaría a salir.
   */
  async enviarSinFallar(c: Correo): Promise<boolean> {
    try {
      await this.enviar(c);
      return true;
    } catch (e) {
      this.logger.error(`No se pudo enviar "${c.asunto}" a ${c.para}: ${(e as Error).message}`);
      return false;
    }
  }

  async enviar(c: Correo): Promise<void> {
    const html = this.plantilla(c);
    const texto = [c.titulo, ...c.parrafos, c.boton ? `${c.boton.texto}: ${c.boton.url}` : '', c.nota ?? '']
      .filter(Boolean)
      .join('\n\n');

    if (this.brevoKey) {
      const m = this.remitente.match(/^(.*)<(.+)>$/);
      const sender = m
        ? { name: m[1].trim().replace(/^"|"$/g, ''), email: m[2].trim() }
        : { email: this.remitente };
      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': this.brevoKey, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sender, to: [{ email: c.para }], subject: c.asunto, htmlContent: html, textContent: texto }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!r.ok) throw new Error(`Brevo ${r.status}: ${await r.text()}`);
      this.logger.log(`Enviado "${c.asunto}" a ${c.para}`);
      return;
    }

    if (this.transporte) {
      await this.transporte.sendMail({ from: this.remitente, to: c.para, subject: c.asunto, html, text: texto });
      this.logger.log(`Enviado "${c.asunto}" a ${c.para}`);
      return;
    }

    // Sin correo configurado: se escribe el enlace en el log. En Vercel el disco es de solo lectura,
    // así que guardar el HTML es opcional y su fallo no interrumpe nada.
    if (c.boton) this.logger.warn(`SMTP no configurado. Enlace para ${c.para}: ${c.boton.url}`);
    try {
      mkdirSync(this.bandeja, { recursive: true });
      const archivo = join(this.bandeja, `${Date.now()}-${c.para.replace(/[^a-z0-9@.]/gi, '_')}.html`);
      writeFileSync(archivo, html, 'utf8');
      this.logger.warn(`SMTP no configurado: "${c.asunto}" para ${c.para} guardado en ${archivo}`);
    } catch {
      this.logger.warn(`SMTP no configurado: "${c.asunto}" para ${c.para} (no se pudo guardar copia local)`);
    }
  }

  private plantilla(c: Correo): string {
    const esc = (s: string) => s.replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[x]!);
    const boton = c.boton
      ? `<p style="text-align:center;margin:28px 0"><a href="${esc(c.boton.url)}" style="background:#0f766e;color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;display:inline-block">${esc(c.boton.texto)}</a></p>
         <p style="font-size:12px;color:#64748b">Si el botón no funciona, copie este enlace en el navegador:<br><a href="${esc(c.boton.url)}" style="color:#0f766e;word-break:break-all">${esc(c.boton.url)}</a></p>`
      : '';
    return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(c.asunto)}</title></head>
<body style="margin:0;background:#f1f5f9;font-family:Segoe UI,Arial,sans-serif;color:#0f172a">
  <div style="max-width:520px;margin:32px auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0">
    <div style="background:#0f766e;color:#fff;padding:18px 28px;font-size:18px;font-weight:700">ServiGest Ecuador</div>
    <div style="padding:28px">
      <h1 style="font-size:20px;margin:0 0 16px">${esc(c.titulo)}</h1>
      ${c.parrafos.map((p) => `<p style="line-height:1.55;margin:0 0 12px">${esc(p)}</p>`).join('')}
      ${boton}
      ${c.nota ? `<p style="font-size:12px;color:#64748b;margin-top:20px">${esc(c.nota)}</p>` : ''}
    </div>
  </div>
</body></html>`;
  }
}
