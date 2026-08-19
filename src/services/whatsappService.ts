import { 
  WhatsAppConfig, 
  WhatsAppMessageLog, 
  UserAccount, 
  MonthlyWageConfig, 
  WorkerSalaryPayment, 
  MissionOrder, 
  Invoice, 
  Quote, 
  SiteIncidentReport, 
  TimePunch, 
  DailyFieldReport,
  CompanySettings
} from '../types';
import { formatAriary } from '../utils';

const CONFIG_STORAGE_KEY = 'krukov_whatsapp_config';
const LOGS_STORAGE_KEY = 'krukov_whatsapp_logs';

export const DEFAULT_WHATSAPP_CONFIG: WhatsAppConfig = {
  enabled: true,
  businessPhoneNumber: '+261 34 89 201 45',
  gatewayProvider: 'web_bridge',
  connected: true,
  connectedAt: new Date().toISOString(),
  autoSendPointage: true,
  autoSendIncidents: true,
  autoSendMissions: true,
  autoSendSalaryPayslip: true,
  autoSendInvoiceReminders: true,
  adminAlertNumber: '+261 34 00 000 00'
};

/**
 * Formats any raw Madagascar phone number into clean international format without symbols
 * Examples:
 *   "034 12 345 67" -> "261341234567"
 *   "+261 38 99 888 77" -> "261389988877"
 *   "0321234567" -> "261321234567"
 */
export function formatMadagascarPhone(raw: string | undefined | null): string {
  if (!raw) return '';
  let cleaned = raw.replace(/[^\d+]/g, '');
  if (cleaned.startsWith('+')) {
    cleaned = cleaned.substring(1);
  }
  if (cleaned.startsWith('0')) {
    cleaned = '261' + cleaned.substring(1);
  }
  if (!cleaned.startsWith('261') && (cleaned.startsWith('32') || cleaned.startsWith('33') || cleaned.startsWith('34') || cleaned.startsWith('37') || cleaned.startsWith('38'))) {
    cleaned = '261' + cleaned;
  }
  return cleaned;
}

/**
 * Human-readable display format for Madagascar phone
 */
export function formatPhoneDisplay(raw: string | undefined | null): string {
  const clean = formatMadagascarPhone(raw);
  if (!clean || clean.length < 9) return raw || '';
  if (clean.startsWith('261')) {
    const operatorCode = clean.substring(3, 5);
    const part1 = clean.substring(5, 7);
    const part2 = clean.substring(7, 10);
    const part3 = clean.substring(10);
    return `+261 ${operatorCode} ${part1} ${part2} ${part3}`.trim();
  }
  return raw || '';
}

/**
 * Loads current WhatsApp integration configuration
 */
export function getWhatsAppConfig(): WhatsAppConfig {
  try {
    const stored = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (stored) {
      return { ...DEFAULT_WHATSAPP_CONFIG, ...JSON.parse(stored) };
    }
  } catch (err) {
    console.error('Failed to load WhatsApp config', err);
  }
  return DEFAULT_WHATSAPP_CONFIG;
}

/**
 * Saves WhatsApp configuration
 */
export function saveWhatsAppConfig(config: WhatsAppConfig): void {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch (err) {
    console.error('Failed to save WhatsApp config', err);
  }
}

/**
 * Retrieves message dispatch logs
 */
