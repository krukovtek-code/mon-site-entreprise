import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import {
  db,
  initDatabase,
  rowToUser,
  getCompanySettings,
  rowToClient,
  rowToInvoice,
  rowToQuote,
  rowToTransaction,
  rowToMission,
  rowToDailyReport,
  rowToIncident,
  rowToTimePunch,
  rowToSalaryPayment,
  rowToWageConfig,
  rowToAccessLog,
  rowToChannel,
  rowToChatMessage,
  rowToDocument,
  rowToWhatsAppConfig,
  rowToWhatsAppLog,
} from './server/db';
import {
  hashPassword,
  verifyPassword,
  generateSessionToken,
  hashToken,
  cleanString,
  isValidEmail,
  safeResolvePath,
  parseCookies,
} from './server/security';
import {
  createWebSocketServer,
  broadcastDataChanged,
  broadcastChatMessage,
  broadcastChannelCreated,
  canAccessChannel,
  getOnlineUserIds,
} from './server/ws';
import type { UserAccount, UserRole } from './src/types';

dotenv.config();
initDatabase();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const UPLOADS_DIR = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(process.cwd(), 'uploads');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

app.set('trust proxy', 1);
app.use(express.json({ limit: '25mb' }));

interface AuthedRequest extends Request {
  user?: UserAccount;
  sessionTokenHash?: string;
}

function setSessionCookie(res: Response, token: string, req: Request) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `krukov_session=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${60 * 60 * 24 * 7}`,
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res: Response, req: Request) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = ['krukov_session=', 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function extractSessionToken(req: Request): { token: string; viaCookieOnly: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), viaCookieOnly: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies.krukov_session) {
    return { token: cookies.krukov_session, viaCookieOnly: true };
  }
  return { token: '', viaCookieOnly: false };
}

function getAuthenticatedUser(req: Request): { user: UserAccount; tokenHash: string; viaCookieOnly: boolean } | null {
  const { token, viaCookieOnly } = extractSessionToken(req);
  if (!token) return null;
  const tokenHash = hashToken(token);
  const session = db
    .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?')
    .get(tokenHash) as { user_id: string; expires_at: string } | undefined;

  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(session.user_id) as any;
  if (!userRow || !userRow.active) return null;
  return { user: rowToUser(userRow), tokenHash, viaCookieOnly };
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authResult = getAuthenticatedUser(req);
  if (!authResult) {
    return res.status(401).json({ error: 'Authentification requise.' });
  }
  if (authResult.viaCookieOnly && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
    const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
    if (origin && host && !origin.endsWith(host) && !hasCustomHeader) {
      return res.status(403).json({ error: 'Requête cross-origin refusée.' });
    }
  }
  req.user = authResult.user;
  req.sessionTokenHash = authResult.tokenHash;
  next();
}

function requireRoles(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentification requise.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Droits insuffisants pour cette action.' });
    }
    next();
  };
}

function recordAccessLog(
  user: { id?: string; username: string; name: string; role: string },
  action: string,
  status: 'success' | 'failed',
  details?: string,
  ip?: string
) {
  const now = new Date();
  const id = `LOG-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  db.prepare(`
    INSERT INTO access_logs (id, user_id, username, name, role, timestamp, date, time, action, status, ip_or_device, details)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    user.id || null,
    user.username,
    user.name,
    user.role,
    now.toISOString(),
    now.toISOString().split('T')[0],
    now.toLocaleTimeString('fr-FR'),
    action,
    status,
    ip || null,
    details || null
  );
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

// Auth status & bootstrap check
app.get('/api/auth/status', (req, res) => {
  const adminCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }).c;
  const needsSetup = adminCount === 0;
  const authResult = getAuthenticatedUser(req);
  if (!authResult) {
    return res.json({ needsSetup, authenticated: false, user: null });
  }
  const { token } = extractSessionToken(req);
  res.json({ needsSetup, authenticated: true, user: authResult.user, token });
});

// First-run initial Admin creation
app.post('/api/auth/setup', (req, res) => {
  try {
    const adminCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }).c;
    if (adminCount > 0) {
      return res.status(409).json({ error: 'Un compte administrateur existe déjà.' });
    }

    const username = cleanString(req.body.username, 60)
      .replace(/^@+/, '')
      .replace(/\s+/g, '.')
      .toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password.trim() : '';
    const name = cleanString(req.body.name, 120);
    const email = cleanString(req.body.email, 120).toLowerCase();
    const phone = cleanString(req.body.phone, 40);

    if (!username || !/^[a-z0-9._-]+$/.test(username)) {
      return res.status(400).json({ error: 'Identifiant invalide (lettres, chiffres, points ou tirets).' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 6 caractères.' });
    }
    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Le nom complet est obligatoire.' });
    }
    if (email && !isValidEmail(email)) {
      return res.status(400).json({ error: 'Adresse email invalide.' });
    }

    const dupUsername = db.prepare('SELECT id FROM users WHERE lower(username) = ?').get(username);
    if (dupUsername) {
      return res.status(409).json({ error: 'Cet identifiant est déjà utilisé.' });
    }

    const now = new Date();
    const year = now.getFullYear();
    let id = 'USR-ADMIN-01';
    let suffix = 1;
    while (db.prepare('SELECT id FROM users WHERE id = ?').get(id)) {
      suffix += 1;
      id = `USR-ADMIN-${String(suffix).padStart(2, '0')}`;
    }

    let matSeq = 1;
    let matricule = `KT-${year}-${String(matSeq).padStart(3, '0')}`;
    while (db.prepare('SELECT id FROM users WHERE upper(matricule) = ?').get(matricule)) {
      matSeq += 1;
      matricule = `KT-${year}-${String(matSeq).padStart(3, '0')}`;
    }

    const passwordHash = hashPassword(password);

    db.prepare(`
      INSERT INTO users (
        id, username, password_hash, name, role, phone, email, matricule,
        qualification, active, created_date, updated_at
      ) VALUES (?, ?, ?, ?, 'admin', ?, ?, ?, 'Direction Générale & Administration', 1, ?, ?)
    `).run(id, username, passwordHash, name, phone || null, email || null, matricule, now.toISOString().split('T')[0], now.toISOString());

    const token = generateSessionToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString();
    db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
      tokenHash,
      id,
      now.toISOString(),
      expiresAt
    );

    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    const user = rowToUser(userRow);
    recordAccessLog(user, 'creation_compte', 'success', 'Initialisation du premier compte Administrateur', req.ip);
    setSessionCookie(res, token, req);
    res.status(201).json({ user, token });
  } catch (err: any) {
    console.error('Setup error:', err);
    res.status(500).json({ error: 'Erreur lors de la configuration initiale.' });
  }
});

// Login
app.post('/api/auth/login', (req, res) => {
  try {
    const adminCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }).c;
    if (adminCount === 0) {
      return res.status(409).json({
        error: 'Aucun compte administrateur configuré. Veuillez créer le compte Administrateur initial.',
        needsSetup: true,
      });
    }

    const identifier = cleanString(req.body.username, 120).replace(/^@+/, '').toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password.trim() : '';

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Identifiant et mot de passe requis.' });
    }

    const normalizedIdentifier = identifier.replace(/[-\s]/g, '');
    const row = db
      .prepare(
        `SELECT * FROM users
         WHERE lower(username) = ?
            OR lower(matricule) = ?
            OR replace(replace(lower(matricule), '-', ''), ' ', '') = ?
            OR lower(email) = ?
         LIMIT 1`
      )
      .get(identifier, identifier, normalizedIdentifier, identifier) as any;

    if (!row || !verifyPassword(password, row.password_hash)) {
      recordAccessLog(
        { username: identifier, name: 'Tentative échouée', role: 'inconnu' },
        'login',
        'failed',
        `Échec d'authentification pour ${identifier}`,
        req.ip
      );
      return res.status(401).json({ error: 'Identifiant (Login / Matricule) ou mot de passe incorrect.' });
    }

    if (!row.active) {
      recordAccessLog(rowToUser(row), 'login', 'failed', 'Tentative sur compte désactivé', req.ip);
      return res.status(403).json({ error: 'Ce compte a été suspendu ou désactivé par la Direction.' });
    }

    const token = generateSessionToken();
    const tokenHash = hashToken(token);
    const now = new Date();
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString();
    db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
      tokenHash,
      row.id,
      now.toISOString(),
      expiresAt
    );

    const user = rowToUser(row);
    recordAccessLog(user, 'login', 'success', `Connexion sécurisée (${user.role})`, req.ip);
    setSessionCookie(res, token, req);
    res.json({ user, token });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Erreur lors de la connexion.' });
  }
});

