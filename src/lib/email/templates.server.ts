// Server-only email templates. Return { subject, html }.

type TenantBrand = {
  name: string;
  logo_url?: string | null;
  contact_email?: string | null;
  address?: string | null;
};

function baseUrl() {
  return process.env.APP_URL || "https://classcenter.lovable.app";
}

function shell(brand: TenantBrand, bodyHtml: string, cta?: { label: string; href: string }) {
  const cta_html = cta
    ? `<p style="margin:28px 0;text-align:center">
        <a href="${cta.href}" style="background:#0f172a;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600;display:inline-block">${cta.label}</a>
      </p>`
    : "";
  const logo = brand.logo_url
    ? `<img src="${brand.logo_url}" alt="${brand.name}" style="max-height:48px;margin-bottom:12px"/>`
    : `<div style="font-size:20px;font-weight:700;color:#0f172a;margin-bottom:12px">${brand.name}</div>`;
  return `<!doctype html><html><body style="margin:0;padding:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
  <div style="max-width:560px;margin:0 auto;padding:32px 20px">
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:28px">
      ${logo}
      ${bodyHtml}
      ${cta_html}
    </div>
    <p style="font-size:12px;color:#64748b;text-align:center;margin-top:20px">
      ${brand.name}${brand.address ? " · " + brand.address : ""}${brand.contact_email ? " · " + brand.contact_email : ""}<br/>
      Puedes ajustar tus preferencias de notificación desde tu portal.
    </p>
  </div></body></html>`;
}

function money(n: number, cur = "DOP") {
  return new Intl.NumberFormat("es-DO", { style: "currency", currency: cur }).format(n);
}

export function tplInvoiceIssued(brand: TenantBrand, d: {
  number: string; ncf?: string | null; total: number; currency: string; due_date: string; student_name: string;
}) {
  return {
    subject: `Nueva factura ${d.number}`,
    html: shell(brand,
      `<h2 style="margin:0 0 12px">Factura emitida</h2>
       <p>Se ha emitido una factura para <strong>${d.student_name}</strong>.</p>
       <table style="width:100%;font-size:14px;margin:16px 0"><tbody>
        <tr><td style="padding:4px 0;color:#64748b">Número</td><td style="text-align:right"><strong>${d.number}</strong></td></tr>
        ${d.ncf ? `<tr><td style="padding:4px 0;color:#64748b">NCF</td><td style="text-align:right"><strong>${d.ncf}</strong></td></tr>` : ""}
        <tr><td style="padding:4px 0;color:#64748b">Total</td><td style="text-align:right"><strong>${money(d.total, d.currency)}</strong></td></tr>
        <tr><td style="padding:4px 0;color:#64748b">Vence</td><td style="text-align:right">${d.due_date}</td></tr>
       </tbody></table>`,
      { label: "Ver en el portal", href: `${baseUrl()}/mis-finanzas` }),
  };
}

export function tplPaymentRecorded(brand: TenantBrand, d: {
  number: string; amount: number; currency: string; student_name: string;
}) {
  return {
    subject: `Pago registrado — ${d.number}`,
    html: shell(brand,
      `<h2 style="margin:0 0 12px">Pago recibido</h2>
       <p>Registramos un pago de <strong>${money(d.amount, d.currency)}</strong> para la factura <strong>${d.number}</strong> de ${d.student_name}. ¡Gracias!</p>`,
      { label: "Ver factura", href: `${baseUrl()}/mis-finanzas` }),
  };
}

export function tplGradePublished(brand: TenantBrand, d: {
  subject_name: string; assignment: string; score: number; max_score: number; student_name: string;
}) {
  return {
    subject: `Nueva calificación — ${d.subject_name}`,
    html: shell(brand,
      `<h2 style="margin:0 0 12px">Calificación publicada</h2>
       <p><strong>${d.student_name}</strong> recibió una nueva nota:</p>
       <p style="font-size:16px"><strong>${d.subject_name}</strong> — ${d.assignment}: <strong>${d.score} / ${d.max_score}</strong></p>`,
      { label: "Ver progreso", href: `${baseUrl()}/estudiante/progreso` }),
  };
}

export function tplAnnouncement(brand: TenantBrand, d: { title: string; body: string }) {
  const preview = (d.body || "").slice(0, 240);
  return {
    subject: `Comunicado: ${d.title}`,
    html: shell(brand,
      `<h2 style="margin:0 0 12px">${d.title}</h2><p>${preview}${preview.length >= 240 ? "…" : ""}</p>`,
      { label: "Leer completo", href: `${baseUrl()}/dashboard` }),
  };
}

export function tplNewMessage(brand: TenantBrand, d: { from_name: string; subject: string }) {
  return {
    subject: `Nuevo mensaje de ${d.from_name}`,
    html: shell(brand,
      `<h2 style="margin:0 0 12px">Tienes un mensaje nuevo</h2>
       <p>De <strong>${d.from_name}</strong>${d.subject ? ` — <em>${d.subject}</em>` : ""}.</p>
       <p style="color:#64748b;font-size:13px">Por privacidad, el contenido solo está disponible al iniciar sesión.</p>`,
      { label: "Abrir mensajes", href: `${baseUrl()}/mensajes` }),
  };
}

export function tplWellbeingUpdate(brand: TenantBrand) {
  return {
    subject: `Actualización en tu proceso de bienestar`,
    html: shell(brand,
      `<h2 style="margin:0 0 12px">Actualización disponible</h2>
       <p>Hay una nueva actualización en tu proceso de bienestar. Ingresa al portal para verla.</p>`,
      { label: "Ir al portal", href: `${baseUrl()}/bienestar` }),
  };
}
