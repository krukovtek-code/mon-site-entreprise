export interface CompanySettings {
  siret: string;
  vatNumber: string;
  nif?: string; // Madagascar tax identifier
  stat?: string; // Madagascar statistical identifier
  address: string;
  ownerName: string;
  companyName: string;
  email: string;
  phone: string;
  phoneSecondary?: string; // e.g. 038 85 43 013
  phoneMvola?: string;
  phoneOrange?: string;
  phoneAirtel?: string;
  bankName?: string;
  bankRib?: string;
  managerName?: string;
  legalStatus: 'micro-entreprise' | 'ei-reel';
  activityType: 'service' | 'vente' | 'liberal';
  vatRegime: 'non-assujetti' | 'assujetti';
  taxSystem: 'standard' | 'liberatoire';
  // Automatic Archival Configuration (+2 ans)
  autoArchiveEnabled?: boolean; // Default true: automatically archives invoices and quotes > 2 years
  archiveRetentionYears?: number; // Default 2 years
  lastAutoArchiveDate?: string; // ISO string
}

export interface AutoArchiveResult {
  invoicesArchived: number;
  quotesArchived: number;
  archivedInvoices: number;
  archivedQuotes: number;
  totalInvoicesCount: number;
  totalQuotesCount: number;
  executionTimestamp: string;
  cutoffDate: string;
}

export interface Client {
  id: string;
  name: string;
  companyName?: string;
  email: string;
  phone?: string;
  address: string;
  siret?: string;
  vatNumber?: string;
}

export interface InvoiceItem {
  id: string;
  description: string;
  unitPriceHT: number;
  quantity: number;
  vatRate?: number; // e.g. 20, 10, 5.5, 0
  totalHT?: number;
}

export interface DocumentHistoryEvent {
  timestamp: string; // ISO or YYYY-MM-DD HH:mm:ss
  date: string;
  time: string;
  action: string;
  note: string;
  author: string;
}

export interface Invoice {
  id: string; // e.g. F2026-001
  clientId: string;
  clientName: string;
  issueDate: string;
  issueTime?: string; // e.g. "14:32:05"
  issueDateTime?: string; // Full ISO timestamp
  dueDate: string;
  items: InvoiceItem[];
  totalHT: number;
  totalTTC: number;
  totalVAT: number;
  status: 'draft' | 'pending' | 'paid' | 'overdue' | 'cancelled' | 'validated';
  archived?: boolean;
  notes?: string;
  history?: DocumentHistoryEvent[];
}

export interface Quote {
  id: string; // e.g. D2026-001
  clientId: string;
  clientName: string;
  issueDate: string;
  issueTime?: string; // e.g. "14:32:05"
  issueDateTime?: string; // Full ISO timestamp
  validUntil: string;
  items: InvoiceItem[];
  totalHT: number;
  totalTTC: number;
  totalVAT: number;
  status: 'draft' | 'sent' | 'accepted' | 'rejected' | 'invoiced';
  archived?: boolean;
  notes?: string;
  history?: DocumentHistoryEvent[];
}

export interface Transaction {
  id: string;
  date: string;
  type: 'recette' | 'depense';
  category: string;
  description: string;
  amountHT: number;
  amountTTC: number;
  vatAmount: number;
  invoiceId?: string;
  needId?: string; // ID du besoin d'entreprise associé
  paymentMethod: 'mvola' | 'orange_money' | 'airtel_money' | 'virement' | 'carte' | 'especes' | 'cheque' | 'autre';
  receiptRef?: string;
}

export type UserRole = 'admin' | 'secretariat' | 'chef_equipe' | 'equipe_terrain' | 'employe' | 'stagiaire';

export interface UserAccount {
  id: string;
  username: string;
  password?: string; // Only supplied on creation or password change; never returned by server
  name: string;
  role: UserRole;
  phone?: string;
  email?: string;
  matricule: string; // e.g. "KT-2026-001"
  cin?: string; // Madagascar National ID (CIN)
  qualification?: string; // e.g. "Ingénieur Réseau", "Électricien Bâtiment", "Stagiaire Électronique"
  photoUrl?: string; // Base64 or image URL
  bloodGroup?: string; // e.g. "O+", "A+", "B+", "AB+", "O-", etc.
  healthNotes?: string; // e.g. "Allergie pénicilline", "Port de lunettes", "Asthme"
  emergencyContactName?: string; // e.g. "Mme Marie (Épouse)"
  emergencyContactPhone?: string; // e.g. "034 12 345 67"
  // Compensation & Wage rates (ADMIN EDITABLE ONLY)
  hourlyRate?: number; // Tarif horaire en Ariary (ex: 5000 Ar/heure)
  dailyRate?: number; // Tarif journalier en Ariary (ex: 35000 Ar/jour)
  rateType?: 'horaire' | 'journalier' | 'mensuel';
  monthlyBaseSalary?: number; // Salaire mensuel de base
  signatureDataUrl?: string; // Digital Canvas Signature (PNG Base64)
  signedDate?: string; // Date of digital signature
  active: boolean;
  createdDate: string;
}