// Logout
app.post('/api/auth/logout', (req: AuthedRequest, res) => {
  const authResult = getAuthenticatedUser(req);
  if (authResult) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(authResult.tokenHash);
    recordAccessLog(authResult.user, 'logout', 'success', 'Déconnexion manuelle', req.ip);
  }
  clearSessionCookie(res, req);
  res.json({ ok: true });
});

// Self-service profile update
app.put('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
  try {
    const u = req.user!;
    const name = cleanString(req.body.name, 120) || u.name;
    const phone = cleanString(req.body.phone, 40);
    const email = cleanString(req.body.email, 120).toLowerCase();
    const emergencyContactName = cleanString(req.body.emergencyContactName, 120);
    const emergencyContactPhone = cleanString(req.body.emergencyContactPhone, 40);
    const newPassword = typeof req.body.password === 'string' ? req.body.password.trim() : '';

    if (email && !isValidEmail(email)) {
      return res.status(400).json({ error: 'Format e-mail invalide.' });
    }
    if (newPassword && newPassword.length < 4) {
      return res.status(400).json({ error: 'Le nouveau mot de passe doit comporter au moins 4 caractères.' });
    }

    const currentRow = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(u.id) as { password_hash: string };
    const passwordHash = newPassword ? hashPassword(newPassword) : currentRow.password_hash;

    db.prepare(`
      UPDATE users SET
        name = ?, phone = ?, email = ?, emergency_contact_name = ?, emergency_contact_phone = ?,
        password_hash = ?, updated_at = ?
      WHERE id = ?
    `).run(
      name,
      phone || null,
      email || null,
      emergencyContactName || null,
      emergencyContactPhone || null,
      passwordHash,
      new Date().toISOString(),
      u.id
    );

    const updated = rowToUser(db.prepare('SELECT * FROM users WHERE id = ?').get(u.id));
    broadcastDataChanged('users', 'updated');
    res.json({ user: updated });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Erreur lors de la mise à jour du profil.' });
  }
});

// Public terminal roster for Borne de Pointage (no sensitive fields)
app.get('/api/terminal/roster', (_req, res) => {
  const rows = db.prepare('SELECT id, name, role, matricule, active FROM users WHERE active = 1 ORDER BY name ASC').all() as any[];
  const settings = getCompanySettings();
  res.json({
    companyName: settings.companyName,
    workers: rows.map((r) => ({
      id: r.id,
      name: r.name,
      role: r.role,
      matricule: r.matricule,
      active: Boolean(r.active),
    })),
  });
});

