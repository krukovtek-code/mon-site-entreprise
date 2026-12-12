import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  CompanySettings,
  Client,
  Invoice,
  Quote,
  Transaction,
  Worker,
  TimePunch,
  UserAccount,
  AccessLog,
  MissionOrder,
  UserRole,
  DailyFieldReport,
  SiteIncidentReport,
  AutoArchiveResult,
  WorkerSalaryPayment,
  ChatMessage,
  ChatChannel,
  MonthlyWageConfig,
  DocumentRecord,
  WhatsAppConfig,
  WhatsAppMessageLog,
} from './types';
import { isOlderThanYears, getArchiveCutoffDate } from './utils';
import { api, ApiError, setAuthToken } from './services/api';
import { DEFAULT_WHATSAPP_CONFIG } from './services/whatsappService';
import { useRealtimeComms } from './hooks/useRealtimeComms';
import {
  Activity,
  Users,
  FileText,
  FileSpreadsheet,
  Landmark,
  Settings as SettingsIcon,
  LogOut,
  Clock,
  Eye,
  EyeOff,
  Lock,
  User as UserIcon,
  Shield,
  Briefcase,
  FileCheck,
  MessageSquare,
  DollarSign,
  Menu,
  X,
  ChevronRight,
  FolderOpen,
  ArrowLeft,
  Wifi,
  WifiOff,
  UserCog,
} from 'lucide-react';

// Subcomponents
import Dashboard from './components/Dashboard';
import Invoices from './components/Invoices';
import Quotes from './components/Quotes';
import Clients from './components/Clients';
import Transactions from './components/Transactions';
import Settings from './components/Settings';
import WorkersTimeTracking from './components/WorkersTimeTracking';
import UserAccountsManagement from './components/UserAccountsManagement';
import MissionsAndBadges from './components/MissionsAndBadges';
import FieldReportsAndIncidents from './components/FieldReportsAndIncidents';
import TeamWageLedger from './components/TeamWageLedger';
import TeamChatPlatform from './components/TeamChatPlatform';
import FloatingChatWidget from './components/FloatingChatWidget';
import ChatNotificationToast from './components/ChatNotificationToast';
import WhatsAppSyncHub from './components/WhatsAppSyncHub';
import DocumentsManager from './components/DocumentsManager';
import IncomingCallModal from './components/IncomingCallModal';
import MyProfileModal from './components/MyProfileModal';
import Logo from './components/Logo';

const DEFAULT_SETTINGS: CompanySettings = {
  siret: '',
  vatNumber: '',
  nif: '401 86 122 96',
  stat: '63122 12 2024 0 01200',
  address: 'Lot 0704b41BIS ANTSEVA ANTSIRABE',
  ownerName: 'TSINJO Anderson',
  companyName: 'Krukov Tek Antsirabe',
  email: 'contact@krukovtek.mg',
  phone: '033 51 848 75',
  legalStatus: 'micro-entreprise',
  activityType: 'service',
  vatRegime: 'non-assujetti',
  taxSystem: 'standard',
};

