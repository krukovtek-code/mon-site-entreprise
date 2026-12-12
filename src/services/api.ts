import type {
  AccessLog,
  ChatChannel,
  ChatMessage,
  Client,
  CompanySettings,
  DailyFieldReport,
  DocumentRecord,
  Invoice,
  MissionOrder,
  MonthlyWageConfig,
  Quote,
  SiteIncidentReport,
  TimePunch,
  Transaction,
  UserAccount,
  WhatsAppConfig,
  WhatsAppMessageLog,
  WorkerSalaryPayment,
} from '../types';

let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

export class ApiError extends Error {
  status: number;
  needsSetup?: boolean;
  constructor(message: string, status: number, needsSetup?: boolean) {
    super(message);
    this.status = status;
    this.needsSetup = needsSetup;
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (memoryAuthToken) {
    headers['Authorization'] = `Bearer ${memoryAuthToken}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    let errMsg = `Erreur serveur (${res.status})`;
    let needsSetup: boolean | undefined;
    try {
      const errData = await res.json();
      if (errData && typeof errData.error === 'string') {
        errMsg = errData.error;
      }
      if (errData && typeof errData.needsSetup === 'boolean') {
        needsSetup = errData.needsSetup;
      }
    } catch {
      // ignore json parse error
    }
    throw new ApiError(errMsg, res.status, needsSetup);
  }

  return res.json() as Promise<T>;
}

export interface AuthStatusResponse {
  needsSetup: boolean;
  authenticated: boolean;
  user: UserAccount | null;
  token?: string;
}

export interface BootstrapResponse {
  settings: CompanySettings;
  capital: number;
  userAccounts: UserAccount[];
  clients: Client[];
  invoices: Invoice[];
  quotes: Quote[];
  transactions: Transaction[];
  missionOrders: MissionOrder[];
  dailyReports: DailyFieldReport[];
  siteIncidents: SiteIncidentReport[];
  timePunches: TimePunch[];
  salaryPayments: WorkerSalaryPayment[];
  wageConfigs: MonthlyWageConfig[];
  accessLogs: AccessLog[];
  chatChannels: ChatChannel[];
  chatMessages: ChatMessage[];
  documents: DocumentRecord[];
  whatsappConfig: WhatsAppConfig;
  whatsappLogs: WhatsAppMessageLog[];
  onlineUserIds: string[];
}

export const api = {
  // Auth
  async getAuthStatus(): Promise<AuthStatusResponse> {
    const data = await request<AuthStatusResponse>('/api/auth/status');
    if (data.token) setAuthToken(data.token);
    return data;
  },

  async setupAdmin(payload: {
    username: string;
    password: string;
    name: string;
    email?: string;
    phone?: string;
  }): Promise<{ user: UserAccount; token: string }> {
    const data = await request<{ user: UserAccount; token: string }>('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(data.token);
    return data;
  },

  async login(username: string, password: string): Promise<{ user: UserAccount; token: string }> {
    const data = await request<{ user: UserAccount; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setAuthToken(data.token);
    return data;
  },

  async logout(): Promise<void> {
    try {
      await request('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
    }
  },

  async updateMyProfile(payload: {
    name?: string;
    phone?: string;
    email?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    password?: string;
  }): Promise<{ user: UserAccount }> {
    return request<{ user: UserAccount }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  // Public Borne de Pointage Terminal
  async getTerminalRoster(): Promise<{
    companyName: string;
    workers: { id: string; name: string; role: string; matricule: string; active: boolean }[];
  }> {
    return request('/api/terminal/roster');
  },

  async submitTerminalPunch(payload: {
    workerId: string;
    pin?: string;
    type: 'arrivee' | 'depart' | 'chantier';
    siteLocation: string;
    taskNote?: string;
    gpsLatitude?: number;
    gpsLongitude?: number;
    gpsAccuracy?: number;
    gpsAddress?: string;
    scanMethod?: 'qr_badge' | 'pin_manuel';
  }): Promise<{ punch: TimePunch }> {
    return request('/api/terminal/punch', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Bootstrap
  async getBootstrap(): Promise<BootstrapResponse> {
    return request<BootstrapResponse>('/api/bootstrap');
  },

  // Settings & Capital
  async saveSettings(settings: CompanySettings, capital?: number): Promise<{ settings: CompanySettings }> {
    return request('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({ settings, capital }),
    });
  },

  // Users
  async createUser(user: Partial<UserAccount>): Promise<{ user: UserAccount }> {
    return request('/api/users', {
      method: 'POST',
      body: JSON.stringify(user),
    });
  },

  async updateUser(id: string, user: Partial<UserAccount>): Promise<{ user: UserAccount }> {
    return request(`/api/users/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(user),
    });
  },

  async toggleUserActive(id: string): Promise<{ user: UserAccount }> {
    return request(`/api/users/${encodeURIComponent(id)}/toggle`, {
      method: 'PATCH',
    });
  },

  async deleteUser(id: string): Promise<void> {
    await request(`/api/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  // Clients
  async createClient(client: Client): Promise<{ client: Client }> {
    return request('/api/clients', {
      method: 'POST',
      body: JSON.stringify(client),
    });
  },

  async updateClient(client: Client): Promise<{ client: Client }> {
    return request(`/api/clients/${encodeURIComponent(client.id)}`, {
      method: 'PUT',
      body: JSON.stringify(client),
    });
  },

  // Invoices
  async createInvoice(invoice: Invoice): Promise<{ invoice: Invoice }> {
    return request('/api/invoices', {
      method: 'POST',
      body: JSON.stringify(invoice),
    });
  },

  async updateInvoice(invoice: Invoice): Promise<{ invoice: Invoice }> {
    return request(`/api/invoices/${encodeURIComponent(invoice.id)}`, {
      method: 'PUT',
      body: JSON.stringify(invoice),
    });
  },

  // Quotes
  async createQuote(quote: Quote): Promise<{ quote: Quote }> {
    return request('/api/quotes', {
      method: 'POST',
      body: JSON.stringify(quote),
    });
  },

  async updateQuote(quote: Quote): Promise<{ quote: Quote }> {
    return request(`/api/quotes/${encodeURIComponent(quote.id)}`, {
      method: 'PUT',
      body: JSON.stringify(quote),
    });
  },

  // Transactions
  async createTransaction(tx: Transaction): Promise<{ transaction: Transaction }> {
    return request('/api/transactions', {
      method: 'POST',
      body: JSON.stringify(tx),
    });
  },

  async deleteTransaction(id: string): Promise<void> {
    await request(`/api/transactions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  // Missions
  async createMission(mission: MissionOrder): Promise<{ mission: MissionOrder }> {
    return request('/api/missions', {
      method: 'POST',
      body: JSON.stringify(mission),
    });
  },

  async updateMissionStatus(id: string, status: MissionOrder['status']): Promise<{ mission: MissionOrder }> {
    return request(`/api/missions/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  // Field Reports & Incidents
  async createDailyReport(report: DailyFieldReport): Promise<{ report: DailyFieldReport }> {
    return request('/api/reports', {
      method: 'POST',
      body: JSON.stringify(report),
    });
  },

  async createIncident(incident: SiteIncidentReport): Promise<{ incident: SiteIncidentReport }> {
    return request('/api/incidents', {
      method: 'POST',
      body: JSON.stringify(incident),
    });
  },

  async updateIncidentStatus(
    id: string,
    status: 'en_cours' | 'resolu',
    resolutionNotes?: string
  ): Promise<{ incident: SiteIncidentReport }> {
    return request(`/api/incidents/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, resolutionNotes }),
    });
  },

  // Time Punches
  async createPunch(punch: TimePunch): Promise<{ punch: TimePunch }> {
    return request('/api/punches', {
      method: 'POST',
      body: JSON.stringify(punch),
    });
  },

  // Wages & Salary Payments
  async saveWageConfig(config: MonthlyWageConfig): Promise<void> {
    await request('/api/wage-config', {
      method: 'PUT',
      body: JSON.stringify(config),
    });
  },

  async createSalaryPayment(payment: WorkerSalaryPayment): Promise<{ payment: WorkerSalaryPayment }> {
    return request('/api/salary-payments', {
      method: 'POST',
      body: JSON.stringify(payment),
    });
  },

  // Chat
  async createChannel(channel: Partial<ChatChannel>): Promise<{ channel: ChatChannel }> {
    return request('/api/chat/channels', {
      method: 'POST',
      body: JSON.stringify(channel),
    });
  },

  async sendChatMessage(message: Partial<ChatMessage>): Promise<{ message: ChatMessage }> {
    return request('/api/chat/messages', {
      method: 'POST',
      body: JSON.stringify(message),
    });
  },

  // Documents
  async uploadDocument(payload: {
    title: string;
    category: DocumentRecord['category'];
    fileName: string;
    mimeType: string;
    contentBase64: string;
    relatedEntityId?: string;
  }): Promise<{ document: DocumentRecord }> {
    return request('/api/documents', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async downloadDocumentBlob(doc: DocumentRecord): Promise<void> {
    const headers: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest',
    };
    if (memoryAuthToken) {
      headers['Authorization'] = `Bearer ${memoryAuthToken}`;
    }
    const res = await fetch(`/api/documents/${encodeURIComponent(doc.id)}/download`, {
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      throw new ApiError('Impossible de télécharger ce document.', res.status);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  async deleteDocument(id: string): Promise<void> {
    await request(`/api/documents/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  // WhatsApp
  async updateWhatsAppConfig(config: WhatsAppConfig): Promise<{ config: WhatsAppConfig }> {
    return request('/api/whatsapp/config', {
      method: 'PUT',
      body: JSON.stringify(config),
    });
  },

  async logWhatsAppMessage(payload: {
    recipientName: string;
    recipientPhone: string;
    category: WhatsAppMessageLog['category'];
    messagePreview: string;
    directLinkUrl: string;
  }): Promise<{ log: WhatsAppMessageLog }> {
    return request('/api/whatsapp/logs', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async sendWhatsAppCloud(to: string, message: string): Promise<{ ok: boolean; data?: unknown }> {
    return request('/api/whatsapp/cloud-send', {
      method: 'POST',
      body: JSON.stringify({ to, message }),
    });
  },

  // Data Admin
  async importData(payload: {
    clients: Client[];
    invoices: Invoice[];
    quotes: Quote[];
    transactions: Transaction[];
    capital: number;
  }): Promise<void> {
    await request('/api/data/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async resetData(): Promise<void> {
    await request('/api/data/reset', {
      method: 'POST',
    });
  },
};