// Terminal punch endpoint (verifies worker password/PIN on server)
app.post('/api/terminal/punch', (req, res) => {
  try {
    const workerId = cleanString(req.body.workerId, 80);
    const pin = typeof req.body.pin === 'string' ? req.body.pin.trim() : '';
    const type = cleanString(req.body.type, 20);
    const siteLocation = cleanString(req.body.siteLocation, 200);
    const taskNote = cleanString(req.body.taskNote, 500);
    const scanMethod = cleanString(req.body.scanMethod, 30) || 'pin_manuel';

    if (!workerId || !type || !siteLocation) {
      return res.status(400).json({ error: 'Données de pointage incomplètes.' });
    }

    const userRow = db.prepare('SELECT * FROM users WHERE (id = ? OR lower(matricule) = ?) AND active = 1').get(workerId, workerId.toLowerCase()) as any;
    if (!userRow) {
      return res.status(404).json({ error: 'Collaborateur introuvable ou inactif.' });
    }

    if (scanMethod !== 'qr_badge') {
      if (!pin || !verifyPassword(pin, userRow.password_hash)) {
        return res.status(401).json({ error: 'Code PIN / Mot de passe incorrect.' });
      }
    }

    const now = new Date();
    const id = `PCH-${Date.now().toString(36).toUpperCase()}`;
    const date = now.toISOString().split('T')[0];
    const time = now.toTimeString().split(' ')[0];
    const isoTimestamp = now.toISOString();
    const immutableHash =
      'KT-SEAL-' +
      crypto
        .createHash('sha256')
        .update(`${userRow.id}|${isoTimestamp}|${siteLocation}|${type}`)
        .digest('hex')
        .slice(0, 12)
        .toUpperCase();

    db.prepare(`
      INSERT INTO time_punches (
        id, worker_id, worker_name, type, date, time, iso_timestamp, site_location,
        task_note, gps_latitude, gps_longitude, gps_accuracy, gps_address, scan_method, immutable_hash
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      userRow.id,
      userRow.name,
      type,
      date,
      time,
      isoTimestamp,
      siteLocation,
      taskNote || null,
      req.body.gpsLatitude ?? null,
      req.body.gpsLongitude ?? null,
      req.body.gpsAccuracy ?? null,
      cleanString(req.body.gpsAddress, 250) || null,
      scanMethod,
      immutableHash
    );

    const punch = rowToTimePunch(db.prepare('SELECT * FROM time_punches WHERE id = ?').get(id));
    recordAccessLog(rowToUser(userRow), 'pointage', 'success', `Pointage ${type} sur ${siteLocation}`, req.ip);
    broadcastDataChanged('punches', 'created');
    res.status(201).json({ punch });
  } catch (err) {
    console.error('Terminal punch error:', err);
    res.status(500).json({ error: 'Erreur lors de l\'enregistrement du pointage.' });
  }
});

// Unified Bootstrap Endpoint for authenticated session
app.get('/api/bootstrap', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const role = user.role;
  const fullSettings = getCompanySettings();
  const { capital, ...settings } = fullSettings;

  const allUsers = db.prepare('SELECT * FROM users ORDER BY created_date ASC, name ASC').all().map(rowToUser);
  const clients = db.prepare('SELECT * FROM clients ORDER BY name ASC').all().map(rowToClient);

  const invoices =
    role === 'admin' || role === 'secretariat'
      ? db.prepare('SELECT * FROM invoices ORDER BY issue_date DESC, id DESC').all().map(rowToInvoice)
      : [];

  const quotes =
    role === 'admin' || role === 'secretariat' || role === 'chef_equipe'
      ? db.prepare('SELECT * FROM quotes ORDER BY issue_date DESC, id DESC').all().map(rowToQuote)
      : [];

  const transactions =
    role === 'admin'
      ? db.prepare('SELECT * FROM transactions ORDER BY date DESC, id DESC').all().map(rowToTransaction)
      : [];

  const missionOrders = db.prepare('SELECT * FROM mission_orders ORDER BY issue_date DESC, id DESC').all().map(rowToMission);
  const dailyReports = db.prepare('SELECT * FROM daily_reports ORDER BY date DESC, time DESC').all().map(rowToDailyReport);
  const siteIncidents = db.prepare('SELECT * FROM site_incidents ORDER BY date DESC, time DESC').all().map(rowToIncident);

  const timePunches =
    role === 'admin' || role === 'chef_equipe'
      ? db.prepare('SELECT * FROM time_punches ORDER BY iso_timestamp DESC').all().map(rowToTimePunch)
      : db.prepare('SELECT * FROM time_punches WHERE worker_id = ? ORDER BY iso_timestamp DESC').all(user.id).map(rowToTimePunch);

  const salaryPayments =
    role === 'admin'
      ? db.prepare('SELECT * FROM salary_payments ORDER BY date DESC, time DESC').all().map(rowToSalaryPayment)
      : db.prepare('SELECT * FROM salary_payments WHERE worker_id = ? ORDER BY date DESC, time DESC').all(user.id).map(rowToSalaryPayment);

  const wageConfigs = db.prepare('SELECT * FROM wage_configs').all().map(rowToWageConfig);

  const accessLogs =
    role === 'admin'
      ? db.prepare('SELECT * FROM access_logs ORDER BY timestamp DESC LIMIT 500').all().map(rowToAccessLog)
      : [];

  const allChannels = db.prepare('SELECT * FROM chat_channels ORDER BY created_at ASC').all().map(rowToChannel);
  const chatChannels = allChannels.filter((c) => canAccessChannel(user, c.id));

  const allMessages = db.prepare('SELECT * FROM chat_messages ORDER BY timestamp ASC LIMIT 2000').all().map(rowToChatMessage);
  const chatMessages = allMessages.filter((m) => canAccessChannel(user, m.channelId));

  const documents = db.prepare('SELECT * FROM documents ORDER BY created_at DESC').all().map(rowToDocument);
  const whatsappConfig = rowToWhatsAppConfig(db.prepare('SELECT * FROM whatsapp_config WHERE id = 1').get());
  const whatsappLogs = db.prepare('SELECT * FROM whatsapp_logs ORDER BY timestamp DESC LIMIT 100').all().map(rowToWhatsAppLog);

  res.json({
    settings,
    capital,
    userAccounts: allUsers,
    clients,
    invoices,
    quotes,
    transactions,
    missionOrders,
    dailyReports,
    siteIncidents,
    timePunches,
    salaryPayments,
    wageConfigs,
    accessLogs,
    chatChannels,
    chatMessages,
    documents,
    whatsappConfig,
    whatsappLogs,
    onlineUserIds: getOnlineUserIds(),
  });
});

// Company Settings & Capital
app.put('/api/settings', requireAuth, requireRoles('admin'), (req: AuthedRequest, res) => {
  try {
    const s = req.body.settings || req.body;
    const capital = req.body.capital !== undefined ? Number(req.body.capital) : getCompanySettings().capital;

    db.prepare(`
      UPDATE company_settings SET
        siret = ?, vat_number = ?, nif = ?, stat = ?, address = ?, owner_name = ?,
        company_name = ?, email = ?, phone = ?, phone_secondary = ?, phone_mvola = ?,
        phone_orange = ?, phone_airtel = ?, bank_name = ?, bank_rib = ?, manager_name = ?,
        legal_status = ?, activity_type = ?, vat_regime = ?, tax_system = ?,
        auto_archive_enabled = ?, archive_retention_years = ?, last_auto_archive_date = ?, capital = ?
      WHERE id = 1
    `).run(
      cleanString(s.siret, 50),
      cleanString(s.vatNumber, 50),
      cleanString(s.nif, 50),
      cleanString(s.stat, 50),
      cleanString(s.address, 250),
      cleanString(s.ownerName, 120),
      cleanString(s.companyName, 150),
      cleanString(s.email, 120),
      cleanString(s.phone, 40),
      cleanString(s.phoneSecondary, 40) || null,
      cleanString(s.phoneMvola, 40) || null,
      cleanString(s.phoneOrange, 40) || null,
      cleanString(s.phoneAirtel, 40) || null,
      cleanString(s.bankName, 100) || null,
      cleanString(s.bankRib, 120) || null,
      cleanString(s.managerName, 120) || null,
      s.legalStatus || 'micro-entreprise',
      s.activityType || 'service',
      s.vatRegime || 'non-assujetti',
      s.taxSystem || 'standard',
      s.autoArchiveEnabled === false ? 0 : 1,
      Number(s.archiveRetentionYears) || 2,
      s.lastAutoArchiveDate || null,
      isNaN(capital) ? 0 : capital
    );

    broadcastDataChanged('settings', 'updated');
    res.json({ settings: getCompanySettings() });
  } catch (err) {
    console.error('Update settings error:', err);
    res.status(500).json({ error: 'Erreur lors de l\'enregistrement des paramètres.' });
  }
});

// User Accounts CRUD (Admin only)
app.post('/api/users', requireAuth, requireRoles('admin'), (req: AuthedRequest, res) => {
  try {
    const username = cleanString(req.body.username, 60).replace(/^@+/, '').toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password.trim() : '';
    const name = cleanString(req.body.name, 120);
    const role = cleanString(req.body.role, 30) as UserRole;
    const matricule = cleanString(req.body.matricule, 50).toUpperCase();
    const email = cleanString(req.body.email, 120).toLowerCase();
    const cin = cleanString(req.body.cin, 60);

    if (!username || !/^[a-z0-9._-]+$/.test(username)) {
      return res.status(400).json({ error: "L'identifiant (Login) ne doit contenir que minuscules, chiffres, points ou tirets." });
    }
    if (!password || password.length < 3) {
      return res.status(400).json({ error: 'Le mot de passe / code PIN doit comporter au moins 3 caractères.' });
    }
    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Le nom complet est obligatoire.' });
    }
    if (!matricule) {
      return res.status(400).json({ error: 'Le matricule est obligatoire.' });
    }
    if (email && !isValidEmail(email)) {
      return res.status(400).json({ error: 'Adresse e-mail invalide.' });
    }

    const dupUser = db.prepare('SELECT name FROM users WHERE lower(username) = ? OR upper(matricule) = ?').get(username, matricule) as any;
    if (dupUser) {
      return res.status(409).json({ error: `Identifiant ou matricule déjà utilisé par ${dupUser.name}.` });
    }

    const now = new Date();
    const id = cleanString(req.body.id, 60) || `USR-${Date.now().toString(36).toUpperCase()}`;
    const passwordHash = hashPassword(password);

    db.prepare(`
      INSERT INTO users (
        id, username, password_hash, name, role, phone, email, matricule, cin,
        qualification, photo_url, blood_group, health_notes, emergency_contact_name,
        emergency_contact_phone, hourly_rate, daily_rate, rate_type, monthly_base_salary,
        active, created_date, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `).run(
      id,
      username,
      passwordHash,
      name,
      role,
      cleanString(req.body.phone, 40) || null,
      email || null,
      matricule,
      cin || null,
      cleanString(req.body.qualification, 150) || null,
      req.body.photoUrl || null,
      cleanString(req.body.bloodGroup, 10) || null,
      cleanString(req.body.healthNotes, 300) || null,
      cleanString(req.body.emergencyContactName, 120) || null,
      cleanString(req.body.emergencyContactPhone, 40) || null,
      req.body.hourlyRate ?? null,
      req.body.dailyRate ?? null,
      req.body.rateType || 'mensuel',
      req.body.monthlyBaseSalary ?? null,
      req.body.createdDate || now.toISOString().split('T')[0],
      now.toISOString()
    );

    const created = rowToUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
    recordAccessLog(req.user!, 'creation_compte', 'success', `Création du compte @${created.username} (${created.name})`, req.ip);
    broadcastDataChanged('users', 'created');
    res.status(201).json({ user: created });
  } catch (err: any) {
    console.error('Create user error:', err);
    res.status(500).json({ error: 'Erreur lors de la création du compte utilisateur.' });
  }
});

app.put('/api/users/:id', requireAuth, requireRoles('admin', 'secretariat'), (req: AuthedRequest, res) => {
  try {
    const id = cleanString(req.params.id, 80);
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ error: 'Compte utilisateur introuvable.' });
    }

    // Secretariat can only update digital signature on badges; full profile editing requires Admin
    if (req.user!.role !== 'admin') {
      if (req.body.signatureDataUrl !== undefined) {
        db.prepare('UPDATE users SET signature_data_url = ?, signed_date = ?, updated_at = ? WHERE id = ?').run(
          req.body.signatureDataUrl || null,
          req.body.signedDate || new Date().toISOString().split('T')[0],
          new Date().toISOString(),
          id
        );
        const updated = rowToUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
        broadcastDataChanged('users', 'updated');
        return res.json({ user: updated });
      }
      return res.status(403).json({ error: 'Seule la Direction peut modifier les comptes utilisateurs.' });
    }

    const username = cleanString(req.body.username || existing.username, 60).replace(/^@+/, '').toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password.trim() : '';
    const name = cleanString(req.body.name || existing.name, 120);
    const role = (cleanString(req.body.role || existing.role, 30) as UserRole) || existing.role;
    const matricule = cleanString(req.body.matricule || existing.matricule, 50).toUpperCase();
    const email = req.body.email !== undefined ? cleanString(req.body.email, 120).toLowerCase() : existing.email || '';

    if (!username || !/^[a-z0-9._-]+$/.test(username)) {
      return res.status(400).json({ error: 'Identifiant invalide.' });
    }
    if (password && password.length < 3) {
      return res.status(400).json({ error: 'Le mot de passe doit comporter au moins 3 caractères.' });
    }
    if (email && !isValidEmail(email)) {
      return res.status(400).json({ error: 'Format e-mail invalide.' });
    }

    const dup = db
      .prepare('SELECT name FROM users WHERE (lower(username) = ? OR upper(matricule) = ?) AND id != ?')
      .get(username, matricule, id) as any;
    if (dup) {
      return res.status(409).json({ error: `Identifiant ou matricule déjà attribué à ${dup.name}.` });
    }

    const passwordHash = password ? hashPassword(password) : existing.password_hash;

    db.prepare(`
      UPDATE users SET
        username = ?, password_hash = ?, name = ?, role = ?, phone = ?, email = ?,
        matricule = ?, cin = ?, qualification = ?, photo_url = ?, blood_group = ?,
        health_notes = ?, emergency_contact_name = ?, emergency_contact_phone = ?,
        hourly_rate = ?, daily_rate = ?, rate_type = ?, monthly_base_salary = ?,
        signature_data_url = ?, signed_date = ?, active = ?, updated_at = ?
      WHERE id = ?
    `).run(
      username,
      passwordHash,
      name,
      role,
      req.body.phone !== undefined ? cleanString(req.body.phone, 40) || null : existing.phone,
      email || null,
      matricule,
      req.body.cin !== undefined ? cleanString(req.body.cin, 60) || null : existing.cin,
      req.body.qualification !== undefined ? cleanString(req.body.qualification, 150) || null : existing.qualification,
      req.body.photoUrl !== undefined ? req.body.photoUrl || null : existing.photo_url,
      req.body.bloodGroup !== undefined ? cleanString(req.body.bloodGroup, 10) || null : existing.blood_group,
      req.body.healthNotes !== undefined ? cleanString(req.body.healthNotes, 300) || null : existing.health_notes,
      req.body.emergencyContactName !== undefined
        ? cleanString(req.body.emergencyContactName, 120) || null
        : existing.emergency_contact_name,
      req.body.emergencyContactPhone !== undefined
        ? cleanString(req.body.emergencyContactPhone, 40) || null
        : existing.emergency_contact_phone,
      req.body.hourlyRate !== undefined ? req.body.hourlyRate : existing.hourly_rate,
      req.body.dailyRate !== undefined ? req.body.dailyRate : existing.daily_rate,
      req.body.rateType !== undefined ? req.body.rateType : existing.rate_type,
      req.body.monthlyBaseSalary !== undefined ? req.body.monthlyBaseSalary : existing.monthly_base_salary,
      req.body.signatureDataUrl !== undefined ? req.body.signatureDataUrl || null : existing.signature_data_url,
      req.body.signedDate !== undefined ? req.body.signedDate || null : existing.signed_date,
      req.body.active !== undefined ? (req.body.active ? 1 : 0) : existing.active,
      new Date().toISOString(),
      id
    );

    const updated = rowToUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
    recordAccessLog(req.user!, 'comptes_utilisateurs', 'success', `Mise à jour du profil @${updated.username}`, req.ip);
    broadcastDataChanged('users', 'updated');
    res.json({ user: updated });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ error: 'Erreur lors de la mise à jour du compte.' });
  }
});

app.patch('/api/users/:id/toggle', requireAuth, requireRoles('admin'), (req: AuthedRequest, res) => {
  const id = cleanString(req.params.id, 80);
  if (id === req.user!.id) {
    return res.status(400).json({ error: 'Impossible de désactiver votre propre compte administrateur actif.' });
  }
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
  if (!existing) return res.status(404).json({ error: 'Utilisateur introuvable.' });

  const newActive = existing.active ? 0 : 1;
  db.prepare('UPDATE users SET active = ?, updated_at = ? WHERE id = ?').run(newActive, new Date().toISOString(), id);
  if (!newActive) {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
  }
  const updated = rowToUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
  recordAccessLog(req.user!, 'comptes_utilisateurs', 'success', `Compte @${updated.username} ${newActive ? 'activé' : 'désactivé'}`, req.ip);
  broadcastDataChanged('users', 'updated');
  res.json({ user: updated });
});

app.delete('/api/users/:id', requireAuth, requireRoles('admin'), (req: AuthedRequest, res) => {
  const id = cleanString(req.params.id, 80);
  if (id === req.user!.id) {
    return res.status(400).json({ error: 'Impossible de supprimer votre propre compte actif.' });
  }
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
  if (!existing) return res.status(404).json({ error: 'Utilisateur introuvable.' });

  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  recordAccessLog(req.user!, 'comptes_utilisateurs', 'success', `Suppression du compte @${existing.username}`, req.ip);
  broadcastDataChanged('users', 'deleted');
  res.json({ ok: true });
});

// Clients CRUD
app.post('/api/clients', requireAuth, requireRoles('admin', 'secretariat', 'chef_equipe'), (req, res) => {
  try {
    const id = cleanString(req.body.id, 60) || `C-${Date.now().toString(36).toUpperCase()}`;
    const name = cleanString(req.body.name, 150);
    if (!name) return res.status(400).json({ error: 'Le nom du client est requis.' });

    db.prepare(`
      INSERT INTO clients (id, name, company_name, email, phone, address, siret, vat_number, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      name,
      cleanString(req.body.companyName, 150) || null,
      cleanString(req.body.email, 120),
      cleanString(req.body.phone, 40) || null,
      cleanString(req.body.address, 250),
      cleanString(req.body.siret, 60) || null,
      cleanString(req.body.vatNumber, 60) || null,
      new Date().toISOString()
    );
    const client = rowToClient(db.prepare('SELECT * FROM clients WHERE id = ?').get(id));
    broadcastDataChanged('clients', 'created');
    res.status(201).json({ client });
  } catch (err) {
    console.error('Create client error:', err);
    res.status(500).json({ error: 'Erreur lors de la création du client.' });
  }
});

app.put('/api/clients/:id', requireAuth, requireRoles('admin', 'secretariat', 'chef_equipe'), (req, res) => {
  const id = cleanString(req.params.id, 60);
  const existing = db.prepare('SELECT id FROM clients WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Client introuvable.' });

  db.prepare(`
    UPDATE clients SET name = ?, company_name = ?, email = ?, phone = ?, address = ?, siret = ?, vat_number = ?
    WHERE id = ?
  `).run(
    cleanString(req.body.name, 150),
    cleanString(req.body.companyName, 150) || null,
    cleanString(req.body.email, 120),
    cleanString(req.body.phone, 40) || null,
    cleanString(req.body.address, 250),
    cleanString(req.body.siret, 60) || null,
    cleanString(req.body.vatNumber, 60) || null,
    id
  );
  const client = rowToClient(db.prepare('SELECT * FROM clients WHERE id = ?').get(id));
  broadcastDataChanged('clients', 'updated');
  res.json({ client });
});

// Invoices CRUD
app.post('/api/invoices', requireAuth, requireRoles('admin', 'secretariat'), (req, res) => {
  try {
    const inv = req.body;
    const id = cleanString(inv.id, 60) || `F${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    db.prepare(`
      INSERT INTO invoices (
        id, client_id, client_name, issue_date, issue_time, issue_date_time,
        due_date, items_json, total_ht, total_ttc, total_vat, status, archived, notes, history_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      cleanString(inv.clientId, 60),
      cleanString(inv.clientName, 150),
      cleanString(inv.issueDate, 20),
      inv.issueTime || null,
      inv.issueDateTime || null,
      cleanString(inv.dueDate, 20),
      JSON.stringify(inv.items || []),
      Number(inv.totalHT) || 0,
      Number(inv.totalTTC) || 0,
      Number(inv.totalVAT) || 0,
      cleanString(inv.status, 30) || 'pending',
      inv.archived ? 1 : 0,
      cleanString(inv.notes, 2000) || null,
      inv.history ? JSON.stringify(inv.history) : null
    );
    const created = rowToInvoice(db.prepare('SELECT * FROM invoices WHERE id = ?').get(id));
    broadcastDataChanged('invoices', 'created');
    res.status(201).json({ invoice: created });
  } catch (err) {
    console.error('Create invoice error:', err);
    res.status(500).json({ error: 'Erreur lors de la création de la facture.' });
  }
});

app.put('/api/invoices/:id', requireAuth, requireRoles('admin', 'secretariat'), (req, res) => {
  const id = cleanString(req.params.id, 60);
  const existing = db.prepare('SELECT id FROM invoices WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Facture introuvable.' });

  const inv = req.body;
  db.prepare(`
    UPDATE invoices SET
      client_id = ?, client_name = ?, issue_date = ?, due_date = ?, items_json = ?,
      total_ht = ?, total_ttc = ?, total_vat = ?, status = ?, archived = ?, notes = ?, history_json = ?
    WHERE id = ?
  `).run(
    cleanString(inv.clientId, 60),
    cleanString(inv.clientName, 150),
    cleanString(inv.issueDate, 20),
    cleanString(inv.dueDate, 20),
    JSON.stringify(inv.items || []),
    Number(inv.totalHT) || 0,
    Number(inv.totalTTC) || 0,
    Number(inv.totalVAT) || 0,
    cleanString(inv.status, 30),
    inv.archived ? 1 : 0,
    cleanString(inv.notes, 2000) || null,
    inv.history ? JSON.stringify(inv.history) : null,
    id
  );
  const updated = rowToInvoice(db.prepare('SELECT * FROM invoices WHERE id = ?').get(id));
  broadcastDataChanged('invoices', 'updated');
  res.json({ invoice: updated });
});

