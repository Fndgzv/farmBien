import { SignosVitalesReceta } from '../../models/receta.model';

export type RecetaPrintMedicamento = {
  nombre: string;
  dosis: string;
  via: string;
  frecuencia: string;
  duracion: string;
  categoria?: string;
  indicaciones?: string;
  cantidad?: number;
};

export type RecetaPrintData = {
  medicoNombre: string;
  medicoTitulo: string;
  medicoEscuela: string;
  logoEscuelaUrl?: string;
  cedula: string;
  pacienteNombre: string;
  fecha: string;
  citaSeguimiento?: string;
  diagnosticos: string[];
  edad?: string;
  alergias?: string;
  signosVitales?: string[];
  recomendaciones?: string;
  direccion?: string;
  telefono?: string;
  folio?: string;
  cancelada?: boolean;
  medicamentos: RecetaPrintMedicamento[];
};

export function repararMojibake(valor: unknown): string {
  const original = String(valor ?? '');
  if (!original) return '';

  const indicadorMojibake = /\u00C3|\u00C2|\u00E2[\u0080-\u00BF]/;
  if (!indicadorMojibake.test(original)) {
    return original;
  }

  try {
    const bytes = Uint8Array.from([...original].map((char) => char.charCodeAt(0) & 0xff));
    const reparado = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    return reparado || original;
  } catch {
    return original;
  }
}

