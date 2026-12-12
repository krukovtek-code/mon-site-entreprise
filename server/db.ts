import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import type {
  CompanySettings,
  Client,
  Invoice,
  Quote,
  Transaction,
  UserAccount,
  AccessLog,
  MissionOrder,
  DailyFieldReport,
  SiteIncidentReport,
  TimePunch,
  WorkerSalaryPayment,
  MonthlyWageConfig,
  ChatChannel,
  ChatMessage,
  DocumentRecord,
  WhatsAppConfig,
  WhatsAppMessageLog,
} from '../src/types';

const dbPath = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(process.cwd(), 'data', 'krukov.db');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS company_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      siret TEXT NOT NULL DEFAULT '',
      vat_number TEXT NOT NULL DEFAULT '',
      nif TEXT DEFAULT '401 86 122 96',
      stat TEXT DEFAULT '63122 12 2024 0 01200',
      address TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      company_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      phone_secondary TEXT,
      phone_mvola TEXT,
      phone_orange TEXT,
      phone_airtel TEXT,
      bank_name TEXT,
      bank_rib TEXT,
      manager_name TEXT,
      legal_status TEXT NOT NULL DEFAULT 'micro-entreprise',
      activity_type TEXT NOT NULL DEFAULT 'service',
      vat_regime TEXT NOT NULL DEFAULT 'non-assujetti',
      tax_system TEXT NOT NULL DEFAULT 'standard',
      auto_archive_enabled INTEGER NOT NULL DEFAULT 1,
      archive_retention_years INTEGER NOT NULL DEFAULT 2,
      last_auto_archive_date TEXT,
      capital REAL NOT NULL DEFAULT 10000000
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      matricule TEXT UNIQUE NOT NULL,
      cin TEXT,
      qualification TEXT,
      photo_url TEXT,
      blood_group TEXT,
      health_notes TEXT,
      emergency_contact_name TEXT,
      emergency_contact_phone TEXT,
      hourly_rate REAL,
      daily_rate REAL,
      rate_type TEXT,
      monthly_base_salary REAL,
      signature_data_url TEXT,
      signed_date TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      created_date TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      company_name TEXT,
      email TEXT NOT NULL DEFAULT '',
      phone TEXT,
      address TEXT NOT NULL DEFAULT '',
      siret TEXT,
      vat_number TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL,
      client_name TEXT NOT NULL,
      issue_date TEXT NOT NULL,
      issue_time TEXT,
      issue_date_time TEXT,
      due_date TEXT NOT NULL,
      items_json TEXT NOT NULL,
      total_ht REAL NOT NULL,
      total_ttc REAL NOT NULL,
      total_vat REAL NOT NULL,
      status TEXT NOT NULL,
      archived INTEGER NOT NULL DEFAULT 0,
      notes TEXT,
      history_json TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_invoices_client ON invoices(client_id);

    CREATE TABLE IF NOT EXISTS quotes (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL,
      client_name TEXT NOT NULL,
      issue_date TEXT NOT NULL,
      issue_time TEXT,
      issue_date_time TEXT,
      valid_until TEXT NOT NULL,
      items_json TEXT NOT NULL,
      total_ht REAL NOT NULL,
      total_ttc REAL NOT NULL,
      total_vat REAL NOT NULL,
      status TEXT NOT NULL,
      archived INTEGER NOT NULL DEFAULT 0,
      notes TEXT,
      history_json TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_quotes_client ON quotes(client_id);

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      type TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount_ht REAL NOT NULL,
      amount_ttc REAL NOT NULL,
      vat_amount REAL NOT NULL,
      invoice_id TEXT,
      need_id TEXT,
      payment_method TEXT NOT NULL,
      receipt_ref TEXT
    );

    CREATE TABLE IF NOT EXISTS mission_orders (
      id TEXT PRIMARY KEY,
      reference TEXT UNIQUE NOT NULL,
      issue_date TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      destination TEXT NOT NULL,
      client_name TEXT NOT NULL,
      client_contact TEXT,
      client_address TEXT,
      object_of_mission TEXT NOT NULL,
      lead_technician_id TEXT NOT NULL,
      lead_technician_name TEXT NOT NULL,
      assigned_worker_ids_json TEXT NOT NULL,
      assigned_worker_names_json TEXT NOT NULL,
      transport_mode TEXT NOT NULL,
      vehicle_plate TEXT,
      allocated_expenses REAL,
      equipment_list TEXT,
      special_instructions TEXT,
      signed_by TEXT NOT NULL,
      status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_reports (
      id TEXT PRIMARY KEY,
      worker_id TEXT,
      worker_name TEXT,
      worker_role TEXT,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      site_name TEXT NOT NULL,
      client_name TEXT,
      work_done_text TEXT,
      progress_percent REAL,
      photos_json TEXT,
      materials_used TEXT,
      gps_json TEXT,
      created_at TEXT,
      author_name TEXT,
      workers_present_count INTEGER,
      weather TEXT,
      progress_percentage REAL,
      work_accomplished TEXT,
      issues_or_delays TEXT,
      next_steps TEXT
    );

    CREATE TABLE IF NOT EXISTS site_incidents (
      id TEXT PRIMARY KEY,
      worker_id TEXT,
      worker_name TEXT,
      worker_role TEXT,
      reported_by_id TEXT,
      reported_by_name TEXT,
      reported_by_role TEXT,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      site_name TEXT NOT NULL,
      severity TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      photo_url TEXT,
      gps_json TEXT,
      status TEXT NOT NULL,
      resolved_by TEXT,
      resolved_at TEXT,
      resolution_notes TEXT
    );

    CREATE TABLE IF NOT EXISTS time_punches (
      id TEXT PRIMARY KEY,
      worker_id TEXT NOT NULL,
      worker_name TEXT NOT NULL,
      type TEXT NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      iso_timestamp TEXT NOT NULL,
      site_location TEXT NOT NULL,
      task_note TEXT,
      gps_latitude REAL,
      gps_longitude REAL,
      gps_accuracy REAL,
      gps_address TEXT,
      scan_method TEXT,
      immutable_hash TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_punches_worker ON time_punches(worker_id);

    CREATE TABLE IF NOT EXISTS salary_payments (
      id TEXT PRIMARY KEY,
      worker_id TEXT NOT NULL,
      worker_name TEXT NOT NULL,
      matricule TEXT NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      period_label TEXT NOT NULL,
      worked_hours REAL,
      payment_method TEXT NOT NULL,
      recorded_by TEXT NOT NULL,
      reference TEXT,
      note TEXT
    );

    CREATE TABLE IF NOT EXISTS wage_configs (
      month_key TEXT PRIMARY KEY,
      month_label TEXT NOT NULL,
      working_days_target INTEGER NOT NULL,
      standard_hours_per_day REAL NOT NULL,
      overtime_rate_multiplier REAL NOT NULL,
      prime_chantier_default REAL NOT NULL,
      updated_at TEXT NOT NULL,
      updated_by TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS access_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      username TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      action TEXT NOT NULL,
      status TEXT NOT NULL,
      ip_or_device TEXT,
      details TEXT
    );

    CREATE TABLE IF NOT EXISTS chat_channels (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      is_direct_message INTEGER NOT NULL DEFAULT 0,
      team_type TEXT,
      is_private INTEGER NOT NULL DEFAULT 0,
      allowed_roles_json TEXT,
      encrypted INTEGER NOT NULL DEFAULT 1,
      security_level TEXT,
      participant_ids_json TEXT,
      created_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      sender_id TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      sender_role TEXT NOT NULL,
      sender_avatar TEXT,
      timestamp TEXT NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      type TEXT NOT NULL,
      text TEXT,
      file_url TEXT,
      file_name TEXT,
      file_size INTEGER,
      file_type TEXT,
      audio_duration REAL,
      audio_waveform_json TEXT,
      call_info_json TEXT,
      location_json TEXT,
      status TEXT NOT NULL DEFAULT 'sent'
    );
    CREATE INDEX IF NOT EXISTS idx_chat_messages_channel ON chat_messages(channel_id, timestamp);

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      storage_name TEXT NOT NULL,
      uploaded_by TEXT NOT NULL,
      uploaded_by_id TEXT NOT NULL,
      related_entity_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS whatsapp_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      enabled INTEGER NOT NULL DEFAULT 1,
      business_phone_number TEXT NOT NULL,
      gateway_provider TEXT NOT NULL DEFAULT 'web_bridge',
      connected INTEGER NOT NULL DEFAULT 1,
      connected_at TEXT,
      auto_send_pointage INTEGER NOT NULL DEFAULT 1,
      auto_send_incidents INTEGER NOT NULL DEFAULT 1,
      auto_send_missions INTEGER NOT NULL DEFAULT 1,
      auto_send_salary_payslip INTEGER NOT NULL DEFAULT 1,
      auto_send_invoice_reminders INTEGER NOT NULL DEFAULT 1,
      admin_alert_number TEXT
    );

    CREATE TABLE IF NOT EXISTS whatsapp_logs (
      id TEXT PRIMARY KEY,
      timestamp TEXT NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      recipient_phone TEXT NOT NULL,
      category TEXT NOT NULL,
      message_preview TEXT NOT NULL,
      status TEXT NOT NULL,
      direct_link_url TEXT NOT NULL
    );
  `);

  // Seed singleton company_settings if missing, or migrate old placeholder NIF/STAT defaults
  const settingsRow = db.prepare('SELECT id, nif, stat FROM company_settings WHERE id = 1').get() as
    | { id: number; nif?: string | null; stat?: string | null }
    | undefined;
  if (!settingsRow) {
    db.prepare(`
      INSERT INTO company_settings (
        id, siret, vat_number, nif, stat, address, owner_name, company_name, email, phone,
        legal_status, activity_type, vat_regime, tax_system, auto_archive_enabled, archive_retention_years, capital
      ) VALUES (1, '', '', '401 86 122 96', '63122 12 2024 0 01200', 'Lot 0704b41BIS ANTSEVA ANTSIRABE',
        'TSINJO Anderson', 'KRUKOV TEK ANTSIRABE', 'krukovtek@gmail.com', '033 51 848 75',
        'micro-entreprise', 'service', 'non-assujetti', 'standard', 1, 2, 10000000)
    `).run();
  } else {
    const oldNifs = new Set(['', '3001234567', '4000123456']);
    const oldStats = new Set(['', '12345 11 2020 0 12345', '71120 11 2026 0 10045']);
    if (oldNifs.has((settingsRow.nif || '').trim())) {
      db.prepare("UPDATE company_settings SET nif = '401 86 122 96' WHERE id = 1").run();
    }
    if (oldStats.has((settingsRow.stat || '').trim())) {
      db.prepare("UPDATE company_settings SET stat = '63122 12 2024 0 01200' WHERE id = 1").run();
    }
  }

  // Seed default chat channels if none exist
  const channelCount = (db.prepare('SELECT COUNT(*) as c FROM chat_channels').get() as { c: number }).c;
  if (channelCount === 0) {
    const now = new Date().toISOString();
    const insertCh = db.prepare(`
      INSERT INTO chat_channels (
        id, name, description, is_direct_message, team_type, is_private,
        allowed_roles_json, encrypted, security_level, participant_ids_json, created_at
      ) VALUES (?, ?, ?, 0, ?, ?, ?, 1, ?, NULL, ?)
    `);
    const defaults: Array<[string, string, string, string, number, string | null, string]> = [
      ['general', 'Général Krukov Tek', 'Canal principal pour annonces, sécurité et communications de l\'entreprise', 'all', 0, null, 'standard'],
      ['terrain', 'Équipe Terrain & Solaire', 'Chantiers photovoltaïques, tirage de câbles, raccordements BT/DC et pose terrain', 'terrain', 0, null, 'standard'],
      ['atelier', 'Atelier & R&D Électronique', 'Maintenance des onduleurs hybrides, tests bancs batteries et diagnostic', 'atelier', 0, null, 'standard'],
      ['support_reseau', 'Réseaux, CPE & Caméras IP', 'Paramétrage MikroTik, liaisons sans-fil CPE Tenda/TP-Link et vidéosurveillance CCTV', 'terrain', 0, null, 'standard'],
      ['secretariat_direction', 'Direction & Administration', 'Canal privé confidentiel réservé à la gestion, devis et RH', 'secretariat', 1, JSON.stringify(['admin', 'secretariat', 'chef_equipe']), 'restricted'],
      ['commandes_besoins', 'Logistique, Stock & Achats', 'Besoins urgents de matériel, connecteurs MC4, disjoncteurs et réassortiment', 'logistique', 0, null, 'standard'],
    ];
    for (const d of defaults) {
      insertCh.run(d[0], d[1], d[2], d[3], d[4], d[5], d[6], now);
    }
  }

  // Seed default WhatsApp config if missing
  const waRow = db.prepare('SELECT id FROM whatsapp_config WHERE id = 1').get();
  if (!waRow) {
    db.prepare(`
      INSERT INTO whatsapp_config (
        id, enabled, business_phone_number, gateway_provider, connected, connected_at,
        auto_send_pointage, auto_send_incidents, auto_send_missions,
        auto_send_salary_payslip, auto_send_invoice_reminders, admin_alert_number
      ) VALUES (1, 1, '+261 33 51 848 75', 'web_bridge', 1, ?, 1, 1, 1, 1, 1, '+261 33 51 848 75')
    `).run(new Date().toISOString());
  }
}

export function rowToUser(row: any): UserAccount {
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    role: row.role,
    phone: row.phone || undefined,
    email: row.email || undefined,
    matricule: row.matricule,
    cin: row.cin || undefined,
    qualification: row.qualification || undefined,
    photoUrl: row.photo_url || undefined,
    bloodGroup: row.blood_group || undefined,
    healthNotes: row.health_notes || undefined,
    emergencyContactName: row.emergency_contact_name || undefined,
    emergencyContactPhone: row.emergency_contact_phone || undefined,
    hourlyRate: row.hourly_rate ?? undefined,
    dailyRate: row.daily_rate ?? undefined,
    rateType: row.rate_type || undefined,
    monthlyBaseSalary: row.monthly_base_salary ?? undefined,
    signatureDataUrl: row.signature_data_url || undefined,
    signedDate: row.signed_date || undefined,
    active: Boolean(row.active),
    createdDate: row.created_date,
  };
}

export function getCompanySettings(): CompanySettings & { capital: number } {
  const r = db.prepare('SELECT * FROM company_settings WHERE id = 1').get() as any;
  return {
    siret: r.siret || '',
    vatNumber: r.vat_number || '',
    nif: r.nif || '401 86 122 96',
    stat: r.stat || '63122 12 2024 0 01200',
    address: r.address,
    ownerName: r.owner_name,
    companyName: r.company_name,
    email: r.email,
    phone: r.phone,
    phoneSecondary: r.phone_secondary || undefined,
    phoneMvola: r.phone_mvola || undefined,
    phoneOrange: r.phone_orange || undefined,
    phoneAirtel: r.phone_airtel || undefined,
    bankName: r.bank_name || undefined,
    bankRib: r.bank_rib || undefined,
    managerName: r.manager_name || undefined,
    legalStatus: r.legal_status,
    activityType: r.activity_type,
    vatRegime: r.vat_regime,
    taxSystem: r.tax_system,
    autoArchiveEnabled: Boolean(r.auto_archive_enabled),
    archiveRetentionYears: r.archive_retention_years ?? 2,
    lastAutoArchiveDate: r.last_auto_archive_date || undefined,
    capital: r.capital ?? 10000000,
  };
}

export function rowToClient(r: any): Client {
  return {
    id: r.id,
    name: r.name,
    companyName: r.company_name || undefined,
    email: r.email || '',
    phone: r.phone || undefined,
    address: r.address || '',
    siret: r.siret || undefined,
    vatNumber: r.vat_number || undefined,
  };
}

export function rowToInvoice(r: any): Invoice {
  return {
    id: r.id,
    clientId: r.client_id,
    clientName: r.client_name,
    issueDate: r.issue_date,
    issueTime: r.issue_time || undefined,
    issueDateTime: r.issue_date_time || undefined,
    dueDate: r.due_date,
    items: JSON.parse(r.items_json || '[]'),
    totalHT: r.total_ht,
    totalTTC: r.total_ttc,
    totalVAT: r.total_vat,
    status: r.status,
    archived: Boolean(r.archived),
    notes: r.notes || undefined,
    history: r.history_json ? JSON.parse(r.history_json) : undefined,
  };
}

export function rowToQuote(r: any): Quote {
  return {
    id: r.id,
    clientId: r.client_id,
    clientName: r.client_name,
    issueDate: r.issue_date,
    issueTime: r.issue_time || undefined,
    issueDateTime: r.issue_date_time || undefined,
    validUntil: r.valid_until,
    items: JSON.parse(r.items_json || '[]'),
    totalHT: r.total_ht,
    totalTTC: r.total_ttc,
    totalVAT: r.total_vat,
    status: r.status,
    archived: Boolean(r.archived),
    notes: r.notes || undefined,
    history: r.history_json ? JSON.parse(r.history_json) : undefined,
  };
}

export function rowToTransaction(r: any): Transaction {
  return {
    id: r.id,
    date: r.date,
    type: r.type,
    category: r.category,
    description: r.description,
    amountHT: r.amount_ht,
    amountTTC: r.amount_ttc,
    vatAmount: r.vat_amount,
    invoiceId: r.invoice_id || undefined,
    needId: r.need_id || undefined,
    paymentMethod: r.payment_method,
    receiptRef: r.receipt_ref || undefined,
  };
}

export function rowToMission(r: any): MissionOrder {
  return {
    id: r.id,
    reference: r.reference,
    issueDate: r.issue_date,
    startDate: r.start_date,
    endDate: r.end_date,
    destination: r.destination,
    clientName: r.client_name,
    clientContact: r.client_contact || undefined,
    clientAddress: r.client_address || undefined,
    objectOfMission: r.object_of_mission,
    leadTechnicianId: r.lead_technician_id,
    leadTechnicianName: r.lead_technician_name,
    assignedWorkerIds: JSON.parse(r.assigned_worker_ids_json || '[]'),
    assignedWorkerNames: JSON.parse(r.assigned_worker_names_json || '[]'),
    transportMode: r.transport_mode,
    vehiclePlate: r.vehicle_plate || undefined,
    allocatedExpenses: r.allocated_expenses ?? undefined,
    equipmentList: r.equipment_list || undefined,
    specialInstructions: r.special_instructions || undefined,
    signedBy: r.signed_by,
    status: r.status,
  };
}

export function rowToDailyReport(r: any): DailyFieldReport {
  return {
    id: r.id,
    workerId: r.worker_id || undefined,
    workerName: r.worker_name || undefined,
    workerRole: r.worker_role || undefined,
    date: r.date,
    time: r.time,
    siteName: r.site_name,
    clientName: r.client_name || undefined,
    workDoneText: r.work_done_text || undefined,
    progressPercent: r.progress_percent ?? undefined,
    photos: r.photos_json ? JSON.parse(r.photos_json) : [],
    materialsUsed: r.materials_used || undefined,
    gpsCoordinates: r.gps_json ? JSON.parse(r.gps_json) : undefined,
    createdAt: r.created_at || undefined,
    authorName: r.author_name || undefined,
    workersPresentCount: r.workers_present_count ?? undefined,
    weather: r.weather || undefined,
    progressPercentage: r.progress_percentage ?? undefined,
    workAccomplished: r.work_accomplished || undefined,
    issuesOrDelays: r.issues_or_delays || undefined,
    nextSteps: r.next_steps || undefined,
  };
}

export function rowToIncident(r: any): SiteIncidentReport {
  return {
    id: r.id,
    workerId: r.worker_id || undefined,
    workerName: r.worker_name || undefined,
    workerRole: r.worker_role || undefined,
    reportedById: r.reported_by_id || undefined,
    reportedByName: r.reported_by_name || undefined,
    reportedByRole: r.reported_by_role || undefined,
    date: r.date,
    time: r.time,
    siteName: r.site_name,
    severity: r.severity,
    title: r.title,
    description: r.description,
    photoUrl: r.photo_url || undefined,
    gpsCoordinates: r.gps_json ? JSON.parse(r.gps_json) : undefined,
    status: r.status,
    resolvedBy: r.resolved_by || undefined,
    resolvedAt: r.resolved_at || undefined,
    resolutionNotes: r.resolution_notes || undefined,
  };
}

export function rowToTimePunch(r: any): TimePunch {
  return {
    id: r.id,
    workerId: r.worker_id,
    workerName: r.worker_name,
    type: r.type,
    date: r.date,
    time: r.time,
    isoTimestamp: r.iso_timestamp,
    siteLocation: r.site_location,
    taskNote: r.task_note || undefined,
    gpsLatitude: r.gps_latitude ?? undefined,
    gpsLongitude: r.gps_longitude ?? undefined,
    gpsAccuracy: r.gps_accuracy ?? undefined,
    gpsAddress: r.gps_address || undefined,
    scanMethod: r.scan_method || undefined,
    immutableHash: r.immutable_hash,
  };
}

export function rowToSalaryPayment(r: any): WorkerSalaryPayment {
  return {
    id: r.id,
    workerId: r.worker_id,
    workerName: r.worker_name,
    matricule: r.matricule,
    date: r.date,
    time: r.time,
    type: r.type,
    amount: r.amount,
    periodLabel: r.period_label,
    workedHours: r.worked_hours ?? undefined,
    paymentMethod: r.payment_method,
    recordedBy: r.recorded_by,
    reference: r.reference || undefined,
    note: r.note || undefined,
  };
}

export function rowToWageConfig(r: any): MonthlyWageConfig {
  return {
    monthKey: r.month_key,
    monthLabel: r.month_label,
    workingDaysTarget: r.working_days_target,
    standardHoursPerDay: r.standard_hours_per_day,
    overtimeRateMultiplier: r.overtime_rate_multiplier,
    primeChantierDefault: r.prime_chantier_default,
    updatedAt: r.updated_at,
    updatedBy: r.updated_by,
  };
}

export function rowToAccessLog(r: any): AccessLog {
  return {
    id: r.id,
    userId: r.user_id || undefined,
    username: r.username,
    name: r.name,
    role: r.role,
    timestamp: r.timestamp,
    date: r.date,
    time: r.time,
    action: r.action,
    status: r.status,
    ipOrDevice: r.ip_or_device || undefined,
    details: r.details || undefined,
  };
}

export function rowToChannel(r: any): ChatChannel {
  return {
    id: r.id,
    name: r.name,
    description: r.description || undefined,
    isDirectMessage: Boolean(r.is_direct_message),
    teamType: r.team_type || undefined,
    isPrivate: Boolean(r.is_private),
    allowedRoles: r.allowed_roles_json ? JSON.parse(r.allowed_roles_json) : undefined,
    encrypted: Boolean(r.encrypted),
    securityLevel: r.security_level || undefined,
    participantIds: r.participant_ids_json ? JSON.parse(r.participant_ids_json) : undefined,
  };
}

export function rowToChatMessage(r: any): ChatMessage {
  return {
    id: r.id,
    channelId: r.channel_id,
    senderId: r.sender_id,
    senderName: r.sender_name,
    senderRole: r.sender_role,
    senderAvatar: r.sender_avatar || undefined,
    timestamp: r.timestamp,
    date: r.date,
    time: r.time,
    type: r.type,
    text: r.text || undefined,
    fileUrl: r.file_url || undefined,
    fileName: r.file_name || undefined,
    fileSize: r.file_size ?? undefined,
    fileType: r.file_type || undefined,
    audioDuration: r.audio_duration ?? undefined,
    audioWaveform: r.audio_waveform_json ? JSON.parse(r.audio_waveform_json) : undefined,
    callInfo: r.call_info_json ? JSON.parse(r.call_info_json) : undefined,
    location: r.location_json ? JSON.parse(r.location_json) : undefined,
    status: r.status,
  };
}

export function rowToDocument(r: any): DocumentRecord {
  return {
    id: r.id,
    title: r.title,
    category: r.category,
    fileName: r.file_name,
    mimeType: r.mime_type,
    fileSize: r.file_size,
    uploadedBy: r.uploaded_by,
    uploadedById: r.uploaded_by_id,
    relatedEntityId: r.related_entity_id || undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function rowToWhatsAppConfig(r: any): WhatsAppConfig {
  return {
    enabled: Boolean(r.enabled),
    businessPhoneNumber: r.business_phone_number,
    gatewayProvider: r.gateway_provider,
    connected: Boolean(r.connected),
    connectedAt: r.connected_at || undefined,
    autoSendPointage: Boolean(r.auto_send_pointage),
    autoSendIncidents: Boolean(r.auto_send_incidents),
    autoSendMissions: Boolean(r.auto_send_missions),
    autoSendSalaryPayslip: Boolean(r.auto_send_salary_payslip),
    autoSendInvoiceReminders: Boolean(r.auto_send_invoice_reminders),
    adminAlertNumber: r.admin_alert_number || undefined,
  };
}

export function rowToWhatsAppLog(r: any): WhatsAppMessageLog {
  return {
    id: r.id,
    timestamp: r.timestamp,
    date: r.date,
    time: r.time,
    recipientName: r.recipient_name,
    recipientPhone: r.recipient_phone,
    category: r.category,
    messagePreview: r.message_preview,
    status: r.status,
    directLinkUrl: r.direct_link_url,
  };
}
