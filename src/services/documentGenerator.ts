import { GState, jsPDF } from 'jspdf';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { Client, CompanySettings, DailyFieldReport, Invoice, MissionOrder, Quote } from '../types';

export const LEGAL_FOOTER_ARTICLES = [
  'Art. 1 (Force obligatoire & Paiement - Loi n° 2003-036 / TGO Art. 123) : Tout document signe ou facture emise vaut engagement ferme. Tout retard de reglement entraine de plein droit des penalites et frais de recouvrement.',
  "Art. 2 (Reserve de propriete & Garantie) : Les equipements, schemas et prestations demeurent la propriete de l'entreprise jusqu'au paiement integral. Garantie valable hors surtensions, sinistres ou modifications non autorisees.",
  "Art. 3 (Confidentialite & Juridiction) : Document strictement confidentiel. A defaut d'accord amiable, tout litige relatif a l'execution ou au paiement releve de la competence du Tribunal de Commerce d'Antsirabe.",
];

export function buildCompanyFooterSummary(settings: CompanySettings): {
  companyLine: string;
  contactTaxLine: string;
  paymentLine: string;
} {
  const companyName = (settings.companyName || 'KRUKOV TEK ANTSIRABE').toUpperCase();
  const manager = settings.ownerName || settings.managerName || 'Direction Generale';
  const address = settings.address || 'Lot 0704b41BIS Antseva, Antsirabe';
  const phones = [settings.phone, settings.phoneSecondary].filter(Boolean).join(' / ') || '033 51 848 75';
  const email = settings.email || 'krukovtek@gmail.com';

  const taxParts = [
    `NIF : ${settings.nif || '401 86 122 96'}`,
    `STAT : ${settings.stat || '63122 12 2024 0 01200'}`,
    settings.siret ? `SIRET : ${settings.siret}` : '',
    settings.vatNumber ? `TVA : ${settings.vatNumber}` : '',
  ].filter(Boolean);

  const paymentParts = [
    settings.phoneMvola ? `Mvola : ${settings.phoneMvola}` : '',
    settings.phoneOrange ? `Orange Money : ${settings.phoneOrange}` : '',
    settings.bankName && settings.bankRib ? `${settings.bankName} (${settings.bankRib})` : '',
  ].filter(Boolean);

  return {
    companyLine: `${companyName} - Dir. : ${manager} | Siege : ${address}`,
    contactTaxLine: [`Tel : ${phones}`, `Email : ${email}`, ...taxParts].join(' | '),
    paymentLine: paymentParts.join(' | '),
  };
}