export function escaparHtml(v: unknown): string {
  return repararMojibake(String(v ?? ''))
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function numero(value: number | string | null | undefined): number | null {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function construirResumenSignosVitales(sv?: SignosVitalesReceta | null): string[] {
  if (!sv) return [];

  const peso = numero(sv.pesoKg);
  const tallaCm = numero(sv.tallaCm);
  let imc = numero(sv.imc);

  if (imc == null && peso != null && tallaCm != null && tallaCm > 0) {
    const tallaM = tallaCm / 100;
    const calculado = tallaM > 0 ? (peso / (tallaM * tallaM)) : null;
    imc = (calculado != null && Number.isFinite(calculado)) ? Math.round(calculado * 10) / 10 : null;
  }

  const presion = sv.presionSis != null || sv.presionDia != null
    ? `${sv.presionSis ?? '?'}/${sv.presionDia ?? '?'}`
    : '';

  const rows = [
    ['Peso', sv?.pesoKg != null ? `${sv.pesoKg} kg` : ''],
    ['Talla', sv?.tallaCm != null ? `${sv.tallaCm} cm` : ''],
    ['IMC', imc != null && Number.isFinite(imc) ? `${imc}` : ''],
    ['TA', presion],
    ['FC', sv?.fc != null ? `${sv.fc} lpm` : ''],
    ['FR', sv?.fr != null ? `${sv.fr} rpm` : ''],
    ['Temp', sv?.temperatura != null ? `${sv.temperatura} °C` : ''],
    ['SpO2', sv?.spo2 != null ? `${sv.spo2}%` : ''],
    ['Glucosa', sv?.glucosaCapilar != null ? `${sv.glucosaCapilar} mg/dL` : ''],
  ];

  return rows
    .filter(([, value]) => !!String(value || '').trim())
    .map(([label, value]) => `${label}: ${value}`);
}

function enumerarDiagnosticos(diagnosticos: string[] = []): string {
    const lista = (Array.isArray(diagnosticos) ? diagnosticos : [])
      .map((diagnostico) => String(diagnostico || '').trim())
      .filter(Boolean);

    if (!lista.length) return '—';
    return lista.map((diagnostico, index) => `${index + 1}. ${diagnostico}`).join(' · ');
  }

function construirFilasMedicamentosImpresion(medicamentos: RecetaPrintMedicamento[] = []): string {
    if (!medicamentos.length) {
      return `<div class="med-empty">— Sin medicamentos —</div>`;
    }

    const items = medicamentos.map((m, index) => {
      const tiempoTratamiento = [
        String(m.frecuencia || '').trim(),
        m.duracion ? `por ${String(m.duracion).trim()}` : '',
      ].filter(Boolean).join(' ');

      return `
        <article class="med-item">
          <div class="med-head">
            <span class="med-num">${index + 1}.</span>
            <span class="med-name">${escaparHtml(m.nombre || '—')}</span>
          </div>
          <div class="med-detail">
            <b>Dosis:</b> ${escaparHtml(m.dosis || '—')}, <b>Vía:</b> ${escaparHtml(m.via || '—')}, ${escaparHtml(tiempoTratamiento || '—')}
            ${m.cantidad != null ? `<b>Cant.:</b> ${escaparHtml(m.cantidad)}` : ''}
          </div>
          ${m.indicaciones ? `<div class="med-ind"><b>Indicaciones:</b> ${escaparHtml(m.indicaciones)}</div>` : ``}
        </article>
      `;
    }).join('');

    return `<div class="med-list">${items}</div>`;
  }

function construirHtmlCopiaReceta(data: RecetaPrintData): string {
    const diagnostico = enumerarDiagnosticos(data.diagnosticos || []);
    const recomendaciones = String(data.recomendaciones || '').trim();
    const signosVitales = Array.isArray(data.signosVitales) ? data.signosVitales.filter(Boolean) : [];
    const alergias = String(data.alergias || '').trim() || 'No referidas';
    const footerDerecha = [
      String(data.direccion || '').trim(),
      data.telefono ? `Tel: ${String(data.telefono).trim()}` : '',
    ].filter(Boolean).join(' · ');
    const tituloYCedula = `${data.medicoTitulo ? escaparHtml(data.medicoTitulo) : '—'} · Céd. Prof.: ${escaparHtml(data.cedula || '—')}`;
    const citaSeguimiento = String(data.citaSeguimiento || '').trim();
    const tieneCitaSeguimiento = !!citaSeguimiento;
  const folio = data.folio ? `<span>Folio ${escaparHtml(data.folio)}</span>` : '';
  const estado = data.cancelada ? '<b>RECETA CANCELADA</b> ' : '';
    const logoEscuelaUrl = String(data.logoEscuelaUrl || '').trim();
    const logoEscuelaHtml = logoEscuelaUrl
      ? `
        <div class="doctor-logo-wrap">
          <img src="${escaparHtml(logoEscuelaUrl)}" alt="Logo escuela" onerror="this.style.display='none';" />
        </div>
      `
      : '';

    const signosHtml = signosVitales.length
      ? signosVitales.map((signo) => `<span class="sv-pill">${escaparHtml(signo)}</span>`).join('')
      : `<span class="sv-pill">Sin registro</span>`;

    return `
      <section class="rx-page">
        <table class="rx-table">
          <thead>
            <tr>
              <th>
                <div class="doctor-head ${logoEscuelaHtml ? 'with-logo' : ''}">
                  ${logoEscuelaHtml}
                  <div class="doctor-name">${escaparHtml(data.medicoNombre || '—')}</div>
                  <div class="doctor-line">${tituloYCedula}</div>
                  <div class="doctor-line">${escaparHtml(data.medicoEscuela || '—')}</div>
                </div>

                <div class="top-line">
                  <span>${tieneCitaSeguimiento ? `<b>Cita seguimiento:</b> ${escaparHtml(citaSeguimiento)}` : ''}</span>
                  <span><b>Fecha:</b> ${escaparHtml(data.fecha || '—')}</span>
                </div>

                ${folio || estado ? `<div class="dx-line">${estado}${folio}</div>` : ''}

                <div class="divider"></div>

                <div class="top-line">
                  <span><b>Paciente:</b> ${escaparHtml(data.pacienteNombre || '—')}</span>
                  <span><b>Edad:</b> ${escaparHtml(data.edad || '—')}</span>
                </div>

                <div class="dx-line">
                  <b>Diagnóstico:</b> ${escaparHtml(diagnostico)}
                </div>
              </th>
            </tr>
          </thead>

          <tbody>
            <tr class="body-row">
              <td>
                <div class="content-stack">
                  <div class="compact-grid">
                    <div class="sv-block">
                      <div class="compact-label">Signos vitales</div>
                      <div class="sv-grid">${signosHtml}</div>
                    </div>
                    <div class="alergias-block">
                      <div class="compact-label">Alergias</div>
                      <div class="alergias-value">${escaparHtml(alergias)}</div>
                    </div>
                  </div>

                  <section class="med-section">
                    <div class="section-title">Medicamentos</div>
                    ${construirFilasMedicamentosImpresion(data.medicamentos)}
                  </section>

                  ${recomendaciones ? `
                    <section class="notes-section">
                      <div class="section-title">Indicaciones generales</div>
                      <div class="notes-body">${escaparHtml(recomendaciones)}</div>
                    </section>
                  ` : ``}
                </div>
              </td>
            </tr>
          </tbody>

          <tfoot>
            <tr class="footer-row">
              <td>
                <div class="signature-block">
                  <div class="signature-line"></div>
                  <div class="signature-name">${escaparHtml(data.medicoNombre || '—')}</div>
                </div>
                <div class="footer-divider"></div>
                <div class="footer">${footerDerecha ? escaparHtml(footerDerecha) : '&nbsp;'}</div>
              </td>
            </tr>
          </tfoot>
        </table>
      </section>
    `;
  }

export function construirHtmlImpresionReceta(data: RecetaPrintData, copias = 1): string {
    const totalCopias = Math.max(1, Math.trunc(copias));
    const paginas = Array.from({ length: totalCopias }, () => construirHtmlCopiaReceta(data)).join('');

    return `
<!doctype html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Receta</title>
  <style>
    @page { size: 5.5in 8.5in; margin: 4mm; }

    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      min-height: 100%;
      font-family: Arial, sans-serif;
      color: #111;
      background: #fff;
    }

    body {
      box-sizing: border-box;
    }

    .rx-page {
      width: 100%;
      min-height: calc(8.5in - 8mm);
      box-sizing: border-box;
      page-break-after: always;
      break-after: page;
      padding: 0;
    }

    .rx-page:last-of-type {
      page-break-after: auto;
      break-after: auto;
    }

    .rx-table {
      width: 100%;
      height: calc(8.5in - 8mm);
      border-collapse: collapse;
      border: 1px solid #dedede;
      border-radius: 2mm;
      overflow: hidden;
      table-layout: fixed;
    }

    .rx-table thead {
      display: table-header-group;
    }

    .rx-table tfoot {
      display: table-footer-group;
    }

    .rx-table tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .rx-table th,
    .rx-table td {
      text-align: left;
      vertical-align: top;
      padding: 0;
      font-weight: normal;
    }

    .doctor-head {
      position: relative;
    }

    .doctor-head.with-logo {
      padding-right: 22mm;
      min-height: 16mm;
    }

    .doctor-head.with-logo + .top-line {
      padding-right: 22mm;
    }

    .doctor-logo-wrap {
      position: absolute;
      right: 0;
      top: 0.5mm;
      width: 16mm;
      height: 16mm;
      max-width: 16mm;
      max-height: 16mm;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }

    .doctor-logo-wrap img,
    .doctor-logo {
      width: auto;
      height: auto;
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
      display: block;
    }

    .doctor-name {
      text-align: center;
      font-size: 11pt;
      font-weight: 800;
      line-height: 1.2;
      margin-top: 2mm;
    }

    .doctor-line {
      text-align: center;
      font-size: 8pt;
      margin-top: .8mm;
      color: #2f2f2f;
      line-height: 1.25;
    }

    .top-line {
      margin-top: 1.4mm;
      display: flex;
      justify-content: space-between;
      gap: 6mm;
      font-size: 8pt;
      line-height: 1.2;
    }

    .divider {
      border-top: 1px solid #8f8f8f;
      margin: 1.4mm 0;
    }

    .dx-line {
      margin-top: 1mm;
      font-size: 8pt;
      line-height: 1.25;
    }

    .rx-table thead th {
      padding: 0 3.2mm 1.8mm;
    }

    .rx-table tbody td {
      padding: 0 3.2mm;
    }

    .rx-table tfoot td {
      padding: 0 3.2mm 2.2mm;
      vertical-align: bottom;
    }

    .body-row td {
      padding-top: .8mm;
      padding-bottom: .6mm;
    }

    .content-stack {
      display: flex;
      flex-direction: column;
      gap: 1.4mm;
    }

    .compact-grid {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
      gap: 1.6mm 2.6mm;
      padding: 0;
      border: none;
      outline: none;
      box-shadow: none;
      border-radius: 0;
      background: transparent;
    }

    .sv-block,
    .alergias-block {
      border: 1px solid #e1e1e1;
      border-radius: 1.5mm;
      padding: .9mm 1.1mm;
      background: #fff;
    }

    .compact-label {
      font-size: 7.1pt;
      font-weight: 800;
      margin-bottom: .6mm;
      color: #222;
      letter-spacing: .02em;
    }

    .sv-grid {
      display: flex;
      flex-wrap: wrap;
      gap: .8mm;
    }

    .sv-pill {
      display: inline-flex;
      align-items: center;
      border: 1px solid #d8d8d8;
      border-radius: 999px;
      padding: .35mm 1.1mm;
      font-size: 7pt;
      line-height: 1.2;
      background: #fff;
      color: #222;
      white-space: nowrap;
    }

    .alergias-value {
      font-size: 7.2pt;
      line-height: 1.2;
      white-space: pre-wrap;
      word-break: break-word;
      min-height: 3.8mm;
    }

    .med-section,
    .notes-section {
      display: flex;
      flex-direction: column;
      gap: .9mm;
    }

    .section-title {
      font-size: 8pt;
      font-weight: 800;
      color: #111;
    }

    .med-list {
      display: flex;
      flex-direction: column;
      gap: .9mm;
    }

    .med-empty {
      border: 1px dashed #cfcfcf;
      border-radius: 2mm;
      padding: 1.9mm 1.6mm;
      text-align: center;
      font-size: 7.4pt;
      color: #666;
    }

    .med-item {
      border: 1px solid #e6e6e6;
      border-radius: 2mm;
      padding: 1.2mm 1.6mm;
      background: #fff;
    }

    .med-head {
      display: flex;
      gap: 1.1mm;
      align-items: flex-start;
      font-size: 8pt;
      line-height: 1.2;
    }

    .med-num {
      min-width: 4mm;
      color: #b7307f;
      font-weight: 800;
    }

    .med-name {
      font-weight: 800;
      word-break: break-word;
    }

    .med-detail {
      margin-top: .7mm;
      font-size: 7.1pt;
      line-height: 1.22;
      word-break: break-word;
    }

    .med-ind {
      margin-top: .6mm;
      font-size: 7.1pt;
      line-height: 1.25;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .notes-body {
      border: 1px solid #e6e6e6;
      border-radius: 2mm;
      min-height: 4.8mm;
      padding: 1mm 1.4mm;
      font-size: 7.2pt;
      line-height: 1.25;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .footer-row td {
      padding-top: 2.2mm;
    }

    .signature-block {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1.1mm;
    }

    .signature-line {
      width: 62mm;
      border-top: 1px solid #444;
      height: 0;
    }

    .signature-name {
      font-size: 8pt;
      font-weight: 700;
      text-align: center;
      word-break: break-word;
    }

    .footer-divider {
      border-top: 1px solid #8f8f8f;
      margin-top: 1.8mm;
      padding-top: 1.1mm;
    }

    .footer {
      display: flex;
      justify-content: flex-end;
      gap: 2mm;
      font-size: 7pt;
      color: #555;
      line-height: 1.25;
      text-align: right;
      min-height: 3.5mm;
    }

    @media screen {
      body {
        background: #f4f4f4;
        padding: 8px;
      }

      .rx-page {
        max-width: 5.5in;
        min-height: 8.5in;
        margin: 0 auto 10px;
      }
    }

    @media print {
      body {
        background: #fff;
      }

      .rx-page {
        margin: 0;
      }
    }
  </style>
</head>
<body>
  ${paginas}

  <script>
    window.onload = () => setTimeout(() => window.print(), 180);
    window.onafterprint = () => window.close();
  </script>
</body>
</html>`;
  }

export function renderizarHtmlImpresion(html: string, targetWindow?: Window | null) {
  const w = targetWindow && !targetWindow.closed
    ? targetWindow
    : window.open('', '_blank', 'width=900,height=1200');

  if (!w) throw new Error('No se pudo abrir ventana de impresión (popup bloqueado)');

  w.document.open();
  w.document.write(html);
  w.document.close();
}