// Quotes CRUD
app.post('/api/quotes', requireAuth, requireRoles('admin', 'secretariat', 'chef_equipe'), (req, res) => {
  try {
    const q = req.body;
    const id = cleanString(q.id, 60) || `D${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    db.prepare(`
      INSERT INTO quotes (
        id, client_id, client_name, issue_date, issue_time, issue_date_time,
        valid_until, items_json, total_ht, total_ttc, total_vat, status, archived, notes, history_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      cleanString(q.clientId, 60),
      cleanString(q.clientName, 150),
      cleanString(q.issueDate, 20),
      q.issueTime || null,
      q.issueDateTime || null,
      cleanString(q.validUntil, 20),
      JSON.stringify(q.items || []),
      Number(q.totalHT) || 0,
      Number(q.totalTTC) || 0,
      Number(q.totalVAT) || 0,
      cleanString(q.status, 30) || 'draft',
      q.archived ? 1 : 0,
      cleanString(q.notes, 2000) || null,
      q.history ? JSON.stringify(q.history) : null
    );
    const created = rowToQuote(db.prepare('SELECT * FROM quotes WHERE id = ?').get(id));
    broadcastDataChanged('quotes', 'created');
    res.status(201).json({ quote: created });
  } catch (err) {
    console.error('Create quote error:', err);
    res.status(500).json({ error: 'Erreur lors de la création du devis.' });
  }
});

