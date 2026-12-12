-- KRUKOV TEK ANTSIRABE - Supabase / PostgreSQL Schema
-- Mirrors server/db.ts SQLite tables for cloud PostgreSQL migration & real-time replication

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
  auto_archive_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  archive_retention_years INTEGER NOT NULL DEFAULT 2,
  last_auto_archive_date TEXT,
  capital DOUBLE PRECISION NOT NULL DEFAULT 10000000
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
  hourly_rate DOUBLE PRECISION,
  daily_rate DOUBLE PRECISION,
  rate_type TEXT,
  monthly_base_salary DOUBLE PRECISION,
  signature_data_url TEXT,
  signed_date TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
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
  items_json JSONB NOT NULL,
  total_ht DOUBLE PRECISION NOT NULL,
  total_ttc DOUBLE PRECISION NOT NULL,
  total_vat DOUBLE PRECISION NOT NULL,
  status TEXT NOT NULL,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  history_json JSONB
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
  items_json JSONB NOT NULL,
  total_ht DOUBLE PRECISION NOT NULL,
  total_ttc DOUBLE PRECISION NOT NULL,
  total_vat DOUBLE PRECISION NOT NULL,
  status TEXT NOT NULL,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  history_json JSONB
);
CREATE INDEX IF NOT EXISTS idx_quotes_client ON quotes(client_id);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  type TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_ht DOUBLE PRECISION NOT NULL,
  amount_ttc DOUBLE PRECISION NOT NULL,
  vat_amount DOUBLE PRECISION NOT NULL,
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
  assigned_worker_ids_json JSONB NOT NULL,
  assigned_worker_names_json JSONB NOT NULL,
  transport_mode TEXT NOT NULL,
  vehicle_plate TEXT,
  allocated_expenses DOUBLE PRECISION,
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
  progress_percent DOUBLE PRECISION,
  photos_json JSONB,
  materials_used TEXT,
  gps_json JSONB,
  created_at TEXT,
  author_name TEXT,
  workers_present_count INTEGER,
  weather TEXT,
  progress_percentage DOUBLE PRECISION,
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
  gps_json JSONB,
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
  gps_latitude DOUBLE PRECISION,
  gps_longitude DOUBLE PRECISION,
  gps_accuracy DOUBLE PRECISION,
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
  amount DOUBLE PRECISION NOT NULL,
  period_label TEXT NOT NULL,
  worked_hours DOUBLE PRECISION,
  payment_method TEXT NOT NULL,
  recorded_by TEXT NOT NULL,
  reference TEXT,
  note TEXT
);

CREATE TABLE IF NOT EXISTS wage_configs (
  month_key TEXT PRIMARY KEY,
  month_label TEXT NOT NULL,
  working_days_target INTEGER NOT NULL,
  standard_hours_per_day DOUBLE PRECISION NOT NULL,
  overtime_rate_multiplier DOUBLE PRECISION NOT NULL,
  prime_chantier_default DOUBLE PRECISION NOT NULL,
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
  is_direct_message BOOLEAN NOT NULL DEFAULT FALSE,
  team_type TEXT,
  is_private BOOLEAN NOT NULL DEFAULT FALSE,
  allowed_roles_json JSONB,
  encrypted BOOLEAN NOT NULL DEFAULT TRUE,
  security_level TEXT,
  participant_ids_json JSONB,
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
  audio_duration DOUBLE PRECISION,
  audio_waveform_json JSONB,
  call_info_json JSONB,
  location_json JSONB,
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
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  business_phone_number TEXT NOT NULL,
  gateway_provider TEXT NOT NULL DEFAULT 'web_bridge',
  connected BOOLEAN NOT NULL DEFAULT TRUE,
  connected_at TEXT,
  auto_send_pointage BOOLEAN NOT NULL DEFAULT TRUE,
  auto_send_incidents BOOLEAN NOT NULL DEFAULT TRUE,
  auto_send_missions BOOLEAN NOT NULL DEFAULT TRUE,
  auto_send_salary_payslip BOOLEAN NOT NULL DEFAULT TRUE,
  auto_send_invoice_reminders BOOLEAN NOT NULL DEFAULT TRUE,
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

-- Enable Row Level Security on all tables for Supabase cloud deployments
ALTER TABLE company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE mission_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE time_punches ENABLE ROW LEVEL SECURITY;
ALTER TABLE salary_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE wage_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_logs ENABLE ROW LEVEL SECURITY;