function formatAr(amount: number): string {
  return `${Math.round(amount || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} Ar`;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function addPdfHeader(doc: jsPDF, title: string, refCode: string, settings: CompanySettings) {
  doc.setFillColor(84, 21, 21);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text((settings.companyName || 'KRUKOV TEK ANTSIRABE').toUpperCase(), 14, 13);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`${settings.address || ''} | Tel: ${settings.phone || ''} | ${settings.email || ''}`, 14, 20);

  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(title, 196, 13, { align: 'right' });
  doc.setFontSize(10);
  doc.text(`Ref: ${refCode}`, 196, 20, { align: 'right' });

  doc.setTextColor(30, 30, 30);
  doc.setFontSize(8.5);
  const taxIds = [
    `NIF: ${settings.nif || '401 86 122 96'}`,
    `STAT: ${settings.stat || '63122 12 2024 0 01200'}`,
    settings.siret ? `SIRET: ${settings.siret}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  if (taxIds) {
    doc.text(taxIds, 14, 34);
  }
}

function addPdfFooterAllPages(doc: jsPDF, settings: CompanySettings) {
  const totalPages = doc.getNumberOfPages();
  const { companyLine, contactTaxLine, paymentLine } = buildCompanyFooterSummary(settings);
  const pageWidth = 210;
  const footerTop = 262;

  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);

    // Soft progressive blurred/muted wash at bottom of A4 page
    doc.setGState(new GState({ opacity: 0.45 }));
    doc.setFillColor(246, 245, 244);
    doc.rect(0, footerTop, pageWidth, 1.5, 'F');
    doc.setFillColor(242, 241, 240);
    doc.rect(0, footerTop + 1.5, pageWidth, 2, 'F');
    doc.setFillColor(238, 237, 236);
    doc.rect(0, footerTop + 3.5, pageWidth, 31.5, 'F');

    doc.setDrawColor(210, 208, 205);
    doc.setLineWidth(0.25);
    doc.line(14, footerTop + 3.5, 196, footerTop + 3.5);

    // Translucent soft-focus ("plus flou") typography for footer details & legal articles
    doc.setGState(new GState({ opacity: 0.56 }));
    doc.setTextColor(95, 95, 100);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.text(doc.splitTextToSize(companyLine, 160)[0] || companyLine, 14, footerTop + 7.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.text(`Page ${page} / ${totalPages}`, 196, footerTop + 7.5, { align: 'right' });

    const contactText = paymentLine ? `${contactTaxLine} | ${paymentLine}` : contactTaxLine;
    const contactWrapped = doc.splitTextToSize(contactText, 182);
    doc.setFontSize(6.4);
    doc.text(contactWrapped.slice(0, 2), 14, footerTop + 11.2);

    const dividerY = footerTop + 11.2 + Math.min(2, contactWrapped.length) * 2.7 + 0.6;
    doc.setDrawColor(214, 212, 208);
    doc.setLineWidth(0.18);
    doc.line(14, dividerY, 196, dividerY);

    doc.setTextColor(115, 115, 120);
    doc.setFontSize(5.7);
    let legalY = dividerY + 2.8;
    for (const article of LEGAL_FOOTER_ARTICLES) {
      const wrapped = doc.splitTextToSize(article, 182);
      doc.text(wrapped, 14, legalY);
      legalY += wrapped.length * 2.3 + 0.6;
      if (legalY > 295) break;
    }

    doc.setGState(new GState({ opacity: 1 }));
    doc.setTextColor(30, 30, 30);
  }
}

export function downloadInvoicePDF(invoice: Invoice, settings: CompanySettings, client?: Client) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  addPdfHeader(doc, 'FACTURE OFFICIELLE', invoice.id, settings);

  let y = 44;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('CLIENT :', 14, y);
  doc.text('DETAILS DOCUMENT :', 125, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(client?.companyName || invoice.clientName, 14, y);
  doc.text(`Date d'emission : ${invoice.issueDate}`, 125, y);
  y += 5;
  if (client?.address) {
    doc.text(client.address.slice(0, 55), 14, y);
  }
  doc.text(`Echeance : ${invoice.dueDate}`, 125, y);
  y += 5;
  if (client?.phone || client?.email) {
    doc.text(`${client.phone || ''} ${client.email || ''}`.trim(), 14, y);
  }
  doc.text(`Statut : ${invoice.status.toUpperCase()}`, 125, y);
  y += 10;

  doc.setFillColor(245, 245, 244);
  doc.rect(14, y, 182, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Description', 16, y + 5.5);
  doc.text('Qte', 122, y + 5.5, { align: 'right' });
  doc.text('PU HT', 156, y + 5.5, { align: 'right' });
  doc.text('Total HT', 194, y + 5.5, { align: 'right' });
  y += 10;

  doc.setFont('helvetica', 'normal');
  invoice.items.forEach((item) => {
    const lineTotal = item.totalHT ?? item.unitPriceHT * item.quantity;
    const lines = doc.splitTextToSize(item.description, 98);
    if (y + lines.length * 5 > 250) {
      doc.addPage();
      y = 20;
    }
    doc.text(lines, 16, y);
    doc.text(String(item.quantity), 122, y, { align: 'right' });
    doc.text(formatAr(item.unitPriceHT), 156, y, { align: 'right' });
    doc.text(formatAr(lineTotal), 194, y, { align: 'right' });
    y += Math.max(6, lines.length * 4.5 + 2);
    doc.setDrawColor(230, 230, 230);
    doc.line(14, y - 1, 196, y - 1);
  });

  if (y + 30 > 252) {
    doc.addPage();
    y = 20;
  }

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Total HT : ${formatAr(invoice.totalHT)}`, 194, y, { align: 'right' });
  y += 6;
  doc.text(`TVA : ${formatAr(invoice.totalVAT)}`, 194, y, { align: 'right' });
  y += 7;
  doc.setFontSize(12);
  doc.setTextColor(84, 21, 21);
  doc.text(`NET A PAYER TTC : ${formatAr(invoice.totalTTC)}`, 194, y, { align: 'right' });

  doc.setTextColor(80, 80, 80);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  if (invoice.notes) {
    y += 12;
    const noteLines = doc.splitTextToSize(`Notes : ${invoice.notes}`, 182);
    if (y + noteLines.length * 4.5 > 254) {
      doc.addPage();
      y = 20;
    }
    doc.text(noteLines, 14, y);
  }

  addPdfFooterAllPages(doc, settings);
  doc.save(`Facture_${invoice.id}.pdf`);
}

export function downloadQuotePDF(quote: Quote, settings: CompanySettings, client?: Client) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  addPdfHeader(doc, 'DEVIS PRO-FORMA', quote.id, settings);

  let y = 44;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('CLIENT :', 14, y);
  doc.text('INFORMATIONS DEVIS :', 125, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(client?.companyName || quote.clientName, 14, y);
  doc.text(`Date d'emission : ${quote.issueDate}`, 125, y);
  y += 5;
  if (client?.address) doc.text(client.address.slice(0, 55), 14, y);
  doc.text(`Valable jusqu'au : ${quote.validUntil}`, 125, y);
  y += 5;
  doc.text(`Statut : ${quote.status.toUpperCase()}`, 125, y);
  y += 10;

  doc.setFillColor(245, 245, 244);
  doc.rect(14, y, 182, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Prestation / Article', 16, y + 5.5);
  doc.text('Qte', 122, y + 5.5, { align: 'right' });
  doc.text('PU HT', 156, y + 5.5, { align: 'right' });
  doc.text('Total HT', 194, y + 5.5, { align: 'right' });
  y += 10;

  doc.setFont('helvetica', 'normal');
  quote.items.forEach((item) => {
    const lineTotal = item.totalHT ?? item.unitPriceHT * item.quantity;
    const lines = doc.splitTextToSize(item.description, 98);
    if (y + lines.length * 5 > 250) {
      doc.addPage();
      y = 20;
    }
    doc.text(lines, 16, y);
    doc.text(String(item.quantity), 122, y, { align: 'right' });
    doc.text(formatAr(item.unitPriceHT), 156, y, { align: 'right' });
    doc.text(formatAr(lineTotal), 194, y, { align: 'right' });
    y += Math.max(6, lines.length * 4.5 + 2);
  });

  if (y + 30 > 252) {
    doc.addPage();
    y = 20;
  }

  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Total HT : ${formatAr(quote.totalHT)}`, 194, y, { align: 'right' });
  y += 6;
  doc.text(`TVA : ${formatAr(quote.totalVAT)}`, 194, y, { align: 'right' });
  y += 7;
  doc.setFontSize(12);
  doc.setTextColor(84, 21, 21);
  doc.text(`MONTANT TOTAL TTC : ${formatAr(quote.totalTTC)}`, 194, y, { align: 'right' });

  if (quote.notes) {
    y += 12;
    doc.setTextColor(80, 80, 80);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const noteLines = doc.splitTextToSize(`Conditions : ${quote.notes}`, 182);
    if (y + noteLines.length * 4.5 > 254) {
      doc.addPage();
      y = 20;
    }
    doc.text(noteLines, 14, y);
  }

  addPdfFooterAllPages(doc, settings);
  doc.save(`Devis_${quote.id}.pdf`);
}

export function downloadMissionPDF(mission: MissionOrder, settings: CompanySettings) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  addPdfHeader(doc, 'ORDRE DE MISSION', mission.reference, settings);

  let y = 44;
  const rows: [string, string][] = [
    ['Reference', mission.reference],
    ["Date d'emission", mission.issueDate],
    ['Periode', `Du ${mission.startDate} au ${mission.endDate}`],
    ['Client', mission.clientName],
    ['Destination', mission.destination],
    ['Contact client', mission.clientContact || '-'],
    ['Chef de mission', mission.leadTechnicianName],
    ['Techniciens assignes', mission.assignedWorkerNames.join(', ') || '-'],
    ['Transport', `${mission.transportMode} ${mission.vehiclePlate || ''}`.trim()],
    ['Frais alloues', formatAr(mission.allocatedExpenses || 0)],
    ['Statut', mission.status.toUpperCase()],
  ];

  doc.setFontSize(9.5);
  rows.forEach(([label, value]) => {
    const wrapped = doc.splitTextToSize(value, 130);
    if (y + wrapped.length * 4.8 > 250) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.text(`${label} :`, 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(wrapped, 62, y);
    y += Math.max(6, wrapped.length * 4.8);
  });

  y += 4;
  if (y > 248) {
    doc.addPage();
    y = 20;
  }
  doc.setFont('helvetica', 'bold');
  doc.text("Objet de l'intervention :", 14, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  const objLines = doc.splitTextToSize(mission.objectOfMission, 182);
  doc.text(objLines, 14, y);
  y += objLines.length * 5 + 4;

  if (mission.equipmentList) {
    if (y > 246) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.text('Materiel requis :', 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    const eqLines = doc.splitTextToSize(mission.equipmentList, 182);
    doc.text(eqLines, 14, y);
    y += eqLines.length * 5 + 4;
  }

  if (mission.specialInstructions) {
    if (y > 246) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.text('Consignes de securite :', 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    const instLines = doc.splitTextToSize(mission.specialInstructions, 182);
    doc.text(instLines, 14, y);
    y += instLines.length * 5 + 8;
  }

  if (y > 250) {
    doc.addPage();
    y = 20;
  }
  doc.setFont('helvetica', 'bold');
  doc.text(`Validation : ${mission.signedBy}`, 14, y + 4);

  addPdfFooterAllPages(doc, settings);
  doc.save(`Ordre_Mission_${mission.reference}.pdf`);
}

export function downloadFieldReportPDF(report: DailyFieldReport, settings: CompanySettings) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  addPdfHeader(doc, 'RAPPORT CHANTIER', report.id, settings);

  let y = 44;
  const author = report.authorName || report.workerName || '-';
  const progress = report.progressPercentage ?? report.progressPercent ?? 0;
  const work = report.workAccomplished || report.workDoneText || '-';

  const meta: [string, string][] = [
    ['Reference', report.id],
    ['Date / Heure', `${report.date} a ${report.time}`],
    ['Site / Client', `${report.siteName}${report.clientName ? ` (${report.clientName})` : ''}`],
    ['Redacteur', author],
    ['Avancement', `${progress}%`],
    ['Materiel utilise', report.materialsUsed || '-'],
  ];

  doc.setFontSize(9.5);
  meta.forEach(([k, v]) => {
    const lines = doc.splitTextToSize(v, 132);
    if (y + lines.length * 4.8 > 250) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.text(`${k} :`, 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(lines, 56, y);
    y += Math.max(6, lines.length * 4.8);
  });

  y += 5;
  if (y > 248) {
    doc.addPage();
    y = 20;
  }
  doc.setFont('helvetica', 'bold');
  doc.text('Travaux realises :', 14, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  const workLines = doc.splitTextToSize(work, 182);
  doc.text(workLines, 14, y);
  y += workLines.length * 5 + 6;

  if (report.issuesOrDelays) {
    if (y > 248) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.text('Blocages / Observations :', 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.text(doc.splitTextToSize(report.issuesOrDelays, 182), 14, y);
  }

  addPdfFooterAllPages(doc, settings);
  doc.save(`Rapport_Chantier_${report.id}.pdf`);
}

function createA4SectionProperties() {
  return {
    page: {
      size: {
        width: 11906, // A4 width: 210mm in twips
        height: 16838, // A4 height: 297mm in twips
      },
      margin: {
        top: 900,
        right: 900,
        bottom: 1650,
        left: 900,
        footer: 420,
      },
    },
  };
}

function buildDocxFooter(settings: CompanySettings): Footer {
  const { companyLine, contactTaxLine, paymentLine } = buildCompanyFooterSummary(settings);
  const fullContactLine = paymentLine ? `${contactTaxLine} | ${paymentLine}` : contactTaxLine;

  return new Footer({
    children: [
      new Paragraph({
        border: {
          top: { style: BorderStyle.SINGLE, size: 4, color: 'E5E7EB', space: 4 },
        },
        shading: { fill: 'FAFAFA' },
        spacing: { before: 60, after: 30 },
        children: [
          new TextRun({ text: `${companyLine}   |   Page `, size: 14, bold: true, color: '8A8A92' }),
          new TextRun({ children: [PageNumber.CURRENT], size: 14, bold: true, color: '8A8A92' }),
          new TextRun({ text: ' / ', size: 14, color: '8A8A92' }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 14, bold: true, color: '8A8A92' }),
        ],
      }),
      new Paragraph({
        shading: { fill: 'FAFAFA' },
        spacing: { after: 40 },
        children: [new TextRun({ text: fullContactLine, size: 13, color: '9CA3AF' })],
      }),
      ...LEGAL_FOOTER_ARTICLES.map(
        (article, idx) =>
          new Paragraph({
            shading: { fill: 'FAFAFA' },
            spacing: {
              before: idx === 0 ? 30 : 10,
              after: idx === LEGAL_FOOTER_ARTICLES.length - 1 ? 40 : 15,
            },
            children: [new TextRun({ text: article, size: 12, color: 'A1A1AA', italics: true })],
          })
      ),
    ],
  });
}

function buildItemsTable(items: Invoice['items']): Table {
  const headerRow = new TableRow({
    children: ['Description', 'Qte', 'PU HT', 'Total HT'].map(
      (label) =>
        new TableCell({
          shading: { fill: 'F3F4F6' },
          children: [
            new Paragraph({
              children: [new TextRun({ text: label, bold: true, size: 20 })],
            }),
          ],
        })
    ),
  });

  const bodyRows = items.map((item) => {
    const lineTotal = item.totalHT ?? item.unitPriceHT * item.quantity;
    return new TableRow({
      children: [
        item.description,
        String(item.quantity),
        formatAr(item.unitPriceHT),
        formatAr(lineTotal),
      ].map(
        (val) =>
          new TableCell({
            children: [new Paragraph({ children: [new TextRun({ text: val, size: 19 })] })],
          })
      ),
    });
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 1, color: 'D1D5DB' },
      bottom: { style: BorderStyle.SINGLE, size: 1, color: 'D1D5DB' },
      left: { style: BorderStyle.SINGLE, size: 1, color: 'D1D5DB' },
      right: { style: BorderStyle.SINGLE, size: 1, color: 'D1D5DB' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: 'E5E7EB' },
      insideVertical: { style: BorderStyle.SINGLE, size: 1, color: 'E5E7EB' },
    },
    rows: [headerRow, ...bodyRows],
  });
}

export async function downloadInvoiceDOCX(invoice: Invoice, settings: CompanySettings, client?: Client) {
  const doc = new Document({
    sections: [
      {
        properties: createA4SectionProperties(),
        footers: { default: buildDocxFooter(settings) },
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: `${(settings.companyName || 'KRUKOV TEK').toUpperCase()} - FACTURE ${invoice.id}`, bold: true })],
          }),
          new Paragraph({
            children: [new TextRun({ text: `${settings.address} | Tel: ${settings.phone} | ${settings.email}`, size: 19 })],
          }),
          new Paragraph({ text: '' }),
          new Paragraph({
            children: [new TextRun({ text: `Client : ${client?.companyName || invoice.clientName}`, bold: true })],
          }),
          new Paragraph({
            children: [new TextRun({ text: `Emission : ${invoice.issueDate} | Echeance : ${invoice.dueDate} | Statut : ${invoice.status.toUpperCase()}` })],
          }),
          new Paragraph({ text: '' }),
          buildItemsTable(invoice.items),
          new Paragraph({ text: '' }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: `Total HT : ${formatAr(invoice.totalHT)}`, bold: true })],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: `TVA : ${formatAr(invoice.totalVAT)}`, bold: true })],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: `NET A PAYER TTC : ${formatAr(invoice.totalTTC)}`, bold: true, size: 24 })],
          }),
          ...(invoice.notes ? [new Paragraph({ text: `Notes : ${invoice.notes}` })] : []),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `Facture_${invoice.id}.docx`);
}

export async function downloadQuoteDOCX(quote: Quote, settings: CompanySettings, client?: Client) {
  const doc = new Document({
    sections: [
      {
        properties: createA4SectionProperties(),
        footers: { default: buildDocxFooter(settings) },
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: `${(settings.companyName || 'KRUKOV TEK').toUpperCase()} - DEVIS ${quote.id}`, bold: true })],
          }),
          new Paragraph({
            children: [new TextRun({ text: `${settings.address} | Tel: ${settings.phone} | ${settings.email}`, size: 19 })],
          }),
          new Paragraph({ text: '' }),
          new Paragraph({
            children: [new TextRun({ text: `Client : ${client?.companyName || quote.clientName}`, bold: true })],
          }),
          new Paragraph({
            children: [new TextRun({ text: `Emission : ${quote.issueDate} | Validite : ${quote.validUntil} | Statut : ${quote.status.toUpperCase()}` })],
          }),
          new Paragraph({ text: '' }),
          buildItemsTable(quote.items),
          new Paragraph({ text: '' }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: `Total HT : ${formatAr(quote.totalHT)}`, bold: true })],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: `TVA : ${formatAr(quote.totalVAT)}`, bold: true })],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: `TOTAL TTC : ${formatAr(quote.totalTTC)}`, bold: true, size: 24 })],
          }),
          ...(quote.notes ? [new Paragraph({ text: `Conditions : ${quote.notes}` })] : []),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `Devis_${quote.id}.docx`);
}

export async function downloadMissionDOCX(mission: MissionOrder, settings: CompanySettings) {
  const doc = new Document({
    sections: [
      {
        properties: createA4SectionProperties(),
        footers: { default: buildDocxFooter(settings) },
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: `ORDRE DE MISSION - ${mission.reference}`, bold: true })],
          }),
          new Paragraph({ text: `${settings.companyName} | ${settings.address}` }),
          new Paragraph({ text: '' }),
          new Paragraph({ text: `Client : ${mission.clientName}` }),
          new Paragraph({ text: `Destination : ${mission.destination}` }),
          new Paragraph({ text: `Periode : Du ${mission.startDate} au ${mission.endDate}` }),
          new Paragraph({ text: `Chef de mission : ${mission.leadTechnicianName}` }),
          new Paragraph({ text: `Equipe : ${mission.assignedWorkerNames.join(', ') || '-'}` }),
          new Paragraph({ text: `Transport : ${mission.transportMode} ${mission.vehiclePlate || ''}` }),
          new Paragraph({ text: `Frais alloues : ${formatAr(mission.allocatedExpenses || 0)}` }),
          new Paragraph({ text: '' }),
          new Paragraph({ children: [new TextRun({ text: "Objet de l'intervention :", bold: true })] }),
          new Paragraph({ text: mission.objectOfMission }),
          ...(mission.equipmentList ? [new Paragraph({ text: `Materiel : ${mission.equipmentList}` })] : []),
          ...(mission.specialInstructions ? [new Paragraph({ text: `Consignes : ${mission.specialInstructions}` })] : []),
          new Paragraph({ text: '' }),
          new Paragraph({ children: [new TextRun({ text: `Validation : ${mission.signedBy}`, bold: true })] }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `Ordre_Mission_${mission.reference}.docx`);
}

export async function downloadFieldReportDOCX(report: DailyFieldReport, settings: CompanySettings) {
  const author = report.authorName || report.workerName || '-';
  const progress = report.progressPercentage ?? report.progressPercent ?? 0;
  const work = report.workAccomplished || report.workDoneText || '-';

  const doc = new Document({
    sections: [
      {
        properties: createA4SectionProperties(),
        footers: { default: buildDocxFooter(settings) },
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: `RAPPORT JOURNALIER DE CHANTIER - ${report.id}`, bold: true })],
          }),
          new Paragraph({ text: `${settings.companyName} | ${settings.address}` }),
          new Paragraph({ text: '' }),
          new Paragraph({ text: `Date : ${report.date} a ${report.time}` }),
          new Paragraph({ text: `Site : ${report.siteName}` }),
          new Paragraph({ text: `Redacteur : ${author}` }),
          new Paragraph({ text: `Avancement : ${progress}%` }),
          new Paragraph({ text: `Materiel utilise : ${report.materialsUsed || '-'}` }),
          new Paragraph({ text: '' }),
          new Paragraph({ children: [new TextRun({ text: 'Travaux realises :', bold: true })] }),
          new Paragraph({ text: work }),
          ...(report.issuesOrDelays ? [new Paragraph({ text: `Blocages : ${report.issuesOrDelays}` })] : []),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `Rapport_Chantier_${report.id}.docx`);
}