app.put('/api/quotes/:id', requireAuth, requireRoles('admin', 'secretariat', 'chef_equipe'), (req, res) => {
  const id = cleanString(req.params.id, 60);
  const existing = db.prepare('SELECT id FROM quotes WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Devis introuvable.' });

  const q = req.body;
  db.prepare(`
    UPDATE quotes SET
      client_id = ?, client_name = ?, issue_date = ?, valid_until = ?, items_json = ?,
      total_ht = ?, total_ttc = ?, total_vat = ?, status = ?, archived = ?, notes = ?, history_json = ?
    WHERE id = ?
  `).run(
    cleanString(q.clientId, 60),
    cleanString(q.clientName, 150),
    cleanString(q.issueDate, 20),
    cleanString(q.validUntil, 20),
    JSON.stringify(q.items || []),
    Number(q.totalHT) || 0,
    Number(q.totalTTC) || 0,
    Number(q.totalVAT) || 0,
    cleanString(q.status, 30),
    q.archived ? 1 : 0,
    cleanString(q.notes, 2000) || null,
    q.history ? JSON.stringify(q.history) : null,
    id
  );
  const updated = rowToQuote(db.prepare('SELECT * FROM quotes WHERE id = ?').get(id));
  broadcastDataChanged('quotes', 'updated');
  res.json({ quote: updated });
});