export default function App() {
  // Auth & Boot state
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [authCheckError, setAuthCheckError] = useState('');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Setup Admin form state (first-run bootstrap)
  const [setupUsername, setSetupUsername] = useState('');
  const [setupName, setSetupName] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPhone, setSetupPhone] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupError, setSetupError] = useState('');
  const [isSettingUp, setIsSettingUp] = useState(false);

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Standalone Worker Quick Punch Terminal Mode View
  const [isWorkerTerminalMode, setIsWorkerTerminalMode] = useState(false);
  const [terminalWorkers, setTerminalWorkers] = useState<Worker[]>([]);
  const [terminalPunches, setTerminalPunches] = useState<TimePunch[]>([]);
  const [terminalCompanyName, setTerminalCompanyName] = useState('Krukov Tek Antsirabe');

  // Database State (hydrated from SQLite via /api/bootstrap)
  const [settings, setSettings] = useState<CompanySettings>(DEFAULT_SETTINGS);
  const [capital, setCapital] = useState<number>(0);
  const [userAccounts, setUserAccounts] = useState<UserAccount[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [missionOrders, setMissionOrders] = useState<MissionOrder[]>([]);
  const [dailyReports, setDailyReports] = useState<DailyFieldReport[]>([]);
  const [siteIncidents, setSiteIncidents] = useState<SiteIncidentReport[]>([]);
  const [timePunches, setTimePunches] = useState<TimePunch[]>([]);
  const [salaryPayments, setSalaryPayments] = useState<WorkerSalaryPayment[]>([]);
  const [wageConfigs, setWageConfigs] = useState<MonthlyWageConfig[]>([]);
  const [accessLogs, setAccessLogs] = useState<AccessLog[]>([]);
  const [chatChannels, setChatChannels] = useState<ChatChannel[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [whatsappConfig, setWhatsappConfig] = useState<WhatsAppConfig>(DEFAULT_WHATSAPP_CONFIG);
  const [whatsappLogs, setWhatsappLogs] = useState<WhatsAppMessageLog[]>([]);

  // Navigation & UI state
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  // Chat & Notifications state
  const [isFloatingChatOpen, setIsFloatingChatOpen] = useState(false);
  const [chatInitialChannelId, setChatInitialChannelId] = useState<string>('general');
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const [activeChatNotification, setActiveChatNotification] = useState<{
    message: ChatMessage;
    channelName: string;
  } | null>(null);

  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const floatingChatOpenRef = useRef(isFloatingChatOpen);
  floatingChatOpenRef.current = isFloatingChatOpen;
  const channelsRef = useRef<ChatChannel[]>(chatChannels);
  channelsRef.current = chatChannels;

  // Audio Chime notification
  const playNotificationChime = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.36);
    } catch {
      // ignore audio autoplay restriction
    }
  }, []);

  const verifyAuthStatus = useCallback(async () => {
    setAuthCheckError('');
    try {
      const status = await api.getAuthStatus();
      setNeedsSetup(status.needsSetup);
      if (status.authenticated && status.user) {
        setCurrentUser(status.user);
      } else {
        setCurrentUser(null);
      }
    } catch (err) {
      console.error('Erreur verification session:', err);
      setAuthCheckError('Connexion au serveur en cours de rétablissement. Veuillez réessayer.');
    } finally {
      setIsCheckingAuth(false);
    }
  }, []);

  // Load full application state from server database
  const loadBootstrapData = useCallback(async (silent = false) => {
    if (!silent) setIsLoadingData(true);
    try {
      const data = await api.getBootstrap();
      setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
      setCapital(data.capital ?? 0);
      setUserAccounts(data.userAccounts || []);
      setClients(data.clients || []);
      setInvoices(data.invoices || []);
      setQuotes(data.quotes || []);
      setTransactions(data.transactions || []);
      setMissionOrders(data.missionOrders || []);
      setDailyReports(data.dailyReports || []);
      setSiteIncidents(data.siteIncidents || []);
      setTimePunches(data.timePunches || []);
      setSalaryPayments(data.salaryPayments || []);
      setWageConfigs(data.wageConfigs || []);
      setAccessLogs(data.accessLogs || []);
      setChatChannels(data.chatChannels || []);
      setChatMessages(data.chatMessages || []);
      setDocuments(data.documents || []);
      setWhatsappConfig(data.whatsappConfig || DEFAULT_WHATSAPP_CONFIG);
      setWhatsappLogs(data.whatsappLogs || []);
    } catch (err) {
      console.error('Erreur chargement bootstrap:', err);
      if (err instanceof ApiError && err.status === 401) {
        setAuthToken(null);
        setCurrentUser(null);
        await verifyAuthStatus();
      }
    } finally {
      if (!silent) setIsLoadingData(false);
    }
  }, [verifyAuthStatus]);

  // Check initial authentication status on mount
  useEffect(() => {
    void verifyAuthStatus();
  }, [verifyAuthStatus]);

  // Fetch bootstrap data on login
  useEffect(() => {
    if (currentUser?.id) {
      void loadBootstrapData(false);
    }
  }, [currentUser?.id, loadBootstrapData]);

  // Adjust initial active tab based on user role when currentUser logs in
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role === 'admin') {
      setActiveTab('dashboard');
    } else if (currentUser.role === 'secretariat') {
      setActiveTab('invoices');
    } else if (currentUser.role === 'chef_equipe') {
      setActiveTab('quotes');
    } else if (currentUser.role === 'equipe_terrain') {
      setActiveTab('reports');
    } else {
      setActiveTab('pointage');
    }
  }, [currentUser?.id]);

  // Load Terminal Roster when entering standalone Borne de Pointage while logged out
  useEffect(() => {
    if (!isWorkerTerminalMode || currentUser) return;
    (async () => {
      try {
        const res = await api.getTerminalRoster();
        setTerminalCompanyName(res.companyName || 'Krukov Tek Antsirabe');
        setTerminalWorkers(
          res.workers.map((w) => ({
            id: w.id,
            name: w.name,
            role: w.role,
            pinCode: '',
            active: w.active,
            joinedDate: new Date().toISOString().split('T')[0],
          }))
        );
      } catch (err) {
        console.error('Erreur chargement borne pointage:', err);
      }
    })();
  }, [isWorkerTerminalMode, currentUser]);

  // Real-time WebSocket & WebRTC Sync
  const refreshDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleWsMessageReceived = useCallback(
    (msg: ChatMessage) => {
      setChatMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });

      if (currentUser && msg.senderId !== currentUser.id) {
        if (!floatingChatOpenRef.current && activeTabRef.current !== 'chat') {
          setUnreadChatCount((prev) => prev + 1);
          playNotificationChime();
          const ch = channelsRef.current.find((c) => c.id === msg.channelId);
          const channelName = ch ? ch.name : msg.channelId.startsWith('dm_') ? 'Message Privé' : `# ${msg.channelId}`;
          setActiveChatNotification({ message: msg, channelName });
        }
      }
    },
    [currentUser, playNotificationChime]
  );

  const handleWsChannelCreated = useCallback((channel: ChatChannel) => {
    setChatChannels((prev) => {
      if (prev.some((c) => c.id === channel.id)) return prev;
      return [...prev, channel];
    });
  }, []);

  const handleWsDataChanged = useCallback(
    (entity: string) => {
      if (entity === 'chat_message' || entity === 'chat_channel') return;
      if (refreshDebounceRef.current) clearTimeout(refreshDebounceRef.current);
      refreshDebounceRef.current = setTimeout(() => {
        void loadBootstrapData(true);
      }, 350);
    },
    [loadBootstrapData]
  );

  const {
    wsStatus,
    onlineUserIds,
    activeCall,
    incomingCall,
    localStream,
    remoteStream,
    startCall,
    acceptIncomingCall,
    rejectIncomingCall,
    endCall,
    toggleMute,
    toggleSpeaker,
    toggleVideo,
  } = useRealtimeComms({
    currentUser,
    onMessageReceived: handleWsMessageReceived,
    onChannelCreated: handleWsChannelCreated,
    onDataChanged: handleWsDataChanged,
  });

  // Close drawer on Escape key and lock body scroll when open
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isDrawerOpen) {
        setIsDrawerOpen(false);
      }
    };
    if (isDrawerOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDrawerOpen]);

  // First-Run Admin Setup Submit
  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError('');
    if (!setupUsername.trim() || !setupName.trim() || setupPassword.length < 6) {
      setSetupError('Veuillez saisir un identifiant, un nom complet et un mot de passe (min. 6 caractères).');
      return;
    }
    setIsSettingUp(true);
    try {
      const res = await api.setupAdmin({
        username: setupUsername.trim(),
        password: setupPassword,
        name: setupName.trim(),
        email: setupEmail.trim() || undefined,
        phone: setupPhone.trim() || undefined,
      });
      setNeedsSetup(false);
      setCurrentUser(res.user);
    } catch (err) {
      setSetupError(err instanceof Error ? err.message : 'Erreur lors de la création du compte administrateur.');
    } finally {
      setIsSettingUp(false);
    }
  };

  // Multi-Role Login Submit
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError('');
    try {
      const res = await api.login(username.trim(), password);
      setCurrentUser(res.user);
      setPassword('');
    } catch (err) {
      if (err instanceof ApiError && err.needsSetup) {
        setNeedsSetup(true);
        setLoginError('');
        return;
      }
      setLoginError(err instanceof Error ? err.message : 'Identifiant ou mot de passe incorrect.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    endCall();
    await api.logout();
    setCurrentUser(null);
    setIsWorkerTerminalMode(false);
    setUserAccounts([]);
    setClients([]);
    setInvoices([]);
    setQuotes([]);
    setTransactions([]);
    setMissionOrders([]);
    setDailyReports([]);
    setSiteIncidents([]);
    setTimePunches([]);
    setSalaryPayments([]);
    setWageConfigs([]);
    setAccessLogs([]);
    setChatChannels([]);
    setChatMessages([]);
    setDocuments([]);
  };

  // Derive active workers roster from userAccounts for authenticated Time Tracking
  const workersRoster: Worker[] = userAccounts.map((u) => ({
    id: u.id,
    name: u.name,
    role: u.qualification || u.role,
    pinCode: '',
    phone: u.phone,
    active: u.active,
    joinedDate: u.createdDate || new Date().toISOString().split('T')[0],
  }));

  // CRUD Handlers backed by SQLite REST API
  const handleSaveSettings = async (newSettings: CompanySettings) => {
    const res = await api.saveSettings(newSettings, capital);
    setSettings({ ...DEFAULT_SETTINGS, ...res.settings });
  };

  const handleSaveCapital = async (val: number) => {
    setCapital(val);
    await api.saveSettings(settings, val);
  };

  const handleAddClient = async (client: Client) => {
    const res = await api.createClient(client);
    setClients((prev) => [res.client, ...prev.filter((c) => c.id !== res.client.id)]);
  };

  const handleUpdateClient = async (client: Client) => {
    const res = await api.updateClient(client);
    setClients((prev) => prev.map((c) => (c.id === res.client.id ? res.client : c)));
  };

  const handleAddInvoice = async (invoice: Invoice) => {
    const res = await api.createInvoice(invoice);
    setInvoices((prev) => [res.invoice, ...prev.filter((i) => i.id !== res.invoice.id)]);
  };

  const handleUpdateInvoice = async (invoice: Invoice) => {
    const res = await api.updateInvoice(invoice);
    setInvoices((prev) => prev.map((i) => (i.id === res.invoice.id ? res.invoice : i)));
  };

  const handleAddQuote = async (quote: Quote) => {
    const res = await api.createQuote(quote);
    setQuotes((prev) => [res.quote, ...prev.filter((q) => q.id !== res.quote.id)]);
  };

  const handleUpdateQuote = async (quote: Quote) => {
    const res = await api.updateQuote(quote);
    setQuotes((prev) => prev.map((q) => (q.id === res.quote.id ? res.quote : q)));
  };

  const handleAddTransaction = async (transaction: Transaction) => {
    const res = await api.createTransaction(transaction);
    setTransactions((prev) => [res.transaction, ...prev.filter((t) => t.id !== res.transaction.id)]);
  };

  const handleDeleteTransaction = async (txId: string) => {
    await api.deleteTransaction(txId);
    setTransactions((prev) => prev.filter((t) => t.id !== txId));
  };

  const handleTriggerPaymentLogged = async (invoice: Invoice, paymentMethod: string) => {
    const tx: Transaction = {
      id: `TX-${Date.now().toString().slice(-6)}`,
      date: new Date().toISOString().split('T')[0],
      type: 'recette',
      category: 'service',
      description: `Paiement Facture ${invoice.id}`,
      amountHT: invoice.totalHT,
      amountTTC: invoice.totalTTC,
      vatAmount: invoice.totalVAT,
      invoiceId: invoice.id,
      paymentMethod: paymentMethod as Transaction['paymentMethod'],
      receiptRef: `FAC-${invoice.id}`,
    };
    await handleAddTransaction(tx);
  };

  const handleAddMissionOrder = async (order: MissionOrder) => {
    const res = await api.createMission(order);
    setMissionOrders((prev) => [res.mission, ...prev.filter((m) => m.id !== res.mission.id)]);
  };

  const handleUpdateMissionOrderStatus = async (orderId: string, status: 'en_cours' | 'cloture' | 'annule') => {
    const res = await api.updateMissionStatus(orderId, status);
    setMissionOrders((prev) => prev.map((o) => (o.id === orderId ? res.mission : o)));
  };

  const handleAddDailyReport = async (report: DailyFieldReport) => {
    const res = await api.createDailyReport(report);
    setDailyReports((prev) => [res.report, ...prev.filter((r) => r.id !== res.report.id)]);
  };

  const handleAddSiteIncident = async (incident: SiteIncidentReport) => {
    const res = await api.createIncident(incident);
    setSiteIncidents((prev) => [res.incident, ...prev.filter((i) => i.id !== res.incident.id)]);
  };

  const handleUpdateIncidentStatus = async (
    incidentId: string,
    status: 'en_cours' | 'resolu',
    resolutionNotes?: string
  ) => {
    const res = await api.updateIncidentStatus(incidentId, status, resolutionNotes);
    setSiteIncidents((prev) => prev.map((inc) => (inc.id === incidentId ? res.incident : inc)));
  };

  const handleAddPunch = async (punch: TimePunch) => {
    const res = await api.createPunch(punch);
    setTimePunches((prev) => [res.punch, ...prev.filter((p) => p.id !== res.punch.id)]);
  };

  const handleAddUserAccount = async (account: UserAccount) => {
    const res = await api.createUser(account);
    setUserAccounts((prev) => [res.user, ...prev.filter((u) => u.id !== res.user.id)]);
  };

  const handleUpdateUserAccount = async (account: UserAccount) => {
    const res = await api.updateUser(account.id, account);
    setUserAccounts((prev) => prev.map((u) => (u.id === res.user.id ? res.user : u)));
    if (currentUser && currentUser.id === res.user.id) {
      setCurrentUser(res.user);
    }
  };

  const handleToggleUserActive = async (userId: string) => {
    const res = await api.toggleUserActive(userId);
    setUserAccounts((prev) => prev.map((u) => (u.id === res.user.id ? res.user : u)));
  };

  const handleDeleteUserAccount = async (userId: string) => {
    await api.deleteUser(userId);
    setUserAccounts((prev) => prev.filter((u) => u.id !== userId));
  };

  const handleUpdateWorkerRate = async (
    userId: string,
    rates: {
      hourlyRate?: number;
      dailyRate?: number;
      rateType?: 'horaire' | 'journalier' | 'mensuel';
      monthlyBaseSalary?: number;
    }
  ) => {
    const existing = userAccounts.find((u) => u.id === userId);
    if (!existing) return;
    const res = await api.updateUser(userId, { ...existing, ...rates, password: '' });
    setUserAccounts((prev) => prev.map((u) => (u.id === res.user.id ? res.user : u)));
  };

  const handleAddSalaryPayment = async (payment: WorkerSalaryPayment) => {
    const res = await api.createSalaryPayment(payment);
    setSalaryPayments((prev) => [res.payment, ...prev.filter((p) => p.id !== res.payment.id)]);
  };

  const handleSaveWageConfig = async (cfg: MonthlyWageConfig) => {
    await api.saveWageConfig(cfg);
    setWageConfigs((prev) => {
      const idx = prev.findIndex((c) => c.monthKey === cfg.monthKey);
      if (idx >= 0) return prev.map((c, i) => (i === idx ? cfg : c));
      return [cfg, ...prev];
    });
  };

  const handleCreateChannel = async (channel: ChatChannel) => {
    const res = await api.createChannel(channel);
    setChatChannels((prev) => {
      if (prev.some((c) => c.id === res.channel.id)) return prev;
      return [...prev, res.channel];
    });
  };

  const handleSendChatMessage = async (msg: Partial<ChatMessage>) => {
    const res = await api.sendChatMessage(msg);
    setChatMessages((prev) => {
      if (prev.some((m) => m.id === res.message.id)) return prev;
      return [...prev, res.message];
    });
  };

  const handleSaveWhatsAppConfig = async (cfg: WhatsAppConfig) => {
    const res = await api.updateWhatsAppConfig(cfg);
    setWhatsappConfig(res.config);
  };

  const handleLogWhatsApp = async (payload: {
    recipientName: string;
    recipientPhone: string;
    category: WhatsAppMessageLog['category'];
    messagePreview: string;
    directLinkUrl: string;
  }) => {
    const res = await api.logWhatsAppMessage(payload);
    setWhatsappLogs((prev) => [res.log, ...prev]);
  };

  const handleImportData = async (data: {
    clients: Client[];
    invoices: Invoice[];
    quotes: Quote[];
    transactions: Transaction[];
    capital: number;
  }) => {
    await api.importData(data);
    await loadBootstrapData(true);
  };

  const handleResetAllData = async () => {
    await api.resetData();
    await loadBootstrapData(true);
  };

  const runAutoArchive = async (years: number = 2): Promise<AutoArchiveResult> => {
    const cutoff = getArchiveCutoffDate(years);
    const nowStr = new Date().toISOString();
    let invoicesArchivedCount = 0;
    let quotesArchivedCount = 0;

    for (const inv of invoices) {
      if (!inv.archived && isOlderThanYears(inv.issueDate, years)) {
        invoicesArchivedCount++;
        const historyEntry = {
          timestamp: nowStr,
          date: nowStr.split('T')[0],
          time: new Date().toLocaleTimeString('fr-FR'),
          action: 'auto_archive',
          note: `Archivage automatique (+${years} ans - émis le ${inv.issueDate})`,
          author: currentUser ? currentUser.name : 'Système',
        };
        await handleUpdateInvoice({
          ...inv,
          archived: true,
          history: [...(inv.history || []), historyEntry],
        });
      }
    }

    for (const q of quotes) {
      if (!q.archived && isOlderThanYears(q.issueDate, years)) {
        quotesArchivedCount++;
        const historyEntry = {
          timestamp: nowStr,
          date: nowStr.split('T')[0],
          time: new Date().toLocaleTimeString('fr-FR'),
          action: 'auto_archive',
          note: `Archivage automatique (+${years} ans - émis le ${q.issueDate})`,
          author: currentUser ? currentUser.name : 'Système',
        };
        await handleUpdateQuote({
          ...q,
          archived: true,
          history: [...(q.history || []), historyEntry],
        });
      }
    }

    const updatedSettings: CompanySettings = {
      ...settings,
      lastAutoArchiveDate: nowStr,
    };
    await handleSaveSettings(updatedSettings);

    return {
      invoicesArchived: invoicesArchivedCount,
      quotesArchived: quotesArchivedCount,
      archivedInvoices: invoicesArchivedCount,
      archivedQuotes: quotesArchivedCount,
      totalInvoicesCount: invoices.length,
      totalQuotesCount: quotes.length,
      executionTimestamp: new Date().toLocaleTimeString('fr-FR'),
      cutoffDate: cutoff,
    };
  };

  const getRoleBadgeLabel = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return 'Directeur / Administrateur';
      case 'secretariat':
        return 'Secrétariat';
      case 'chef_equipe':
        return "Chef d'Équipe";
      case 'equipe_terrain':
        return 'Équipe Terrain';
      case 'employe':
        return 'Employé Atelier';
      case 'stagiaire':
        return 'Stagiaire';
      default:
        return role;
    }
  };

  const unresolvedIncidentsCount = siteIncidents.filter((i) => i.status !== 'resolu').length;

  // 1. Auth Check Splash
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center p-6 font-sans">
        <div className="text-center space-y-3">
          <Logo className="w-12 h-12 mx-auto text-stone-900" />
          <p className="text-xs font-mono text-stone-600">Initialisation de session sécurisée...</p>
        </div>
      </div>
    );
  }

  // 2. Standalone Borne de Pointage (when not logged in)
  if (isWorkerTerminalMode && !currentUser) {
    return (
      <div className="min-h-screen bg-stone-100 flex flex-col font-sans p-4 sm:p-6 text-left">
        <div className="max-w-4xl mx-auto w-full space-y-4">
          <div className="flex items-center justify-between bg-white border border-stone-200 p-3 rounded-lg shadow-xs">
            <div className="flex items-center gap-2">
              <Logo className="w-8 h-8" />
              <div>
                <span className="font-bold text-stone-900 text-xs">BORNE DE POINTAGE DU PERSONNEL</span>
                <p className="text-[10px] text-stone-500">{terminalCompanyName} — Prise de poste horodatée</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsWorkerTerminalMode(false)}
              className="px-3 py-1.5 bg-stone-800 text-white rounded text-xs font-bold hover:bg-stone-900 cursor-pointer flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Retour au Portail Login</span>
            </button>
          </div>

          <WorkersTimeTracking
            workers={terminalWorkers}
            timePunches={terminalPunches}
            onAddPunch={async (p) => {
              setTerminalPunches((prev) => [p, ...prev]);
            }}
            settings={{ ...DEFAULT_SETTINGS, companyName: terminalCompanyName }}
            isTerminalMode={true}
            onTerminalPunchSuccess={(punch) => {
              setTerminalPunches((prev) => [punch, ...prev]);
            }}
          />
        </div>
      </div>
    );
  }

  // 3. First-Run Initial Admin Bootstrap Screen
  if (needsSetup) {
    return (
      <div className="min-h-screen bg-stone-100 flex flex-col justify-center py-8 px-4 font-sans text-left">
        <div className="max-w-md w-full mx-auto bg-white border border-stone-200 p-6 sm:p-7 rounded-2xl shadow-lg space-y-5">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center">
              <Logo className="w-14 h-14 text-stone-900" />
            </div>
            <h1 className="text-xl font-black text-stone-900 tracking-tight">
              KRUKOV <span className="text-[#541515]">TEK</span>
            </h1>
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 font-mono">
              Configuration Initiale Administrateur
            </p>
            <p className="text-xs text-stone-600">
              Aucun compte administrateur détecté dans la base. Créez le premier compte Direction pour initialiser la plateforme.
            </p>
          </div>

          <form onSubmit={handleSetupSubmit} className="space-y-3">
            {setupError && (
              <div className="bg-rose-50 border border-rose-200 rounded-lg p-2.5 text-xs text-rose-800 font-semibold">
                {setupError}
              </div>
            )}

            <div>
              <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                Nom Complet *
              </label>
              <input
                type="text"
                required
                value={setupName}
                onChange={(e) => setSetupName(e.target.value)}
                placeholder="Ex: TSINJO Anderson"
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-[#541515]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                Identifiant de Connexion (Username) *
              </label>
              <input
                type="text"
                required
                value={setupUsername}
                onChange={(e) => setSetupUsername(e.target.value)}
                placeholder="Ex: admin"
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#541515]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Téléphone
                </label>
                <input
                  type="text"
                  value={setupPhone}
                  onChange={(e) => setSetupPhone(e.target.value)}
                  placeholder="034 00 000 00"
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#541515]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={setupEmail}
                  onChange={(e) => setSetupEmail(e.target.value)}
                  placeholder="direction@entreprise.mg"
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-[#541515]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                Mot de Passe Administrateur (min. 6 caractères) *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={setupPassword}
                onChange={(e) => setSetupPassword(e.target.value)}
                placeholder="Minimum 6 caractères"
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#541515]"
              />
            </div>

            <button
              type="submit"
              disabled={isSettingUp}
              className="w-full py-2.5 px-4 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Shield className="w-4 h-4 text-amber-400" />
              <span>{isSettingUp ? 'Création en cours...' : 'Créer le Compte Administrateur et Démarrer'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 4. Login Portal
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-stone-100 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8 font-sans text-left">
        <div className="max-w-md w-full mx-auto bg-white border border-stone-200 p-6 sm:p-7 rounded-2xl shadow-lg space-y-5">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center mb-1">
              <Logo className="w-16 h-16 text-stone-900" />
            </div>
            <h1 className="text-xl font-black text-gray-900 tracking-tight flex items-center justify-center gap-1.5">
              KRUKOV <span className="text-[#541515]">TEK</span>
            </h1>
            <p className="text-[10px] text-stone-500 font-bold tracking-wider uppercase font-mono">
              Portail Multi-Accès Sécurisé — Antsirabe
            </p>
            <p className="text-xs text-stone-600 leading-relaxed max-w-sm mx-auto">
              Connexion sécurisée par session serveur selon votre rôle : Direction, Secrétariat, Chef d'équipe, Terrain, Employé ou Stagiaire.
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-3.5">
            {authCheckError && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-xs text-amber-900 font-semibold flex items-center justify-between gap-2">
                <span>{authCheckError}</span>
                <button
                  type="button"
                  onClick={() => void verifyAuthStatus()}
                  className="px-2 py-1 bg-amber-900 text-white rounded text-[10px] font-bold cursor-pointer shrink-0"
                >
                  Actualiser
                </button>
              </div>
            )}
            {loginError && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-2.5 text-xs text-red-800 font-semibold">
                {loginError}
              </div>
            )}

            <div className="space-y-2.5">
              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Identifiant / Matricule / Email
                </label>
                <div className="relative rounded-lg">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <UserIcon className="h-4 w-4 text-stone-400" />
                  </div>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="block w-full pl-9 pr-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono font-medium focus:outline-none focus:ring-1 focus:ring-[#541515]"
                    placeholder="Identifiant ou matricule"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Mot de passe ou Code PIN
                </label>
                <div className="relative rounded-lg">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-4 w-4 text-stone-400" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="block w-full pl-9 pr-9 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-[#541515]"
                    placeholder="Mot de passe"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-stone-400 hover:text-stone-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-2.5 px-4 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
            >
              <Shield className="w-4 h-4 text-amber-400" />
              <span>{isLoggingIn ? 'Authentification...' : 'Se Connecter à mon Espace'}</span>
            </button>
          </form>

          <div className="pt-2 border-t border-stone-200 text-center">
            <button
              type="button"
              onClick={() => setIsWorkerTerminalMode(true)}
              className="w-full py-2 px-3 bg-stone-900 hover:bg-stone-950 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
            >
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>Borne Directe de Pointage Terrain (PIN / QR)</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 5. Role-Based Access Permissions
  const role = currentUser.role;
  const canAccessDashboard = role === 'admin';
  const canAccessInvoices = role === 'admin' || role === 'secretariat';
  const canAccessQuotes = role === 'admin' || role === 'secretariat' || role === 'chef_equipe';
  const canAccessClients = role === 'admin' || role === 'secretariat' || role === 'chef_equipe';
  const canAccessTransactions = role === 'admin';
  const canAccessMissions =
    role === 'admin' || role === 'secretariat' || role === 'chef_equipe' || role === 'equipe_terrain';
  const canAccessReports = true;
  const canAccessDocuments = true;
  const canAccessAccounts = role === 'admin';
  const canAccessSettings = role === 'admin';

  const visiblePunches =
    role === 'admin'
      ? timePunches
      : timePunches.filter(
          (p) => p.workerId === currentUser.id || p.workerName.toLowerCase() === currentUser.name.toLowerCase()
        );

  const visibleUserAccountsForBadges =
    role === 'admin' || role === 'secretariat'
      ? userAccounts
      : userAccounts.filter((u) => u.id === currentUser.id);

  return (
    <div className="min-h-screen bg-stone-50/50 flex flex-col font-sans text-stone-900 text-left">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 w-full bg-white border-b border-stone-200 px-3 sm:px-6 lg:px-8 shrink-0 print:hidden shadow-xs">
        <div className="flex h-14 items-center justify-between gap-2">
          {/* Left: Drawer Trigger + Brand Logo */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              className="p-2 -ml-1 text-stone-700 hover:bg-stone-100 rounded-lg transition xl:hidden relative cursor-pointer"
              title="Ouvrir le menu complet"
              aria-label="Ouvrir le menu"
            >
              <Menu className="w-5 h-5 text-stone-900" />
              {unresolvedIncidentsCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-600" />
              )}
            </button>

            <div className="shrink-0 flex items-center justify-center">
              <Logo className="w-8 h-8" />
            </div>
            <div>
              <span className="font-black text-stone-950 text-xs sm:text-sm tracking-tight flex items-center gap-1">
                KRUKOV <span className="text-[#541515]">TEK</span>
              </span>
              <span className="hidden sm:inline-block text-[9px] text-stone-500 font-mono">ANTSIRABE</span>
            </div>
          </div>

          {/* Desktop Navigation links */}
          <nav className="hidden xl:flex items-center gap-1 overflow-x-auto">
            {canAccessDashboard && (
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                  activeTab === 'dashboard'
                    ? 'bg-[#541515] text-white shadow-xs'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'
                }`}
              >
                Tableau de bord
              </button>
            )}

            {canAccessInvoices && (
              <button
                type="button"
                onClick={() => setActiveTab('invoices')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                  activeTab === 'invoices'
                    ? 'bg-[#541515] text-white shadow-xs'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'
                }`}
              >
                Factures
              </button>
            )}

            {canAccessQuotes && (
              <button
                type="button"
                onClick={() => setActiveTab('quotes')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                  activeTab === 'quotes'
                    ? 'bg-[#541515] text-white shadow-xs'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'
                }`}
              >
                Devis
              </button>
            )}

            {canAccessClients && (
              <button
                type="button"
                onClick={() => setActiveTab('clients')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                  activeTab === 'clients'
                    ? 'bg-[#541515] text-white shadow-xs'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'
                }`}
              >
                Clients
              </button>
            )}

            {canAccessTransactions && (
              <button
                type="button"
                onClick={() => setActiveTab('transactions')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                  activeTab === 'transactions'
                    ? 'bg-[#541515] text-white shadow-xs'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'
                }`}
              >
                Trésorerie
              </button>
            )}

            {canAccessMissions && (
              <button
                type="button"
                onClick={() => setActiveTab('missions')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                  activeTab === 'missions'
                    ? 'bg-[#541515] text-white shadow-xs'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'
                }`}
              >
                Missions
              </button>
            )}

            {canAccessReports && (
              <button
                type="button"
                onClick={() => setActiveTab('reports')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  activeTab === 'reports'
                    ? 'bg-[#541515] text-white shadow-xs'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'
                }`}
              >
                <span>Rapports</span>
                {unresolvedIncidentsCount > 0 && (
                  <span className="w-4 h-4 rounded-full bg-rose-600 text-white text-[9px] font-mono flex items-center justify-center font-bold">
                    {unresolvedIncidentsCount}
                  </span>
                )}
              </button>
            )}

            {canAccessDocuments && (
              <button
                type="button"
                onClick={() => setActiveTab('documents')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                  activeTab === 'documents'
                    ? 'bg-[#541515] text-white shadow-xs'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'
                }`}
              >
                Documents
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('pointage')}
              className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                activeTab === 'pointage'
                  ? 'bg-[#541515] text-white shadow-xs'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'
              }`}
            >
              Pointage
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('salaires')}
              className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                activeTab === 'salaires'
                  ? 'bg-[#541515] text-white shadow-xs'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>Salaires</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('chat');
                setUnreadChatCount(0);
              }}
              className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                activeTab === 'chat'
                  ? 'bg-[#541515] text-white shadow-xs'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Chat</span>
              {unreadChatCount > 0 && activeTab !== 'chat' && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[9px] font-mono">
                  {unreadChatCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('whatsapp')}
              className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                activeTab === 'whatsapp'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-emerald-800 hover:bg-emerald-50 hover:text-emerald-950'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              <span>WhatsApp</span>
            </button>

            {canAccessAccounts && (
              <button
                type="button"
                onClick={() => setActiveTab('accounts')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                  activeTab === 'accounts'
                    ? 'bg-[#541515] text-white shadow-xs'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'
                }`}
              >
                Comptes
              </button>
            )}

            {canAccessSettings && (
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                  activeTab === 'settings'
                    ? 'bg-[#541515] text-white shadow-xs'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'
                }`}
              >
                Paramètres
              </button>
            )}
          </nav>

          {/* Tablet Quick Tabs (md to xl) */}
          <div className="hidden md:flex xl:hidden items-center gap-1">
            {canAccessDashboard && (
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`px-2 py-1 text-xs font-bold rounded-lg transition whitespace-nowrap ${
                  activeTab === 'dashboard' ? 'bg-[#541515] text-white' : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                Accueil
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('pointage')}
              className={`px-2 py-1 text-xs font-bold rounded-lg transition whitespace-nowrap ${
                activeTab === 'pointage' ? 'bg-[#541515] text-white' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              Pointage
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('documents')}
              className={`px-2 py-1 text-xs font-bold rounded-lg transition whitespace-nowrap ${
                activeTab === 'documents' ? 'bg-[#541515] text-white' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              Documents
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('chat');
                setUnreadChatCount(0);
              }}
              className={`px-2 py-1 text-xs font-bold rounded-lg transition whitespace-nowrap ${
                activeTab === 'chat' ? 'bg-[#541515] text-white' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              Chat
            </button>
            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              className="px-2 py-1 text-xs font-bold rounded-lg text-[#541515] bg-[#541515]/10 hover:bg-[#541515]/20 flex items-center gap-1 cursor-pointer"
            >
              <Menu className="w-3.5 h-3.5" />
              <span>Plus...</span>
            </button>
          </div>

          {/* Right: Sync Badge + Profile + Logout */}
          <div className="flex items-center gap-2">
            <span
              className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                wsStatus === 'connected'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}
              title={wsStatus === 'connected' ? 'Synchronisation temps réel active' : 'Reconnexion en cours'}
            >
              {wsStatus === 'connected' ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              <span>{onlineUserIds.length}</span>
            </span>

            <div className="hidden lg:flex flex-col text-right">
              <span className="text-xs font-bold text-stone-900 leading-tight truncate max-w-[140px]">
                {currentUser.name}
              </span>
              <span className="text-[9px] text-[#541515] font-bold uppercase tracking-wider">
                {getRoleBadgeLabel(currentUser.role)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="cursor-pointer focus:outline-none"
              title="Mon Profil & Mot de passe"
            >
              {currentUser.photoUrl ? (
                <img
                  src={currentUser.photoUrl}
                  alt={currentUser.name}
                  className="h-8 w-8 rounded-lg object-cover border border-stone-300 shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="h-8 w-8 rounded-lg border border-stone-300 bg-stone-900 text-amber-400 font-bold text-xs flex items-center justify-center shrink-0 font-mono">
                  {currentUser.name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="p-1.5 hover:bg-rose-50 text-stone-500 hover:text-rose-700 rounded-lg transition cursor-pointer"
              title="Se déconnecter"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Slide-over Drawer Menu */}
      <div
        className={`fixed inset-0 z-50 transition-all duration-200 ${
          isDrawerOpen ? 'visible' : 'invisible pointer-events-none'
        }`}
        aria-hidden={!isDrawerOpen}
      >
        <div
          onClick={() => setIsDrawerOpen(false)}
          className={`fixed inset-0 bg-stone-950/60 transition-opacity duration-200 ${
            isDrawerOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <div
          className={`fixed inset-y-0 left-0 max-w-[85vw] w-80 sm:w-96 bg-white shadow-2xl flex flex-col transform transition-transform duration-200 border-r border-stone-200 z-10 ${
            isDrawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Drawer Top Header */}
          <div className="p-4 bg-stone-950 text-white flex items-center justify-between border-b border-stone-800">
            <div className="flex items-center gap-2.5">
              <div className="p-1 bg-white/10 rounded-lg">
                <Logo className="w-7 h-7 text-white" />
              </div>
              <div>
                <span className="font-black text-sm text-white tracking-tight flex items-center gap-1">
                  KRUKOV <span className="text-amber-400">TEK</span>
                </span>
                <p className="text-[10px] text-stone-400 font-mono">Antsirabe — Portail Entreprise</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsDrawerOpen(false)}
              className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition cursor-pointer"
              aria-label="Fermer le menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* User Profile Card */}
          <div className="p-3.5 bg-stone-50 border-b border-stone-200">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-full border-2 border-stone-300 bg-stone-900 text-amber-400 font-bold text-sm flex items-center justify-center shrink-0 font-mono">
                  {currentUser.name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-bold text-stone-950 block truncate">{currentUser.name}</span>
                  <span className="inline-block text-[9px] px-2 py-0.5 mt-0.5 rounded font-bold uppercase tracking-wider bg-[#541515] text-white">
                    {getRoleBadgeLabel(currentUser.role)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setShowProfileModal(true);
                }}
                className="px-2.5 py-1.5 bg-white border border-stone-200 hover:bg-stone-100 rounded-lg text-[11px] font-bold text-stone-800 flex items-center gap-1 cursor-pointer shrink-0"
              >
                <UserCog className="w-3.5 h-3.5" />
                <span>Profil</span>
              </button>
            </div>
          </div>

          {/* Drawer Navigation */}
          <div className="flex-1 overflow-y-auto p-3 space-y-4">
            {(canAccessDashboard || canAccessClients || canAccessTransactions) && (
              <div>
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-2 block mb-1">
                  1. Direction & Finances
                </span>
                <div className="space-y-0.5">
                  {canAccessDashboard && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('dashboard');
                        setIsDrawerOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        activeTab === 'dashboard' ? 'bg-[#541515] text-white' : 'text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Activity className="w-4 h-4" />
                        <span>Tableau de bord</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  )}
                  {canAccessClients && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('clients');
                        setIsDrawerOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        activeTab === 'clients' ? 'bg-[#541515] text-white' : 'text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Users className="w-4 h-4" />
                        <span>Clients & CRM</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  )}
                  {canAccessTransactions && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('transactions');
                        setIsDrawerOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        activeTab === 'transactions' ? 'bg-[#541515] text-white' : 'text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Landmark className="w-4 h-4" />
                        <span>Trésorerie & Caisse</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {(canAccessInvoices || canAccessQuotes || canAccessDocuments) && (
              <div>
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-2 block mb-1">
                  2. Facturation & Documents
                </span>
                <div className="space-y-0.5">
                  {canAccessInvoices && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('invoices');
                        setIsDrawerOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        activeTab === 'invoices' ? 'bg-[#541515] text-white' : 'text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4" />
                        <span>Factures & Règlements</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  )}
                  {canAccessQuotes && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('quotes');
                        setIsDrawerOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        activeTab === 'quotes' ? 'bg-[#541515] text-white' : 'text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <FileSpreadsheet className="w-4 h-4" />
                        <span>Devis & Proforma</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('documents');
                      setIsDrawerOpen(false);
                    }}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      activeTab === 'documents' ? 'bg-[#541515] text-white' : 'text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <FolderOpen className="w-4 h-4" />
                      <span>Documents (PDF / Word / Partage)</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  </button>
                </div>
              </div>
            )}

            <div>
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-2 block mb-1">
                3. Opérations Terrain & Équipes
              </span>
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('pointage');
                    setIsDrawerOpen(false);
                  }}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    activeTab === 'pointage' ? 'bg-[#541515] text-white' : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4" />
                    <span>Pointage & Horaires</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('reports');
                    setIsDrawerOpen(false);
                  }}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    activeTab === 'reports' ? 'bg-[#541515] text-white' : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <FileCheck className="w-4 h-4" />
                    <span>Rapports & Alertes Chantier</span>
                  </div>
                  {unresolvedIncidentsCount > 0 ? (
                    <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono">
                      {unresolvedIncidentsCount}
                    </span>
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  )}
                </button>

                {canAccessMissions && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('missions');
                      setIsDrawerOpen(false);
                    }}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      activeTab === 'missions' ? 'bg-[#541515] text-white' : 'text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Briefcase className="w-4 h-4" />
                      <span>Ordres de Mission & Badges</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  </button>
                )}
              </div>
            </div>

            <div>
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-2 block mb-1">
                4. RH & Communications
              </span>
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('salaires');
                    setIsDrawerOpen(false);
                  }}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    activeTab === 'salaires' ? 'bg-[#541515] text-white' : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <DollarSign className="w-4 h-4" />
                    <span>Salaires & Paie</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('chat');
                    setUnreadChatCount(0);
                    setIsDrawerOpen(false);
                  }}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    activeTab === 'chat' ? 'bg-[#541515] text-white' : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <MessageSquare className="w-4 h-4" />
                    <span>Discussion Équipe & WebRTC</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('whatsapp');
                    setIsDrawerOpen(false);
                  }}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    activeTab === 'whatsapp' ? 'bg-emerald-800 text-white' : 'text-emerald-800 hover:bg-emerald-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <MessageSquare className="w-4 h-4 text-emerald-600" />
                    <span>Passerelle WhatsApp</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                </button>
              </div>
            </div>

            {(canAccessAccounts || canAccessSettings) && (
              <div>
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-2 block mb-1">
                  5. Administration Système
                </span>
                <div className="space-y-0.5">
                  {canAccessAccounts && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('accounts');
                        setIsDrawerOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        activeTab === 'accounts' ? 'bg-[#541515] text-white' : 'text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Shield className="w-4 h-4" />
                        <span>Comptes & Logs d'Accès</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  )}

                  {canAccessSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('settings');
                        setIsDrawerOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        activeTab === 'settings' ? 'bg-[#541515] text-white' : 'text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <SettingsIcon className="w-4 h-4" />
                        <span>Paramètres Entreprise</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="p-3.5 bg-stone-50 border-t border-stone-200 flex items-center justify-between">
            <span className="text-[10px] text-stone-400 font-mono">{settings.companyName}</span>
            <button
              type="button"
              onClick={() => {
                setIsDrawerOpen(false);
                void handleLogout();
              }}
              className="px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Déconnexion</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Nav */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 w-full bg-white/95 border-t border-stone-200 flex items-center justify-around py-2 px-2 shrink-0 print:hidden shadow-lg text-[10px] font-bold">
        {canAccessDashboard ? (
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`flex flex-col items-center p-1 rounded-lg transition ${
              activeTab === 'dashboard' ? 'text-[#541515] font-black' : 'text-stone-500'
            }`}
          >
            <Activity className="w-5 h-5" />
            <span className="mt-0.5">Accueil</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setActiveTab(canAccessInvoices ? 'invoices' : canAccessQuotes ? 'quotes' : 'reports')}
            className={`flex flex-col items-center p-1 rounded-lg transition ${
              ['invoices', 'quotes', 'reports'].includes(activeTab) ? 'text-[#541515] font-black' : 'text-stone-500'
            }`}
          >
            <FileText className="w-5 h-5" />
            <span className="mt-0.5">{canAccessInvoices ? 'Factures' : canAccessQuotes ? 'Devis' : 'Rapports'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab('documents')}
          className={`flex flex-col items-center p-1 rounded-lg transition ${
            activeTab === 'documents' ? 'text-[#541515] font-black' : 'text-stone-500'
          }`}
        >
          <FolderOpen className="w-5 h-5" />
          <span className="mt-0.5">Docs</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pointage')}
          className={`flex flex-col items-center p-1 rounded-lg transition ${
            activeTab === 'pointage' ? 'text-[#541515] font-black' : 'text-stone-600'
          }`}
        >
          <div
            className={`p-1.5 rounded-xl ${
              activeTab === 'pointage' ? 'bg-[#541515] text-white shadow-xs' : 'bg-stone-100 text-stone-700'
            }`}
          >
            <Clock className="w-4 h-4" />
          </div>
          <span className="mt-0.5">Pointage</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('chat');
            setUnreadChatCount(0);
          }}
          className={`flex flex-col items-center p-1 rounded-lg relative transition ${
            activeTab === 'chat' ? 'text-[#541515] font-black' : 'text-stone-500'
          }`}
        >
          <MessageSquare className="w-5 h-5" />
          <span className="mt-0.5">Chat</span>
          {unreadChatCount > 0 && activeTab !== 'chat' && (
            <span className="absolute top-0 right-1 w-2.5 h-2.5 rounded-full bg-rose-600" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setIsDrawerOpen(true)}
          className={`flex flex-col items-center p-1 rounded-lg relative transition ${
            isDrawerOpen ? 'text-[#541515] font-black' : 'text-stone-500'
          }`}
        >
          <Menu className="w-5 h-5" />
          <span className="mt-0.5">Menu</span>
          {unresolvedIncidentsCount > 0 && (
            <span className="absolute top-0 right-1 w-2.5 h-2.5 rounded-full bg-rose-600" />
          )}
        </button>
      </div>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto px-3 py-4 sm:px-6 lg:px-8 pb-20 md:pb-6">
        {isLoadingData ? (
          <div className="h-64 flex flex-col justify-center items-center space-y-2">
            <span className="text-xs text-stone-500 font-mono">Synchronisation de la base de données...</span>
          </div>
        ) : (
          <div className="h-full">
            {activeTab === 'dashboard' && canAccessDashboard && (
              <Dashboard
                settings={settings}
                clients={clients}
                invoices={invoices}
                transactions={transactions}
                capital={capital}
                dailyReports={dailyReports}
                missionOrders={missionOrders}
                quotes={quotes}
                onNavigate={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === 'invoices' && canAccessInvoices && (
              <Invoices
                invoices={invoices}
                clients={clients}
                settings={settings}
                onAddInvoice={handleAddInvoice}
                onUpdateInvoice={handleUpdateInvoice}
                onTriggerPaymentLogged={handleTriggerPaymentLogged}
                onAddClient={handleAddClient}
              />
            )}

            {activeTab === 'quotes' && canAccessQuotes && (
              <Quotes
                quotes={quotes}
                clients={clients}
                settings={settings}
                onAddQuote={handleAddQuote}
                onUpdateQuote={handleUpdateQuote}
                onAddInvoice={handleAddInvoice}
                onAddClient={handleAddClient}
              />
            )}

            {activeTab === 'clients' && canAccessClients && (
              <Clients clients={clients} onAddClient={handleAddClient} onUpdateClient={handleUpdateClient} />
            )}

            {activeTab === 'transactions' && canAccessTransactions && (
              <Transactions
                transactions={transactions}
                onAddTransaction={handleAddTransaction}
                onDeleteTransaction={handleDeleteTransaction}
                capital={capital}
                onSaveCapital={(v) => {
                  void handleSaveCapital(v);
                }}
              />
            )}

            {activeTab === 'missions' && canAccessMissions && (
              <MissionsAndBadges
                missionOrders={missionOrders}
                userAccounts={visibleUserAccountsForBadges}
                settings={settings}
                currentUser={currentUser}
                onAddMissionOrder={handleAddMissionOrder}
                onUpdateMissionOrderStatus={handleUpdateMissionOrderStatus}
                onUpdateUserAccount={handleUpdateUserAccount}
              />
            )}

            {activeTab === 'reports' && canAccessReports && (
              <FieldReportsAndIncidents
                dailyReports={dailyReports}
                incidentReports={siteIncidents}
                userAccounts={userAccounts}
                currentUser={currentUser}
                settings={settings}
                onAddDailyReport={handleAddDailyReport}
                onAddIncidentReport={handleAddSiteIncident}
                onUpdateIncidentStatus={handleUpdateIncidentStatus}
              />
            )}

            {activeTab === 'documents' && canAccessDocuments && (
              <DocumentsManager
                documents={documents}
                currentUser={currentUser}
                settings={settings}
                clients={clients}
                invoices={invoices}
                quotes={quotes}
                missionOrders={missionOrders}
                dailyReports={dailyReports}
                onDocumentUploaded={(doc) => setDocuments((prev) => [doc, ...prev])}
                onDocumentDeleted={(id) => setDocuments((prev) => prev.filter((d) => d.id !== id))}
              />
            )}

            {activeTab === 'pointage' && (
              <WorkersTimeTracking
                workers={
                  currentUser.role === 'admin'
                    ? workersRoster
                    : workersRoster.filter(
                        (w) => w.id === currentUser.id || w.name.toLowerCase() === currentUser.name.toLowerCase()
                      )
                }
                timePunches={visiblePunches}
                onAddPunch={handleAddPunch}
                settings={settings}
                currentUser={currentUser}
                userAccounts={
                  currentUser.role === 'admin'
                    ? userAccounts
                    : userAccounts.filter((u) => u.id === currentUser.id)
                }
              />
            )}

            {activeTab === 'salaires' && (
              <TeamWageLedger
                userAccounts={userAccounts}
                timePunches={timePunches}
                salaryPayments={salaryPayments}
                currentUser={currentUser}
                settings={settings}
                wageConfigs={wageConfigs}
                onSaveWageConfig={handleSaveWageConfig}
                onUpdateWorkerRate={handleUpdateWorkerRate}
                onAddSalaryPayment={handleAddSalaryPayment}
                onLogWhatsApp={handleLogWhatsApp}
              />
            )}

            {activeTab === 'chat' && (
              <TeamChatPlatform
                currentUser={currentUser}
                userAccounts={userAccounts}
                settings={settings}
                channels={chatChannels}
                messages={chatMessages}
                onlineUserIds={onlineUserIds}
                wsStatus={wsStatus}
                initialChannelId={chatInitialChannelId}
                activeCall={activeCall}
                localStream={localStream}
                remoteStream={remoteStream}
                onCreateChannel={handleCreateChannel}
                onSendMessage={handleSendChatMessage}
                onStartCall={startCall}
                onEndCall={endCall}
                onToggleMute={toggleMute}
                onToggleSpeaker={toggleSpeaker}
                onToggleVideo={toggleVideo}
                whatsappConfig={whatsappConfig}
                whatsappLogs={whatsappLogs}
                onSaveWhatsAppConfig={handleSaveWhatsAppConfig}
                onLogWhatsApp={handleLogWhatsApp}
                invoices={invoices}
                quotes={quotes}
                missionOrders={missionOrders}
                siteIncidents={siteIncidents}
                dailyReports={dailyReports}
                timePunches={timePunches}
                wageConfigs={wageConfigs}
                salaryPayments={salaryPayments}
                documents={documents}
              />
            )}

            {activeTab === 'whatsapp' && (
              <WhatsAppSyncHub
                userAccounts={userAccounts}
                settings={settings}
                currentUser={currentUser}
                invoices={invoices}
                quotes={quotes}
                missionOrders={missionOrders}
                siteIncidents={siteIncidents}
                dailyReports={dailyReports}
                timePunches={timePunches}
                wageConfigs={wageConfigs}
                salaryPayments={salaryPayments}
                documents={documents}
                whatsappConfig={whatsappConfig}
                whatsappLogs={whatsappLogs}
                onSaveConfig={handleSaveWhatsAppConfig}
                onLogMessage={handleLogWhatsApp}
              />
            )}

            {activeTab === 'accounts' && canAccessAccounts && (
              <UserAccountsManagement
                userAccounts={userAccounts}
                accessLogs={accessLogs}
                onAddUserAccount={handleAddUserAccount}
                onUpdateUserAccount={handleUpdateUserAccount}
                onToggleUserActive={handleToggleUserActive}
                onDeleteUserAccount={handleDeleteUserAccount}
                currentUser={currentUser}
              />
            )}

            {activeTab === 'settings' && canAccessSettings && (
              <Settings
                settings={settings}
                onSave={handleSaveSettings}
                capital={capital}
                onSaveCapital={(v) => {
                  void handleSaveCapital(v);
                }}
                onResetAllData={() => {
                  void handleResetAllData();
                }}
                clients={clients}
                invoices={invoices}
                quotes={quotes}
                transactions={transactions}
                onImportData={(d) => {
                  void handleImportData(d);
                }}
                onRunAutoArchive={runAutoArchive}
              />
            )}
          </div>
        )}
      </main>

      {/* Global Incoming WebRTC Call Modal */}
      <IncomingCallModal
        offer={incomingCall}
        onAccept={() => {
          void acceptIncomingCall();
        }}
        onReject={rejectIncomingCall}
      />

      {/* Self-service Profile Modal */}
      {showProfileModal && (
        <MyProfileModal
          currentUser={currentUser}
          onClose={() => setShowProfileModal(false)}
          onProfileUpdated={(updated) => {
            setCurrentUser(updated);
            setUserAccounts((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
          }}
        />
      )}

      {/* Real-time Chat Notification Toast */}
      <ChatNotificationToast
        notification={activeChatNotification}
        onDismiss={() => setActiveChatNotification(null)}
        onOpenMessage={(channelId) => {
          setChatInitialChannelId(channelId);
          setIsFloatingChatOpen(true);
          setUnreadChatCount(0);
        }}
      />

      {/* Floating Quick Chat & WebRTC Audio Widget */}
      <FloatingChatWidget
        currentUser={currentUser}
        userAccounts={userAccounts}
        settings={settings}
        channels={chatChannels}
        messages={chatMessages}
        onlineUserIds={onlineUserIds}
        wsStatus={wsStatus}
        activeCall={activeCall}
        remoteStream={remoteStream}
        onStartCall={startCall}
        onEndCall={endCall}
        onToggleMute={toggleMute}
        onToggleSpeaker={toggleSpeaker}
        onSendMessage={handleSendChatMessage}
        onOpenFullChat={(channelId) => {
          if (channelId) setChatInitialChannelId(channelId);
          setActiveTab('chat');
          setIsFloatingChatOpen(false);
          setUnreadChatCount(0);
        }}
        isOpen={isFloatingChatOpen}
        onToggleOpen={() => {
          setIsFloatingChatOpen((prev) => {
            if (!prev) setUnreadChatCount(0);
            return !prev;
          });
        }}
        unreadCount={unreadChatCount}
        onResetUnread={() => setUnreadChatCount(0)}
      />
    </div>
  );
}