export interface DocumentRecord {
  id: string;
  title: string;
  category: 'facture' | 'devis' | 'mission' | 'rapport' | 'contrat' | 'technique' | 'autre';
  fileName: string;
  mimeType: string;
  fileSize: number;
  uploadedBy: string;
  uploadedById: string;
  relatedEntityId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkerSalaryPayment {
  id: string; // e.g. "PAY-2026-001"
  workerId: string;
  workerName: string;
  matricule: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM:SS
  type: 'acompte' | 'salaire_complet' | 'prime_rendement' | 'remboursement_frais' | 'retenue';
  amount: number; // Montant en Ariary
  periodLabel: string; // e.g. "Semaine 33 - Août 2026", "Mois d'Août 2026"
  workedHours?: number;
  paymentMethod: 'mvola' | 'orange_money' | 'airtel_money' | 'especes' | 'virement';
  recordedBy: string; // Admin qui a validé
  reference?: string;
  note?: string;
}

export interface CompanyNeed {
  id: string; // e.g. "BES-2026-001"
  title: string; // e.g. "Câble RJ45 Cat6 100m", "Carburant groupe électrogène chantier Madacom"
  category: 'materiel_chantier' | 'outillage' | 'carburant_deplacement' | 'fournitures_bureau' | 'maintenance_reparation' | 'consommable_atelier' | 'autre';
  estimatedAmount: number; // Montant estimé en Ariary
  actualAmount?: number; // Montant réel payé
  urgency: 'faible' | 'normale' | 'urgente' | 'immediate';
  requestedBy: string; // Nom du travailleur/employé
  requestedById: string;
  requestedRole: string;
  requestedDate: string; // YYYY-MM-DD
  requestedTime: string; // HH:MM:SS
  siteOrProject?: string; // Nom du chantier ou atelier
  justification: string; // Pourquoi cet achat/besoin est nécessaire
  status: 'en_attente' | 'approuve' | 'rejete' | 'achete_regle';
  approvedBy?: string;
  approvedDate?: string;
  purchasedDate?: string;
  paymentMethod?: 'mvola' | 'orange_money' | 'airtel_money' | 'especes' | 'caisse_atelier' | 'virement';
  receiptPhoto?: string;
  receiptNumber?: string;
  transactionId?: string; // ID dans le journal de caisse
  adminNotes?: string;
}

export interface AccessLog {
  id: string;
  userId?: string;
  username: string;
  name: string;
  role: string;
  timestamp: string; // ISO string
  date: string; // YYYY-MM-DD
  time: string; // HH:MM:SS
  action: 'login' | 'logout' | 'pointage' | 'creation_compte' | 'ordre_mission' | 'acces_refuse' | 'rapport_chantier' | 'incident_signale' | 'gestion_salaire' | 'comptes_utilisateurs';
  status: 'success' | 'failed';
  ipOrDevice?: string;
  details?: string;
}

export interface MissionOrder {
  id: string; // e.g. "ODM-2026-001"
  reference: string;
  issueDate: string;
  startDate: string;
  endDate: string;
  destination: string; // Site, Ville, Région (ex: "Site Industriel Antsirabe - Usine Star")
  clientName: string;
  clientContact?: string;
  clientAddress?: string;
  objectOfMission: string; // Purpose of intervention
  leadTechnicianId: string;
  leadTechnicianName: string;
  assignedWorkerIds: string[];
  assignedWorkerNames: string[];
  transportMode: string; // "Véhicule de service", "Moto de société", "Transport public / Taxi-Brousse"
  vehiclePlate?: string;
  allocatedExpenses?: number; // Frais de mission en Ariary
  equipmentList?: string; // Outillage et matériels autorisés
  specialInstructions?: string;
  signedBy: string; // "TSINJO Anderson - Directeur Général"
  status: 'en_cours' | 'cloture' | 'annule';
}

export interface Worker {
  id: string;
  name: string;
  role: string;
  pinCode: string; // Worker's own login code (e.g. 4-6 digits or password)
  phone?: string;
  active: boolean;
  joinedDate: string;
}

export interface TimePunch {
  id: string;
  workerId: string;
  workerName: string;
  type: 'arrivee' | 'depart' | 'chantier';
  date: string; // YYYY-MM-DD
  time: string; // HH:MM:SS
  isoTimestamp: string; // Exact ISO timestamp
  siteLocation: string; // e.g. "Atelier Antsirabe", "Chantier Solaire", "Câblage Entreprise"
  taskNote?: string;
  gpsLatitude?: number;
  gpsLongitude?: number;
  gpsAccuracy?: number;
  gpsAddress?: string;
  scanMethod?: 'qr_badge' | 'pin_manuel' | 'auto_session';
  immutableHash: string; // Cryptographic verification hash rendering record tamper-proof
}

export interface DailyFieldReport {
  id: string; // e.g. "RPT-2026-001"
  workerId?: string;
  workerName?: string;
  workerRole?: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM:SS
  siteName: string;
  clientName?: string;
  workDoneText?: string;
  progressPercent?: number; // 0-100%
  photos?: string[]; // Base64 data URLs
  materialsUsed?: string;
  gpsCoordinates?: {
    latitude: number;
    longitude: number;
    accuracy?: number;
  };
  createdAt?: string;
  authorName?: string;
  workersPresentCount?: number;
  weather?: string;
  progressPercentage?: number;
  workAccomplished?: string;
  issuesOrDelays?: string;
  nextSteps?: string;
}

export interface SiteIncidentReport {
  id: string; // e.g. "INC-2026-001"
  workerId?: string;
  workerName?: string;
  workerRole?: string;
  reportedById?: string;
  reportedByName?: string;
  reportedByRole?: UserRole | string;
  date: string;
  time: string;
  siteName: string;
  severity: 'critique' | 'urgent' | 'normal' | 'haute';
  title: string;
  description: string;
  photoUrl?: string;
  gpsCoordinates?: {
    latitude: number;
    longitude: number;
  };
  status: 'signale' | 'en_cours' | 'resolu';
  resolvedBy?: string;
  resolvedAt?: string;
  resolutionNotes?: string;
}

export interface ChatMessage {
  id: string;
  channelId: string; // 'general', 'terrain', 'atelier', 'secretariat', or 'dm_user1_user2'
  senderId: string;
  senderName: string;
  senderRole: string;
  senderAvatar?: string;
  timestamp: string; // ISO String
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  type: 'text' | 'voice' | 'file' | 'image' | 'call_log' | 'location';
  text?: string;
  fileUrl?: string; // Data URL or Blob URL
  fileName?: string;
  fileSize?: number; // bytes
  fileType?: string;
  audioDuration?: number; // seconds
  audioWaveform?: number[]; // Waveform bars
  callInfo?: {
    type: 'audio' | 'video';
    duration?: number; // in seconds
    status: 'abouti' | 'manque' | 'rejete';
  };
  location?: {
    latitude: number;
    longitude: number;
    name?: string;
  };
  status: 'sent' | 'delivered' | 'read';
}

export interface ChatChannel {
  id: string;
  name: string;
  description?: string;
  isDirectMessage: boolean;
  teamType?: 'all' | 'terrain' | 'atelier' | 'secretariat' | 'logistique' | 'custom';
  isPrivate?: boolean;
  allowedRoles?: string[];
  encrypted?: boolean;
  securityLevel?: 'standard' | 'confidential' | 'restricted';
  participantIds?: string[];
  unreadCount?: number;
  lastMessage?: string;
  lastMessageTime?: string;
}

export interface MonthlyWageConfig {
  monthKey: string; // e.g. "2026-08"
  monthLabel: string; // e.g. "Août 2026"
  workingDaysTarget: number; // e.g. 22 jours posés par l'Admin
  standardHoursPerDay: number; // e.g. 8 heures
  overtimeRateMultiplier: number; // e.g. 1.25 (125%)
  primeChantierDefault: number; // Prime forfaitaire par jour de chantier extérieur
  updatedAt: string;
  updatedBy: string;
}

export interface WhatsAppConfig {
  enabled: boolean;
  businessPhoneNumber: string; // e.g. "+261 34 89 201 45"
  gatewayProvider: 'cloud_api' | 'web_bridge' | 'custom_webhook';
  webhookUrl?: string;
  apiKey?: string;
  connected: boolean;
  connectedAt?: string;
  autoSendPointage: boolean;
  autoSendIncidents: boolean;
  autoSendMissions: boolean;
  autoSendSalaryPayslip: boolean;
  autoSendInvoiceReminders: boolean;
  adminAlertNumber?: string; // Number to receive emergency alerts & critical notifications
}

export interface WhatsAppMessageLog {
  id: string;
  timestamp: string;
  date: string;
  time: string;
  recipientName: string;
  recipientPhone: string;
  category: 'fiche_paie' | 'ordre_mission' | 'facture' | 'devis' | 'incident' | 'pointage' | 'discussion';
  messagePreview: string;
  status: 'envoye' | 'delivre' | 'en_attente';
  directLinkUrl: string;
}