// Transactions CRUD
app.post('/api/transactions', requireAuth, requireRoles('admin', 'secretariat'), (req, res) => {
  try {
    const tx = req.body;
    const id = cleanString(tx.id, 60) || `TX-${Date.now().toString(36).toUpperCase()}`;
    db.prepare(`
      INSERT INTO transactions (
        id, date, type, category, description, amount_ht, amount_ttc, vat_amount, invoice_id, need_id, payment_method, receipt_ref
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      cleanString(tx.date, 20),
      cleanString(tx.type, 20),
      cleanString(tx.category, 60),
      cleanString(tx.description, 300),
      Number(tx.amountHT) || 0,
      Number(tx.amountTTC) || 0,
      Number(tx.vatAmount) || 0,
      tx.invoiceId || null,
      tx.needId || null,
      cleanString(tx.paymentMethod, 40) || 'especes',
      cleanString(tx.receiptRef, 100) || null
    );
    const created = rowToTransaction(db.prepare('SELECT * FROM transactions WHERE id = ?').get(id));
    broadcastDataChanged('transactions', 'created');
    res.status(201).json({ transaction: created });
  } catch (err) {
    console.error('Create transaction error:', err);
    res.status(500).json({ error: 'Erreur lors de la création de la transaction.' });
  }
});

app.delete('/api/transactions/:id', requireAuth, requireRoles('admin'), (req, res) => {
  const id = cleanString(req.params.id, 60);
  db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
  broadcastDataChanged('transactions', 'deleted');
  res.json({ ok: true });
});

// Mission Orders
app.post('/api/missions', requireAuth, requireRoles('admin', 'secretariat', 'chef_equipe'), (req: AuthedRequest, res) => {
  try {
    const m = req.body;
    const id = cleanString(m.id, 60) || `ODM-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    db.prepare(`
      INSERT INTO mission_orders (
        id, reference, issue_date, start_date, end_date, destination, client_name,
        client_contact, client_address, object_of_mission, lead_technician_id,
        lead_technician_name, assigned_worker_ids_json, assigned_worker_names_json,
        transport_mode, vehicle_plate, allocated_expenses, equipment_list,
        special_instructions, signed_by, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      cleanString(m.reference || id, 60),
      cleanString(m.issueDate, 20),
      cleanString(m.startDate, 20),
      cleanString(m.endDate, 20),
      cleanString(m.destination, 200),
      cleanString(m.clientName, 150),
      cleanString(m.clientContact, 120) || null,
      cleanString(m.clientAddress, 250) || null,
      cleanString(m.objectOfMission, 1000),
      cleanString(m.leadTechnicianId, 60),
      cleanString(m.leadTechnicianName, 150),
      JSON.stringify(m.assignedWorkerIds || []),
      JSON.stringify(m.assignedWorkerNames || []),
      cleanString(m.transportMode, 100),
      cleanString(m.vehiclePlate, 40) || null,
      m.allocatedExpenses ?? null,
      cleanString(m.equipmentList, 1000) || null,
      cleanString(m.specialInstructions, 1000) || null,
      cleanString(m.signedBy, 150) || req.user!.name,
      cleanString(m.status, 20) || 'en_cours'
    );
    const created = rowToMission(db.prepare('SELECT * FROM mission_orders WHERE id = ?').get(id));
    recordAccessLog(req.user!, 'ordre_mission', 'success', `Émission ODM ${created.reference}`, req.ip);
    broadcastDataChanged('missions', 'created');
    res.status(201).json({ mission: created });
  } catch (err) {
    console.error('Create mission error:', err);
    res.status(500).json({ error: 'Erreur lors de la création de l\'ordre de mission.' });
  }
});

app.patch('/api/missions/:id/status', requireAuth, requireRoles('admin', 'secretariat', 'chef_equipe'), (req, res) => {
  const id = cleanString(req.params.id, 60);
  const status = cleanString(req.body.status, 20);
  db.prepare('UPDATE mission_orders SET status = ? WHERE id = ?').run(status, id);
  const updated = rowToMission(db.prepare('SELECT * FROM mission_orders WHERE id = ?').get(id));
  broadcastDataChanged('missions', 'updated');
  res.json({ mission: updated });
});

// Daily Field Reports & Site Incidents
app.post('/api/reports', requireAuth, (req: AuthedRequest, res) => {
  try {
    const r = req.body;
    const id = cleanString(r.id, 60) || `REP-${Date.now().toString(36).toUpperCase()}`;
    db.prepare(`
      INSERT INTO daily_reports (
        id, worker_id, worker_name, worker_role, date, time, site_name, client_name,
        work_done_text, progress_percent, photos_json, materials_used, gps_json, created_at,
        author_name, workers_present_count, weather, progress_percentage, work_accomplished,
        issues_or_delays, next_steps
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.user!.id,
      req.user!.name,
      req.user!.role,
      cleanString(r.date, 20) || new Date().toISOString().split('T')[0],
      cleanString(r.time, 20) || new Date().toTimeString().split(' ')[0],
      cleanString(r.siteName, 200),
      cleanString(r.clientName, 150) || null,
      cleanString(r.workDoneText, 3000) || null,
      r.progressPercent ?? r.progressPercentage ?? null,
      r.photos ? JSON.stringify(r.photos) : '[]',
      cleanString(r.materialsUsed, 1000) || null,
      r.gpsCoordinates ? JSON.stringify(r.gpsCoordinates) : null,
      r.createdAt || new Date().toISOString(),
      cleanString(r.authorName, 120) || req.user!.name,
      r.workersPresentCount ?? null,
      cleanString(r.weather, 60) || null,
      r.progressPercentage ?? r.progressPercent ?? null,
      cleanString(r.workAccomplished, 3000) || null,
      cleanString(r.issuesOrDelays, 1500) || null,
      cleanString(r.nextSteps, 1500) || null
    );
    const created = rowToDailyReport(db.prepare('SELECT * FROM daily_reports WHERE id = ?').get(id));
    recordAccessLog(req.user!, 'rapport_chantier', 'success', `Rapport soumis pour ${created.siteName}`, req.ip);
    broadcastDataChanged('reports', 'created');
    res.status(201).json({ report: created });
  } catch (err) {
    console.error('Create report error:', err);
    res.status(500).json({ error: 'Erreur lors de la soumission du rapport.' });
  }
});

app.post('/api/incidents', requireAuth, (req: AuthedRequest, res) => {
  try {
    const inc = req.body;
    const id = cleanString(inc.id, 60) || `INC-${Date.now().toString(36).toUpperCase()}`;
    db.prepare(`
      INSERT INTO site_incidents (
        id, worker_id, worker_name, worker_role, reported_by_id, reported_by_name, reported_by_role,
        date, time, site_name, severity, title, description, photo_url, gps_json, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.user!.id,
      req.user!.name,
      req.user!.role,
      req.user!.id,
      req.user!.name,
      req.user!.role,
      cleanString(inc.date, 20) || new Date().toISOString().split('T')[0],
      cleanString(inc.time, 20) || new Date().toTimeString().split(' ')[0],
      cleanString(inc.siteName, 200),
      cleanString(inc.severity, 20) || 'normal',
      cleanString(inc.title, 200),
      cleanString(inc.description, 3000),
      inc.photoUrl || null,
      inc.gpsCoordinates ? JSON.stringify(inc.gpsCoordinates) : null,
      'signale'
    );
    const created = rowToIncident(db.prepare('SELECT * FROM site_incidents WHERE id = ?').get(id));
    recordAccessLog(req.user!, 'incident_signale', 'success', `Incident (${created.severity}) sur ${created.siteName}`, req.ip);
    broadcastDataChanged('incidents', 'created');
    res.status(201).json({ incident: created });
  } catch (err) {
    console.error('Create incident error:', err);
    res.status(500).json({ error: 'Erreur lors du signalement d\'incident.' });
  }
});

app.patch('/api/incidents/:id/status', requireAuth, requireRoles('admin', 'chef_equipe'), (req: AuthedRequest, res) => {
  const id = cleanString(req.params.id, 60);
  const status = cleanString(req.body.status, 20);
  const resolutionNotes = cleanString(req.body.resolutionNotes, 1000);

  db.prepare(`
    UPDATE site_incidents SET
      status = ?,
      resolution_notes = COALESCE(?, resolution_notes),
      resolved_at = CASE WHEN ? = 'resolu' THEN ? ELSE resolved_at END,
      resolved_by = CASE WHEN ? = 'resolu' THEN ? ELSE resolved_by END
    WHERE id = ?
  `).run(status, resolutionNotes || null, status, new Date().toISOString(), status, req.user!.name, id);

  const updated = rowToIncident(db.prepare('SELECT * FROM site_incidents WHERE id = ?').get(id));
  broadcastDataChanged('incidents', 'updated');
  res.json({ incident: updated });
});

// Authenticated Time Punch
app.post('/api/punches', requireAuth, (req: AuthedRequest, res) => {
  try {
    const p = req.body;
    const id = cleanString(p.id, 60) || `PCH-${Date.now().toString(36).toUpperCase()}`;
    const targetWorkerId = req.user!.role === 'admin' && p.workerId ? cleanString(p.workerId, 60) : req.user!.id;
    const workerRow = db.prepare('SELECT id, name FROM users WHERE id = ?').get(targetWorkerId) as any;
    const workerName = workerRow?.name || req.user!.name;

    db.prepare(`
      INSERT INTO time_punches (
        id, worker_id, worker_name, type, date, time, iso_timestamp, site_location,
        task_note, gps_latitude, gps_longitude, gps_accuracy, gps_address, scan_method, immutable_hash
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      targetWorkerId,
      workerName,
      cleanString(p.type, 20),
      cleanString(p.date, 20),
      cleanString(p.time, 20),
      cleanString(p.isoTimestamp, 40) || new Date().toISOString(),
      cleanString(p.siteLocation, 200),
      cleanString(p.taskNote, 500) || null,
      p.gpsLatitude ?? null,
      p.gpsLongitude ?? null,
      p.gpsAccuracy ?? null,
      cleanString(p.gpsAddress, 250) || null,
      cleanString(p.scanMethod, 30) || 'auto_session',
      cleanString(p.immutableHash, 100) || `KT-SEAL-${Date.now().toString(36).toUpperCase()}`
    );

    const created = rowToTimePunch(db.prepare('SELECT * FROM time_punches WHERE id = ?').get(id));
    recordAccessLog(req.user!, 'pointage', 'success', `Pointage ${created.type} au ${created.siteLocation}`, req.ip);
    broadcastDataChanged('punches', 'created');
    res.status(201).json({ punch: created });
  } catch (err) {
    console.error('Create punch error:', err);
    res.status(500).json({ error: 'Erreur lors du pointage.' });
  }
});

// Wages & Salary Payments
app.put('/api/wage-config', requireAuth, requireRoles('admin'), (req: AuthedRequest, res) => {
  const c = req.body;
  const monthKey = cleanString(c.monthKey, 10);
  if (!monthKey) return res.status(400).json({ error: 'monthKey requis.' });

  db.prepare(`
    INSERT INTO wage_configs (month_key, month_label, working_days_target, standard_hours_per_day, overtime_rate_multiplier, prime_chantier_default, updated_at, updated_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(month_key) DO UPDATE SET
      month_label = excluded.month_label,
      working_days_target = excluded.working_days_target,
      standard_hours_per_day = excluded.standard_hours_per_day,
      overtime_rate_multiplier = excluded.overtime_rate_multiplier,
      prime_chantier_default = excluded.prime_chantier_default,
      updated_at = excluded.updated_at,
      updated_by = excluded.updated_by
  `).run(
    monthKey,
    cleanString(c.monthLabel, 50),
    Number(c.workingDaysTarget) || 22,
    Number(c.standardHoursPerDay) || 8,
    Number(c.overtimeRateMultiplier) || 1.25,
    Number(c.primeChantierDefault) || 5000,
    new Date().toISOString(),
    req.user!.name
  );
  broadcastDataChanged('wages', 'updated');
  res.json({ ok: true });
});

app.post('/api/salary-payments', requireAuth, requireRoles('admin'), (req: AuthedRequest, res) => {
  try {
    const p = req.body;
    const id = cleanString(p.id, 60) || `PAY-${Date.now().toString(36).toUpperCase()}`;
    db.prepare(`
      INSERT INTO salary_payments (
        id, worker_id, worker_name, matricule, date, time, type, amount, period_label, worked_hours, payment_method, recorded_by, reference, note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      cleanString(p.workerId, 60),
      cleanString(p.workerName, 120),
      cleanString(p.matricule, 50),
      cleanString(p.date, 20),
      cleanString(p.time, 20),
      cleanString(p.type, 30),
      Number(p.amount) || 0,
      cleanString(p.periodLabel, 80),
      p.workedHours ?? null,
      cleanString(p.paymentMethod, 30),
      req.user!.name,
      cleanString(p.reference, 80) || null,
      cleanString(p.note, 500) || null
    );
    const created = rowToSalaryPayment(db.prepare('SELECT * FROM salary_payments WHERE id = ?').get(id));
    recordAccessLog(req.user!, 'gestion_salaire', 'success', `Versement ${created.amount} Ar à ${created.workerName}`, req.ip);
    broadcastDataChanged('salaries', 'created');
    res.status(201).json({ payment: created });
  } catch (err) {
    console.error('Salary payment error:', err);
    res.status(500).json({ error: 'Erreur lors de l\'enregistrement du paiement.' });
  }
});

// Chat Channels & Messages REST fallback / creation
app.post('/api/chat/channels', requireAuth, (req: AuthedRequest, res) => {
  try {
    const ch = req.body;
    const id = cleanString(ch.id, 80) || `team-${Date.now().toString(36)}`;
    const name = cleanString(ch.name, 100);
    if (!name) return res.status(400).json({ error: 'Le nom du salon est requis.' });

    const participantIds = Array.isArray(ch.participantIds)
      ? Array.from(new Set([...ch.participantIds, req.user!.id]))
      : [req.user!.id];

    db.prepare(`
      INSERT INTO chat_channels (
        id, name, description, is_direct_message, team_type, is_private,
        allowed_roles_json, encrypted, security_level, participant_ids_json, created_by, created_at
      ) VALUES (?, ?, ?, 0, ?, ?, ?, 1, ?, ?, ?, ?)
    `).run(
      id,
      name,
      cleanString(ch.description, 300) || null,
      cleanString(ch.teamType, 30) || 'custom',
      ch.isPrivate ? 1 : 0,
      ch.allowedRoles ? JSON.stringify(ch.allowedRoles) : null,
      ch.isPrivate ? 'restricted' : 'standard',
      ch.isPrivate ? JSON.stringify(participantIds) : null,
      req.user!.id,
      new Date().toISOString()
    );

    const created = rowToChannel(db.prepare('SELECT * FROM chat_channels WHERE id = ?').get(id));
    broadcastChannelCreated(created);
    res.status(201).json({ channel: created });
  } catch (err) {
    console.error('Create channel error:', err);
    res.status(500).json({ error: 'Erreur lors de la création du salon.' });
  }
});

app.post('/api/chat/messages', requireAuth, (req: AuthedRequest, res) => {
  try {
    const m = req.body;
    const channelId = cleanString(m.channelId, 120);
    if (!channelId || !canAccessChannel(req.user!, channelId)) {
      return res.status(403).json({ error: 'Accès refusé à ce salon.' });
    }

    const now = new Date();
    const id = cleanString(m.id, 80) || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    db.prepare(`
      INSERT OR IGNORE INTO chat_messages (
        id, channel_id, sender_id, sender_name, sender_role, sender_avatar,
        timestamp, date, time, type, text, file_url, file_name, file_size, file_type,
        audio_duration, audio_waveform_json, call_info_json, location_json, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      channelId,
      req.user!.id,
      req.user!.name,
      req.user!.role,
      req.user!.photoUrl || null,
      now.toISOString(),
      now.toISOString().split('T')[0],
      now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      cleanString(m.type, 20) || 'text',
      m.text ? cleanString(m.text, 5000) : null,
      m.fileUrl || null,
      m.fileName ? cleanString(m.fileName, 255) : null,
      m.fileSize ?? null,
      m.fileType ? cleanString(m.fileType, 120) : null,
      m.audioDuration ?? null,
      m.audioWaveform ? JSON.stringify(m.audioWaveform) : null,
      m.callInfo ? JSON.stringify(m.callInfo) : null,
      m.location ? JSON.stringify(m.location) : null,
      'delivered'
    );

    const saved = rowToChatMessage(db.prepare('SELECT * FROM chat_messages WHERE id = ?').get(id));
    broadcastChatMessage(saved);
    res.status(201).json({ message: saved });
  } catch (err) {
    console.error('Send message error:', err);
    res.status(500).json({ error: 'Erreur lors de l\'envoi du message.' });
  }
});

// Documents Management (Upload, List, Download, Delete)
app.post('/api/documents', requireAuth, (req: AuthedRequest, res) => {
  try {
    const title = cleanString(req.body.title, 200);
    const category = cleanString(req.body.category, 40) || 'autre';
    const fileName = path.basename(cleanString(req.body.fileName, 200) || 'document.bin');
    const mimeType = cleanString(req.body.mimeType, 120) || 'application/octet-stream';
    const contentBase64 = typeof req.body.contentBase64 === 'string' ? req.body.contentBase64 : '';
    const relatedEntityId = cleanString(req.body.relatedEntityId, 80);

    if (!title || !contentBase64) {
      return res.status(400).json({ error: 'Titre et contenu du fichier requis.' });
    }

    const base64Body = contentBase64.includes(',') ? contentBase64.split(',')[1] : contentBase64;
    const buffer = Buffer.from(base64Body, 'base64');
    if (buffer.length > 15 * 1024 * 1024) {
      return res.status(400).json({ error: 'Le fichier dépasse la taille maximale autorisée (15 Mo).' });
    }

    const id = `DOC-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
    const ext = path.extname(fileName).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10) || '.bin';
    const storageName = `${id}${ext}`;
    const destPath = safeResolvePath(UPLOADS_DIR, storageName);
    fs.writeFileSync(destPath, buffer);

    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO documents (
        id, title, category, file_name, mime_type, file_size, storage_name,
        uploaded_by, uploaded_by_id, related_entity_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      title,
      category,
      fileName,
      mimeType,
      buffer.length,
      storageName,
      req.user!.name,
      req.user!.id,
      relatedEntityId || null,
      now,
      now
    );

    const created = rowToDocument(db.prepare('SELECT * FROM documents WHERE id = ?').get(id));
    broadcastDataChanged('documents', 'created');
    res.status(201).json({ document: created });
  } catch (err) {
    console.error('Upload document error:', err);
    res.status(500).json({ error: 'Erreur lors du téléversement du document.' });
  }
});

app.get('/api/documents/:id/download', requireAuth, (req, res) => {
  try {
    const id = cleanString(req.params.id, 80);
    const row = db.prepare('SELECT * FROM documents WHERE id = ?').get(id) as any;
    if (!row) return res.status(404).json({ error: 'Document introuvable.' });

    const filePath = safeResolvePath(UPLOADS_DIR, row.storage_name);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Fichier physique absent sur le serveur.' });
    }

    res.setHeader('Content-Type', row.mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${row.file_name.replace(/"/g, '')}"`);
    res.sendFile(filePath);
  } catch (err) {
    console.error('Download document error:', err);
    res.status(500).json({ error: 'Erreur lors du téléchargement.' });
  }
});

app.delete('/api/documents/:id', requireAuth, (req: AuthedRequest, res) => {
  try {
    const id = cleanString(req.params.id, 80);
    const row = db.prepare('SELECT * FROM documents WHERE id = ?').get(id) as any;
    if (!row) return res.status(404).json({ error: 'Document introuvable.' });
    if (req.user!.role !== 'admin' && row.uploaded_by_id !== req.user!.id) {
      return res.status(403).json({ error: 'Vous ne pouvez supprimer que vos propres documents.' });
    }

    try {
      const filePath = safeResolvePath(UPLOADS_DIR, row.storage_name);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {
      // ignore missing physical file
    }

    db.prepare('DELETE FROM documents WHERE id = ?').run(id);
    broadcastDataChanged('documents', 'deleted');
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete document error:', err);
    res.status(500).json({ error: 'Erreur lors de la suppression.' });
  }
});

// WhatsApp Config & Logs
app.put('/api/whatsapp/config', requireAuth, requireRoles('admin', 'secretariat'), (req, res) => {
  const c = req.body;
  db.prepare(`
    UPDATE whatsapp_config SET
      enabled = ?, business_phone_number = ?, gateway_provider = ?, connected = ?,
      auto_send_pointage = ?, auto_send_incidents = ?, auto_send_missions = ?,
      auto_send_salary_payslip = ?, auto_send_invoice_reminders = ?, admin_alert_number = ?
    WHERE id = 1
  `).run(
    c.enabled ? 1 : 0,
    cleanString(c.businessPhoneNumber, 40),
    cleanString(c.gatewayProvider, 30) || 'web_bridge',
    c.connected ? 1 : 0,
    c.autoSendPointage ? 1 : 0,
    c.autoSendIncidents ? 1 : 0,
    c.autoSendMissions ? 1 : 0,
    c.autoSendSalaryPayslip ? 1 : 0,
    c.autoSendInvoiceReminders ? 1 : 0,
    cleanString(c.adminAlertNumber, 40) || null
  );
  broadcastDataChanged('whatsapp', 'updated');
  res.json({ config: rowToWhatsAppConfig(db.prepare('SELECT * FROM whatsapp_config WHERE id = 1').get()) });
});

app.post('/api/whatsapp/logs', requireAuth, (req, res) => {
  const l = req.body;
  const now = new Date();
  const id = `WA-${Date.now().toString(36).toUpperCase()}`;
  db.prepare(`
    INSERT INTO whatsapp_logs (id, timestamp, date, time, recipient_name, recipient_phone, category, message_preview, status, direct_link_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    now.toISOString(),
    now.toISOString().split('T')[0],
    now.toTimeString().split(' ')[0],
    cleanString(l.recipientName, 120),
    cleanString(l.recipientPhone, 40),
    cleanString(l.category, 30) || 'discussion',
    cleanString(l.messagePreview, 250),
    'envoye',
    cleanString(l.directLinkUrl, 2000)
  );
  const created = rowToWhatsAppLog(db.prepare('SELECT * FROM whatsapp_logs WHERE id = ?').get(id));
  broadcastDataChanged('whatsapp', 'logged');
  res.status(201).json({ log: created });
});

app.post('/api/whatsapp/cloud-send', requireAuth, async (req, res) => {
  const token = process.env.WHATSAPP_CLOUD_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) {
    return res.status(501).json({
      error: 'WhatsApp Business Cloud API non configurée (WHATSAPP_CLOUD_TOKEN et WHATSAPP_PHONE_NUMBER_ID requis). Utilisez le lien direct wa.me.',
    });
  }
  const to = cleanString(req.body.to, 30).replace(/[^\d]/g, '');
  const message = cleanString(req.body.message, 4000);
  if (!to || !message) {
    return res.status(400).json({ error: 'Numéro et message requis.' });
  }
  try {
    const resp = await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: { body: message },
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      return res.status(resp.status).json({ error: data?.error?.message || 'Échec WhatsApp Cloud API.' });
    }
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Erreur réseau WhatsApp Cloud API.' });
  }
});

// Admin Backup Import & Reset
app.post('/api/data/import', requireAuth, requireRoles('admin'), (req, res) => {
  try {
    const { clients = [], invoices = [], quotes = [], transactions = [], capital = 0 } = req.body;
    const run = db.transaction(() => {
      db.prepare('DELETE FROM clients').run();
      db.prepare('DELETE FROM invoices').run();
      db.prepare('DELETE FROM quotes').run();
      db.prepare('DELETE FROM transactions').run();

      const insC = db.prepare('INSERT INTO clients (id, name, company_name, email, phone, address, siret, vat_number, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
      for (const c of clients) {
        insC.run(c.id, c.name, c.companyName || null, c.email || '', c.phone || null, c.address || '', c.siret || null, c.vatNumber || null, new Date().toISOString());
      }

      const insI = db.prepare('INSERT INTO invoices (id, client_id, client_name, issue_date, issue_time, issue_date_time, due_date, items_json, total_ht, total_ttc, total_vat, status, archived, notes, history_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
      for (const i of invoices) {
        insI.run(i.id, i.clientId, i.clientName, i.issueDate, i.issueTime || null, i.issueDateTime || null, i.dueDate, JSON.stringify(i.items || []), i.totalHT || 0, i.totalTTC || 0, i.totalVAT || 0, i.status || 'pending', i.archived ? 1 : 0, i.notes || null, i.history ? JSON.stringify(i.history) : null);
      }

      const insQ = db.prepare('INSERT INTO quotes (id, client_id, client_name, issue_date, issue_time, issue_date_time, valid_until, items_json, total_ht, total_ttc, total_vat, status, archived, notes, history_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
      for (const q of quotes) {
        insQ.run(q.id, q.clientId, q.clientName, q.issueDate, q.issueTime || null, q.issueDateTime || null, q.validUntil, JSON.stringify(q.items || []), q.totalHT || 0, q.totalTTC || 0, q.totalVAT || 0, q.status || 'draft', q.archived ? 1 : 0, q.notes || null, q.history ? JSON.stringify(q.history) : null);
      }

      const insT = db.prepare('INSERT INTO transactions (id, date, type, category, description, amount_ht, amount_ttc, vat_amount, invoice_id, need_id, payment_method, receipt_ref) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
      for (const t of transactions) {
        insT.run(t.id, t.date, t.type, t.category, t.description, t.amountHT || 0, t.amountTTC || 0, t.vatAmount || 0, t.invoiceId || null, t.needId || null, t.paymentMethod || 'especes', t.receiptRef || null);
      }

      db.prepare('UPDATE company_settings SET capital = ? WHERE id = 1').run(Number(capital) || 0);
    });
    run();
    broadcastDataChanged('all', 'imported');
    res.json({ ok: true });
  } catch (err) {
    console.error('Import error:', err);
    res.status(500).json({ error: 'Erreur lors de l\'importation.' });
  }
});

app.post('/api/data/reset', requireAuth, requireRoles('admin'), (_req, res) => {
  db.transaction(() => {
    db.prepare('DELETE FROM clients').run();
    db.prepare('DELETE FROM invoices').run();
    db.prepare('DELETE FROM quotes').run();
    db.prepare('DELETE FROM transactions').run();
    db.prepare('UPDATE company_settings SET capital = 0 WHERE id = 1').run();
  })();
  broadcastDataChanged('all', 'reset');
  res.json({ ok: true });
});

async function startServer() {
  const server = http.createServer(app);
  createWebSocketServer(server);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Krukov Tek Server] Running on http://localhost:${PORT}`);
  });
}

startServer();