export function getWhatsAppLogs(): WhatsAppMessageLog[] {
  try {
    const stored = localStorage.getItem(LOGS_STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (err) {
    console.error('Failed to load WhatsApp logs', err);
  }
  return [];
}

/**
 * Adds an entry to WhatsApp dispatch history
 */
export function recordWhatsAppLog(
  data: Omit<WhatsAppMessageLog, 'id' | 'timestamp' | 'date' | 'time'>
): WhatsAppMessageLog {
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  const timeStr = now.toTimeString().split(' ')[0];

  const newLog: WhatsAppMessageLog = {
    id: `WA-${Date.now().toString(36).toUpperCase()}`,
    timestamp: now.toISOString(),
    date: dateStr,
    time: timeStr,
    ...data
  };

  try {
    const existing = getWhatsAppLogs();
    const updated = [newLog, ...existing].slice(0, 100); // keep last 100
    localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error('Failed to record WhatsApp log', err);
  }

  return newLog;
}

/**
 * Opens WhatsApp Web / Mobile directly with the phone and text pre-filled
 */
export function openWhatsAppDirect(phone: string, message: string, category: WhatsAppMessageLog['category'] = 'discussion', recipientName: string = 'Destinataire'): string {
  const sanitizedPhone = formatMadagascarPhone(phone);
  const encodedText = encodeURIComponent(message);
  
  let targetUrl = '';
  if (sanitizedPhone) {
    targetUrl = `https://api.whatsapp.com/send?phone=${sanitizedPhone}&text=${encodedText}`;
  } else {
    // Open without phone if not available so user can choose recipient
    targetUrl = `https://api.whatsapp.com/send?text=${encodedText}`;
  }

  // Record log
  recordWhatsAppLog({
    recipientName,
    recipientPhone: sanitizedPhone || 'Non spécifié',
    category,
    messagePreview: message.slice(0, 120) + (message.length > 120 ? '...' : ''),
    status: 'envoye',
    directLinkUrl: targetUrl
  });

  // Try opening window
  try {
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  } catch (err) {
    console.warn('Popup blocked, falling back to direct navigation', err);
    window.location.href = targetUrl;
  }

  return targetUrl;
}

// -------------------------------------------------------------
// WhatsApp Professional Message Builders (without emojis)
// -------------------------------------------------------------

/**
 * Generates formatted WhatsApp text for Monthly Payslip / Salary Settlement
 */
export function buildSalarySlipWhatsAppMessage(
  worker: UserAccount,
  config: MonthlyWageConfig,
  summary: {
    workedDays: number;
    workedHours: number;
    overtimeHours: number;
    dailySalaryEarned: number;
    hourlySalaryEarned: number;
    primeChantierEarned: number;
    totalEarned: number;
    totalAdvancesPaid: number;
    netBalanceDue: number;
  },
  latestPayment?: WorkerSalaryPayment,
  companyName: string = 'KRUKOV TEK'
): string {
  const dateStr = new Date().toLocaleDateString('fr-FR');
  
  let msg = `*AVIS DE SALAIRE & REGLEMENT - ${companyName.toUpperCase()}*\n`;
  msg += `*Mois :* ${config.monthLabel}\n`;
  msg += `*Date d'émission :* ${dateStr}\n`;
  msg += `------------------------------------\n`;
  msg += `*Collaborateur :* ${worker.name.toUpperCase()}\n`;
  msg += `*Matricule :* ${worker.matricule || 'N/A'}\n`;
  msg += `*Poste :* ${worker.qualification || worker.role}\n`;
  msg += `------------------------------------\n`;
  msg += `*RECAPITULATIF D'ACTIVITE*\n`;
  msg += `• Jours realises : *${summary.workedDays} jrs* / Quota : ${config.workingDaysTarget} jrs\n`;
  msg += `• Heures effectuees : *${summary.workedHours.toFixed(1)} h* (dont ${summary.overtimeHours.toFixed(1)} h supp.)\n`;
  
  if (worker.rateType === 'journalier' || !worker.rateType) {
    msg += `• Bareme journalier : ${formatAriary(worker.dailyRate || 0)} / jour\n`;
  } else if (worker.rateType === 'horaire') {
    msg += `• Bareme horaire : ${formatAriary(worker.hourlyRate || 0)} / heure\n`;
  } else {
    msg += `• Base mensuelle : ${formatAriary(worker.monthlyBaseSalary || 0)}\n`;
  }

  msg += `------------------------------------\n`;
  msg += `*DECOMPTE FINANCIER*\n`;
  msg += `• Salaire brut acquis : *${formatAriary(summary.totalEarned)}*\n`;
  if (summary.primeChantierEarned > 0) {
    msg += `• Dont primes chantiers : ${formatAriary(summary.primeChantierEarned)}\n`;
  }
  msg += `• Acomptes deja percus : -${formatAriary(summary.totalAdvancesPaid)}\n`;
  msg += `------------------------------------\n`;
  msg += `*NET A PAYER : ${formatAriary(summary.netBalanceDue)}*\n`;

  if (latestPayment) {
    msg += `------------------------------------\n`;
    msg += `*DERNIER REGLEMENT EFFECTUE*\n`;
    msg += `• Ref Recu : ${latestPayment.id}\n`;
    msg += `• Mode : ${latestPayment.paymentMethod.toUpperCase()}\n`;
    msg += `• Montant : ${formatAriary(latestPayment.amount)}\n`;
    msg += `• Valide par : ${latestPayment.recordedBy}\n`;
  }

  msg += `------------------------------------\n`;
  msg += `Direction des Ressources & Finances - ${companyName}\n`;
  msg += `Antsirabe, Madagascar`;

  return msg;
}

/**
 * Generates formatted WhatsApp text for Mission Order
 */
export function buildMissionOrderWhatsAppMessage(
  mission: MissionOrder,
  companyName: string = 'KRUKOV TEK'
): string {
  let msg = `*ORDRE DE MISSION OFFICIEL - ${companyName.toUpperCase()}*\n`;
  msg += `*Reference :* ${mission.reference} (${mission.id})\n`;
  msg += `*Date d'emission :* ${mission.issueDate}\n`;
  msg += `------------------------------------\n`;
  msg += `*DESTINATION & CLIENT*\n`;
  msg += `• Client : *${mission.clientName}*\n`;
  msg += `• Lieu : *${mission.destination}*\n`;
  msg += `• Periode : du *${mission.startDate}* au *${mission.endDate}*\n`;
  msg += `------------------------------------\n`;
  msg += `*EQUIPE ASSIGNEE*\n`;
  msg += `• Chef de mission : *${mission.leadTechnicianName}*\n`;
  if (mission.assignedWorkerNames && mission.assignedWorkerNames.length > 0) {
    msg += `• Techniciens : ${mission.assignedWorkerNames.join(', ')}\n`;
  }
  msg += `• Transport : ${mission.transportMode}${mission.vehiclePlate ? ` (${mission.vehiclePlate})` : ''}\n`;
  if (mission.allocatedExpenses && mission.allocatedExpenses > 0) {
    msg += `• Frais alloues : *${formatAriary(mission.allocatedExpenses)}*\n`;
  }
  msg += `------------------------------------\n`;
  msg += `*OBJET DE L'INTERVENTION*\n`;
  msg += `${mission.objectOfMission}\n`;
  
  if (mission.equipmentList) {
    msg += `------------------------------------\n`;
    msg += `*MATERIEL & OUTILLAGE REQUIS*\n`;
    msg += `${mission.equipmentList}\n`;
  }

  if (mission.specialInstructions) {
    msg += `------------------------------------\n`;
    msg += `*CONSIGNES PARTICULIERES*\n`;
    msg += `${mission.specialInstructions}\n`;
  }

  msg += `------------------------------------\n`;
  msg += `*Signataire :* ${mission.signedBy}\n`;
  msg += `*Statut :* Actif / En mission`;

  return msg;
}

/**
 * Generates formatted WhatsApp text for Invoice / Quotation to Client
 */
export function buildInvoiceWhatsAppMessage(
  invoice: Invoice,
  settings: CompanySettings
): string {
  let msg = `*FACTURE OFFICIELLE - ${settings.companyName.toUpperCase()}*\n`;
  msg += `*Reference :* ${invoice.id}\n`;
  msg += `*Date d'emission :* ${invoice.issueDate}\n`;
  msg += `*Date d'echeance :* ${invoice.dueDate}\n`;
  msg += `------------------------------------\n`;
  msg += `*Client :* ${invoice.clientName}\n`;
  msg += `------------------------------------\n`;
  msg += `*DETAIL DES PRESTATIONS*\n`;
  invoice.items.slice(0, 5).forEach((item, index) => {
    msg += `${index + 1}. ${item.description} (x${item.quantity}) : ${formatAriary(item.totalHT)}\n`;
  });
  if (invoice.items.length > 5) {
    msg += `... et ${invoice.items.length - 5} autre(s) article(s)\n`;
  }
  msg += `------------------------------------\n`;
  msg += `*TOTAL HT :* ${formatAriary(invoice.totalHT)}\n`;
  if (invoice.totalVAT > 0) {
    msg += `*TVA (20%) :* ${formatAriary(invoice.totalVAT)}\n`;
  }
  msg += `*NET A PAYER TTC : ${formatAriary(invoice.totalTTC)}*\n`;
  msg += `*Statut :* ${invoice.status.toUpperCase()}\n`;
  msg += `------------------------------------\n`;
  msg += `*MODES DE REGLEMENT ACCEPTES*\n`;
  if (settings.phoneMvola) msg += `• MVola : ${settings.phoneMvola} (${settings.managerName})\n`;
  if (settings.phoneOrange) msg += `• Orange Money : ${settings.phoneOrange}\n`;
  if (settings.phoneAirtel) msg += `• Airtel Money : ${settings.phoneAirtel}\n`;
  if (settings.bankRib) msg += `• RIB Bancaire : ${settings.bankName} - ${settings.bankRib}\n`;
  msg += `------------------------------------\n`;
  msg += `Contact : ${settings.phone} | ${settings.email}\n`;
  msg += `${settings.address}, Antsirabe`;

  return msg;
}

/**
 * Generates formatted WhatsApp text for Quote to Client
 */
export function buildQuoteWhatsAppMessage(
  quote: Quote,
  settings: CompanySettings
): string {
  let msg = `*DEVIS PRO-FORMA - ${settings.companyName.toUpperCase()}*\n`;
  msg += `*Reference :* ${quote.id}\n`;
  msg += `*Date d'emission :* ${quote.issueDate}\n`;
  msg += `*Validite jusqu'au :* ${quote.validUntil}\n`;
  msg += `------------------------------------\n`;
  msg += `*Client :* ${quote.clientName}\n`;
  msg += `------------------------------------\n`;
  msg += `*DETAIL DES PRESTATIONS PROPOSEES*\n`;
  quote.items.slice(0, 5).forEach((item, index) => {
    msg += `${index + 1}. ${item.description} (x${item.quantity}) : ${formatAriary(item.totalHT)}\n`;
  });
  if (quote.items.length > 5) {
    msg += `... et ${quote.items.length - 5} autre(s) prestation(s)\n`;
  }
  msg += `------------------------------------\n`;
  msg += `*TOTAL HT :* ${formatAriary(quote.totalHT)}\n`;
  if (quote.totalVAT > 0) {
    msg += `*TVA :* ${formatAriary(quote.totalVAT)}\n`;
  }
  msg += `*MONTANT TOTAL TTC : ${formatAriary(quote.totalTTC)}*\n`;
  msg += `------------------------------------\n`;
  msg += `Pour validation, veuillez repondre par retour de message ou nous contacter :\n`;
  msg += `Telephone : ${settings.phone} | ${settings.email}\n`;
  msg += `${settings.companyName} - Antsirabe`;

  return msg;
}

/**
 * Generates formatted WhatsApp text for Site Incident Alert (Emergency / Notification)
 */
export function buildIncidentAlertWhatsAppMessage(
  incident: SiteIncidentReport,
  companyName: string = 'KRUKOV TEK'
): string {
  let msg = `*ALERTE INCIDENT TECHNIQUE CHANTIER - ${companyName.toUpperCase()}*\n`;
  msg += `*Ref :* ${incident.id}\n`;
  msg += `*Date & Heure :* ${incident.date} a ${incident.time}\n`;
  msg += `*Gravite :* [ ${incident.severity.toUpperCase()} ]\n`;
  msg += `------------------------------------\n`;
  msg += `*Site / Emplacement :* ${incident.siteName}\n`;
  msg += `*Signale par :* ${incident.reportedByName} (${incident.reportedByRole})\n`;
  msg += `------------------------------------\n`;
  msg += `*NATURE DE L'INCIDENT*\n`;
  msg += `*Titre :* ${incident.title}\n`;
  msg += `*Description :*\n${incident.description}\n`;
  
  if (incident.gpsCoordinates) {
    msg += `------------------------------------\n`;
    msg += `*Position GPS :* https://maps.google.com/?q=${incident.gpsCoordinates.latitude},${incident.gpsCoordinates.longitude}\n`;
  }

  msg += `------------------------------------\n`;
  msg += `Statut d'intervention : ${incident.status === 'resolu' ? 'RESOLU' : 'EN COURS DE TRAITEMENT'}\n`;
  msg += `Centre d'Alerte et Securite - Krukov Tek`;

  return msg;
}

/**
 * Generates formatted WhatsApp text for Time Punch Confirmation
 */
export function buildTimePunchNotificationWhatsAppMessage(
  punch: TimePunch,
  companyName: string = 'KRUKOV TEK'
): string {
  const typeLabel = punch.type === 'arrivee' ? 'PRISE DE SERVICE (ARRIVEE)' : punch.type === 'depart' ? 'FIN DE SERVICE (DEPART)' : 'POINTAGE MISSION CHANTIER';
  
  let msg = `*CONFIRMATION DE POINTAGE - ${companyName.toUpperCase()}*\n`;
  msg += `*Collaborateur :* ${punch.workerName}\n`;
  msg += `*Type :* ${typeLabel}\n`;
  msg += `*Date :* ${punch.date}\n`;
  msg += `*Heure exacte :* ${punch.time}\n`;
  msg += `*Site :* ${punch.siteLocation}\n`;
  if (punch.taskNote) {
    msg += `*Tache :* ${punch.taskNote}\n`;
  }
  msg += `------------------------------------\n`;
  msg += `*Sceau Cryptographique :* ${punch.immutableHash}\n`;
  msg += `Enregistre dans le registre officiel Krukov Tek.`;

  return msg;
}

/**
 * Generates formatted WhatsApp text for Daily Field Report
 */
export function buildDailyReportWhatsAppMessage(
  report: DailyFieldReport,
  companyName: string = 'KRUKOV TEK'
): string {
  let msg = `*RAPPORT JOURNALIER DE CHANTIER - ${companyName.toUpperCase()}*\n`;
  msg += `*Ref :* ${report.id} | *Date :* ${report.date}\n`;
  msg += `*Site / Projet :* ${report.siteName}\n`;
  msg += `*Chef d'equipe / Redacteur :* ${report.authorName}\n`;
  msg += `------------------------------------\n`;
  msg += `*EFFECTIF ET METEO*\n`;
  msg += `• Effectif sur site : ${report.workersPresentCount} technicien(s)\n`;
  if (report.weather) msg += `• Meteo : ${report.weather}\n`;
  if (report.progressPercentage !== undefined) msg += `• Progression globale : ${report.progressPercentage}%\n`;
  msg += `------------------------------------\n`;
  msg += `*TRAVAUX REALISES*\n`;
  msg += `${report.workAccomplished}\n`;

  if (report.materialsUsed) {
    msg += `------------------------------------\n`;
    msg += `*MATERIEL UTILISE*\n`;
    msg += `${report.materialsUsed}\n`;
  }

  if (report.issuesOrDelays) {
    msg += `------------------------------------\n`;
    msg += `*BLOCAGES / RETARDS*\n`;
    msg += `${report.issuesOrDelays}\n`;
  }

  if (report.nextSteps) {
    msg += `------------------------------------\n`;
    msg += `*ETAPES PREVUES POUR DEMAIN*\n`;
    msg += `${report.nextSteps}\n`;
  }

  msg += `------------------------------------\n`;
  msg += `Validation Service Technique - Krukov Tek Antsirabe`;

  return msg;
}
