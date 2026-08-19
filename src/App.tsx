import React, { useState, useEffect } from 'react';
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
  WorkerSalaryPayment
} from './types';
import { isOlderThanYears, getArchiveCutoffDate } from './utils';
import { 
  Activity, 
  Users, 
  FileText, 
  FileSpreadsheet,
  Landmark, 
  Settings as SettingsIcon, 
  LogOut, 
  Clock, 
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  User as UserIcon,
  Shield,
  Briefcase,
  AlertTriangle,
  FileCheck,
  MessageSquare,
  DollarSign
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
import WhatsAppSyncHub from './components/WhatsAppSyncHub';
import Logo from './components/Logo';

export default function App() {
  // Database state
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [settings, setSettings] = useState<CompanySettings>({
    siret: '',
    vatNumber: '',
    nif: '3001234567',
    stat: '12345 11 2020 0 12345',
    address: 'Lot 0704b41BIS ANTSEVA ANTSIRABE',
    ownerName: 'tsinjo anderson',
    companyName: 'krukov tek antsirabe',
    email: 'tsinjomarkov0310@gmail.com',
    phone: '0335184875',
    legalStatus: 'micro-entreprise',
    activityType: 'service',
    vatRegime: 'non-assujetti',
    taxSystem: 'standard',
  });
  const [clients, setClients] = useState<Client[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [timePunches, setTimePunches] = useState<TimePunch[]>([]);
  const [userAccounts, setUserAccounts] = useState<UserAccount[]>([]);
  const [accessLogs, setAccessLogs] = useState<AccessLog[]>([]);
  const [missionOrders, setMissionOrders] = useState<MissionOrder[]>([]);
  const [dailyReports, setDailyReports] = useState<DailyFieldReport[]>([]);
  const [siteIncidents, setSiteIncidents] = useState<SiteIncidentReport[]>([]);
  const [salaryPayments, setSalaryPayments] = useState<WorkerSalaryPayment[]>([]);
  const [capital, setCapital] = useState<number>(() => {
    const stored = localStorage.getItem('krukov_capital');
    return stored ? Number(stored) : 10000000;
  });

  // Current authenticated user state
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    const stored = localStorage.getItem('krukov_current_user');
    return stored ? JSON.parse(stored) : null;
  });

  const isAuthenticated = !!currentUser;

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Standalone Worker Quick Punch Terminal Mode View
  const [isWorkerTerminalMode, setIsWorkerTerminalMode] = useState(false);

  // Navigation tab
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  // Adjust active tab on login depending on user role permissions
  useEffect(() => {
    if (currentUser) {
      if (currentUser.role === 'admin') {
        setActiveTab('dashboard');
      } else if (currentUser.role === 'secretariat') {
        setActiveTab('invoices');
      } else if (currentUser.role === 'chef_equipe') {
        setActiveTab('quotes');
      } else if (currentUser.role === 'equipe_terrain') {
        setActiveTab('reports');
      } else {
        // employe & stagiaire
        setActiveTab('pointage');
      }
    }
  }, [currentUser?.id]);

  // Load all initial databases
  useEffect(() => {
    setIsLoadingData(true);
    try {
      // 1. Settings
      const storedSettings = localStorage.getItem('krukov_settings');
      if (storedSettings) {
        setSettings(JSON.parse(storedSettings));
      } else {
        const defaultSettings: CompanySettings = {
          siret: '',
          vatNumber: '',
          nif: '3001234567',
          stat: '12345 11 2020 0 12345',
          address: 'Lot 0704b41BIS ANTSEVA ANTSIRABE',
          ownerName: 'tsinjo anderson',
          companyName: 'krukov tek antsirabe',
          email: 'tsinjomarkov0310@gmail.com',
          phone: '0335184875',
          legalStatus: 'micro-entreprise',
          activityType: 'service',
          vatRegime: 'non-assujetti',
          taxSystem: 'standard',
        };
        setSettings(defaultSettings);
        localStorage.setItem('krukov_settings', JSON.stringify(defaultSettings));
      }

      // 2. User Accounts with distinct roles, medical & emergency contacts
      const storedUsers = localStorage.getItem('krukov_user_accounts');
      if (storedUsers) {
        setUserAccounts(JSON.parse(storedUsers));
      } else {
        const defaultUsers: UserAccount[] = [
          {
            id: 'USR-ADMIN-01',
            username: 'markov',
            password: 'markov2573890//',
            name: 'TSINJO Anderson (Markov)',
            role: 'admin',
            phone: '033 51 848 75',
            email: 'tsinjomarkov0310@gmail.com',
            matricule: 'KT-2026-001',
            cin: '101 221 001 450',
            qualification: 'Ingénieur Électronique & Direction',
            bloodGroup: 'O+',
            emergencyContactName: 'Famille Anderson',
            emergencyContactPhone: '033 51 848 75',
            active: true,
            createdDate: '2026-01-01'
          },
          {
            id: 'USR-SEC-02',
            username: 'secretariat',
            password: 'sec2026',
            name: 'Marie Voahirana',
            role: 'secretariat',
            phone: '034 56 789 10',
            email: 'secretariat@krukovtek.mg',
            matricule: 'KT-2026-002',
            cin: '101 221 002 890',
            qualification: 'Gestion Administrative & Facturation',
            bloodGroup: 'A+',
            emergencyContactName: 'M. Voahirana',
            emergencyContactPhone: '034 56 789 11',
            active: true,
            createdDate: '2026-01-10'
          },
          {
            id: 'USR-CHEF-03',
            username: 'chef.hery',
            password: 'chef2026',
            name: 'Hery Andriamahazo',
            role: 'chef_equipe',
            phone: '033 44 555 66',
            email: 'hery.chef@krukovtek.mg',
            matricule: 'KT-2026-003',
            cin: '101 221 003 771',
            qualification: 'Chef d\'Équipe Solaire & Électricité',
            bloodGroup: 'B+',
            emergencyContactName: 'Épouse Andriamahazo',
            emergencyContactPhone: '033 44 555 77',
            active: true,
            createdDate: '2026-01-15'
          },
          {
            id: 'USR-TERRAIN-04',
            username: 'jean.terrain',
            password: 'tech2026',
            name: 'Jean Rakotomalala',
            role: 'equipe_terrain',
            phone: '034 11 222 33',
            email: 'jean.tech@krukovtek.mg',
            matricule: 'KT-2026-004',
            cin: '101 221 004 119',
            qualification: 'Technicien Réseaux Cisco & Câblage',
            bloodGroup: 'O+',
            emergencyContactName: 'Rasoa Rakotomalala',
            emergencyContactPhone: '034 11 222 99',
            healthNotes: 'Allergie à la poussière de plâtre',
            active: true,
            createdDate: '2026-02-01'
          },
          {
            id: 'USR-EMP-05',
            username: 'faly.atelier',
            password: 'emp2026',
            name: 'Faly Raveloson',
            role: 'employe',
            phone: '032 77 888 99',
            email: 'faly.atelier@krukovtek.mg',
            matricule: 'KT-2026-005',
            cin: '101 221 005 332',
            qualification: 'Technicien Électronique Atelier',
            bloodGroup: 'AB+',
            emergencyContactName: 'Frère Raveloson',
            emergencyContactPhone: '032 77 888 00',
            active: true,
            createdDate: '2026-02-15'
          },
          {
            id: 'USR-STG-06',
            username: 'stagiaire.rado',
            password: 'stg2026',
            name: 'Rado Randrianasolo',
            role: 'stagiaire',
            phone: '034 99 000 11',
            email: 'rado.stage@krukovtek.mg',
            matricule: 'KT-2026-006',
            cin: '101 221 006 901',
            qualification: 'Stagiaire Maintenance Solaire & Réseau',
            bloodGroup: 'O-',
            emergencyContactName: 'Parent Randrianasolo',
            emergencyContactPhone: '034 99 000 22',
            active: true,
            createdDate: '2026-03-01'
          }
        ];
        setUserAccounts(defaultUsers);
        localStorage.setItem('krukov_user_accounts', JSON.stringify(defaultUsers));
      }

      // 3. Access Logs (Audit History)
      const storedLogs = localStorage.getItem('krukov_access_logs');
      if (storedLogs) {
        setAccessLogs(JSON.parse(storedLogs));
      } else {
        const now = new Date();
        const dateStr = now.toISOString().split('T')[0];
        const defaultLogs: AccessLog[] = [
          {
            id: 'LOG-001',
            userId: 'USR-ADMIN-01',
            username: 'markov',
            name: 'TSINJO Anderson (Markov)',
            role: 'admin',
            timestamp: `${dateStr}T07:45:00.000Z`,
            date: dateStr,
            time: '07:45:00',
            action: 'login',
            status: 'success',
            details: 'Connexion Direction Principale (Antsirabe)'
          },
          {
            id: 'LOG-002',
            userId: 'USR-CHEF-03',
            username: 'chef.hery',
            name: 'Hery Andriamahazo',
            role: 'chef_equipe',
            timestamp: `${dateStr}T08:00:10.000Z`,
            date: dateStr,
            time: '08:00:10',
            action: 'pointage',
            status: 'success',
            details: 'Prise de poste Chef d\'Équipe Atelier'
          }
        ];
        setAccessLogs(defaultLogs);
        localStorage.setItem('krukov_access_logs', JSON.stringify(defaultLogs));
      }

      // 4. Mission Orders
      const storedMissions = localStorage.getItem('krukov_mission_orders');
      if (storedMissions) {
        setMissionOrders(JSON.parse(storedMissions));
      } else {
        const dateStr = new Date().toISOString().split('T')[0];
        const defaultMissions: MissionOrder[] = [
          {
            id: 'ODM-2026-001',
            reference: 'ODM-2026-001',
            issueDate: dateStr,
            startDate: dateStr,
            endDate: dateStr,
            destination: 'Site Industriel Vatofotsy Antsirabe',
            clientName: 'Société Madacom',
            clientContact: '020 44 123 45 (M. Rivo)',
            clientAddress: 'Zone Industrielle Vatofotsy',
            objectOfMission: 'Installation baie de brassage réseau Cisco & Raccordement 16 prises RJ45 blindées Cat6',
            leadTechnicianId: 'USR-CHEF-03',
            leadTechnicianName: 'Hery Andriamahazo (Chef d\'Équipe)',
            assignedWorkerIds: ['USR-TERRAIN-04', 'USR-STG-06'],
            assignedWorkerNames: ['Jean Rakotomalala (Technicien)', 'Rado Randrianasolo (Stagiaire)'],
            transportMode: 'Véhicule de service Krukov Tek',
            vehiclePlate: '4521 TAB',
            allocatedExpenses: 60000,
            equipmentList: 'Valise Fluke, Pince à sertir, Testeur réseau, Échelles aluminium, Goulottes',
            specialInstructions: 'Port des chaussures de sécurité et chasubles obligatoire sur le site client.',
            signedBy: 'TSINJO Anderson — Directeur Général',
            status: 'en_cours'
          }
        ];
        setMissionOrders(defaultMissions);
        localStorage.setItem('krukov_mission_orders', JSON.stringify(defaultMissions));
      }

      // 5. Daily Field Reports
      const storedReports = localStorage.getItem('krukov_daily_reports');
      if (storedReports) {
        setDailyReports(JSON.parse(storedReports));
      } else {
        const dateStr = new Date().toISOString().split('T')[0];
        const defaultReports: DailyFieldReport[] = [
          {
            id: 'REP-001',
            date: dateStr,
            time: '16:30',
            workerId: 'USR-TERRAIN-04',
            workerName: 'Jean Rakotomalala',
            workerRole: 'equipe_terrain',
            siteName: 'Chantier Madacom Vatofotsy',
            clientName: 'Société Madacom',
            workDoneText: 'Pose complète des chemins de câbles et tirage de 12 câbles Cat6 blindés. Raccordement du panneau de brassage 24 ports.',
            progressPercent: 85,
            photos: [],
            materialsUsed: '2 bobines câble Cat6, 24 connecteurs RJ45, goulottes 40x60',
            gpsCoordinates: {
              latitude: -19.8659,
              longitude: 47.0333,
              accuracy: 12
            },
            createdAt: `${dateStr}T16:30:00.000Z`
          }
        ];
        setDailyReports(defaultReports);
        localStorage.setItem('krukov_daily_reports', JSON.stringify(defaultReports));
      }

      // 6. Site Incidents
      const storedIncidents = localStorage.getItem('krukov_site_incidents');
      if (storedIncidents) {
        setSiteIncidents(JSON.parse(storedIncidents));
      } else {
        setSiteIncidents([]);
      }

      // 7. Clients
      const storedClients = localStorage.getItem('krukov_clients');
      if (storedClients) {
        setClients(JSON.parse(storedClients));
      } else {
        const defaultClients: Client[] = [
          {
            id: 'C-001',
            name: 'Mina Randriana',
            email: 'mina.randria@gmail.com',
            phone: '0345678901',
            address: 'Vatofotsy Antsirabe, Madagascar',
          },
          {
            id: 'C-002',
            name: 'Société Madacom',
            email: 'contact@madacom.mg',
            phone: '0204412345',
            address: 'Analakely Antananarivo, Madagascar',
          }
        ];
        setClients(defaultClients);
        localStorage.setItem('krukov_clients', JSON.stringify(defaultClients));
      }

      // 8. Invoices
      const storedInvoices = localStorage.getItem('krukov_invoices');
      if (storedInvoices) {
        setInvoices(JSON.parse(storedInvoices));
      } else {
        const defaultInvoices: Invoice[] = [
          {
            id: 'F2026-001',
            clientId: 'C-002',
            clientName: 'Société Madacom',
            issueDate: '2026-07-10',
            dueDate: '2026-08-10',
            totalHT: 450000,
            totalTTC: 450000,
            totalVAT: 0,
            status: 'paid',
            items: [
              { id: 'item-1', description: 'Installation de commutateurs réseau Cisco & Câblage Cat6 blindé', unitPriceHT: 450000, quantity: 1, vatRate: 0 }
            ],
            notes: 'Paiement reçu par Mvola au 033 51 848 75.'
          },
          {
            id: 'F2026-002',
            clientId: 'C-001',
            clientName: 'Mina Randriana',
            issueDate: '2026-07-12',
            dueDate: '2026-08-12',
            totalHT: 1200000,
            totalTTC: 1200000,
            totalVAT: 0,
            status: 'pending',
            items: [
              { id: 'item-2', description: 'Étude technique, fourniture et pose kit solaire autoconsommation 3kWp', unitPriceHT: 1200000, quantity: 1, vatRate: 0 }
            ],
            notes: 'En attente de règlement mobile money ou virement.'
          }
        ];
        setInvoices(defaultInvoices);
        localStorage.setItem('krukov_invoices', JSON.stringify(defaultInvoices));
      }

      // 9. Quotes
      const storedQuotes = localStorage.getItem('krukov_quotes');
      if (storedQuotes) {
        setQuotes(JSON.parse(storedQuotes));
      } else {
        const defaultQuotes: Quote[] = [
          {
            id: 'D2026-001',
            clientId: 'C-001',
            clientName: 'Mina Randriana',
            issueDate: '2026-07-15',
            validUntil: '2026-08-15',
            totalHT: 4800000,
            totalTTC: 4800000,
            totalVAT: 0,
            status: 'sent',
            items: [
              { id: 'q-1', description: 'Fourniture & Pose d\'un kit solaire autoconsommation complet 3.0kWp (Panneaux, Onduleur hybride, Batteries Lithium)', unitPriceHT: 4800000, quantity: 1, vatRate: 0 }
            ],
            notes: 'Matériel garanti 5 ans, main d\'œuvre technique incluse.'
          }
        ];
        setQuotes(defaultQuotes);
        localStorage.setItem('krukov_quotes', JSON.stringify(defaultQuotes));
      }

      // 10. Transactions
      const storedTransactions = localStorage.getItem('krukov_transactions');
      if (storedTransactions) {
        setTransactions(JSON.parse(storedTransactions));
      } else {
        const defaultTransactions: Transaction[] = [
          {
            id: 'TX-001',
            date: '2026-07-10',
            type: 'recette',
            category: 'service',
            description: 'Paiement Facture F2026-001 - Madacom',
            amountHT: 450000,
            amountTTC: 450000,
            vatAmount: 0,
            invoiceId: 'F2026-001',
            paymentMethod: 'mvola',
            receiptRef: 'MV-99824'
          },
          {
            id: 'TX-002',
            date: '2026-07-15',
            type: 'depense',
            category: 'achat_materiel',
            description: 'Achat de bobines câble Ethernet Cat6 et connecteurs blindés',
            amountHT: 180000,
            amountTTC: 180000,
            vatAmount: 0,
            paymentMethod: 'especes',
            receiptRef: 'FAC-FOURN-120'
          }
        ];
        setTransactions(defaultTransactions);
        localStorage.setItem('krukov_transactions', JSON.stringify(defaultTransactions));
      }

      // 11. Workers
      const storedWorkers = localStorage.getItem('krukov_workers');
      if (storedWorkers) {
        setWorkers(JSON.parse(storedWorkers));
      } else {
        const defaultWorkers: Worker[] = [
          {
            id: 'WRK-001',
            name: 'Jean Rakotomalala',
            role: 'Technicien Réseaux & Télécoms',
            pinCode: '1234',
            phone: '034 11 222 33',
            active: true,
            joinedDate: '2026-01-15'
          },
          {
            id: 'WRK-002',
            name: 'Hery Andriamahazo',
            role: 'Électricien Installateur Solaire',
            pinCode: '2026',
            phone: '033 44 555 66',
            active: true,
            joinedDate: '2026-02-01'
          },
          {
            id: 'WRK-003',
            name: 'Faly Raveloson',
            role: 'Technicien Câblage & Dépannage',
            pinCode: '7788',
            phone: '032 77 888 99',
            active: true,
            joinedDate: '2026-03-10'
          }
        ];
        setWorkers(defaultWorkers);
        localStorage.setItem('krukov_workers', JSON.stringify(defaultWorkers));
      }

      // 12. Time Punches
      const storedPunches = localStorage.getItem('krukov_time_punches');
      if (storedPunches) {
        setTimePunches(JSON.parse(storedPunches));
      } else {
        const now = new Date();
        const dateStr = now.toISOString().split('T')[0];
        const defaultPunches: TimePunch[] = [
          {
            id: 'PCH-001',
            workerId: 'USR-TERRAIN-04',
            workerName: 'Jean Rakotomalala',
            type: 'arrivee',
            date: dateStr,
            time: '07:58:12',
            isoTimestamp: `${dateStr}T07:58:12.000Z`,
            siteLocation: 'Atelier Principal Antsirabe',
            taskNote: 'Préparation du matériel réseau et testeurs',
            immutableHash: 'KT-SEAL-89B4C210-PRO'
          },
          {
            id: 'PCH-002',
            workerId: 'USR-CHEF-03',
            workerName: 'Hery Andriamahazo',
            type: 'chantier',
            date: dateStr,
            time: '08:30:45',
            isoTimestamp: `${dateStr}T08:30:45.000Z`,
            siteLocation: 'Chantier Solaire Vatofotsy',
            taskNote: 'Fixation des rails de montage et passage câbles DC',
            immutableHash: 'KT-SEAL-77F1A990-SEC'
          }
        ];
        setTimePunches(defaultPunches);
        localStorage.setItem('krukov_time_punches', JSON.stringify(defaultPunches));
      }

      // 10. Salary Payments
      const storedSalaryPayments = localStorage.getItem('krukov_salary_payments');
      if (storedSalaryPayments) {
        setSalaryPayments(JSON.parse(storedSalaryPayments));
      }

    } catch (err) {
      console.error('Failed to load database', err);
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  // System Access Logger Function
  const logAccessEvent = async (
    user: UserAccount | { username: string; name: string; role: string; id?: string },
    action: AccessLog['action'],
    status: AccessLog['status'],
    details?: string
  ) => {
    const now = new Date();
    const newLog: AccessLog = {
      id: `LOG-${Date.now().toString().slice(-6)}`,
      userId: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      timestamp: now.toISOString(),
      date: now.toISOString().split('T')[0],
      time: now.toLocaleTimeString('fr-FR'),
      action,
      status,
      details
    };

    const updated = [newLog, ...accessLogs];
    setAccessLogs(updated);
    localStorage.setItem('krukov_access_logs', JSON.stringify(updated));
  };

  // Multi-Role Unified Login Submit
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError('');

    setTimeout(() => {
      const inputUsername = username.trim().toLowerCase();
      const inputPassword = password.trim();

      const user = userAccounts.find(u => 
        (u.username.toLowerCase() === inputUsername || 
         (u.matricule && u.matricule.toLowerCase() === inputUsername) ||
         (u.email && u.email.toLowerCase() === inputUsername)) && 
        u.password === inputPassword
      );

      if (user) {
        if (!user.active) {
          setLoginError('Ce compte a été suspendu ou désactivé par la Direction.');
          logAccessEvent(user, 'login', 'failed', 'Tentative sur compte inactif');
          setIsLoggingIn(false);
          return;
        }

        setCurrentUser(user);
        localStorage.setItem('krukov_current_user', JSON.stringify(user));
        logAccessEvent(user, 'login', 'success', `Connexion sécurisée - Profil : ${user.role}`);
      } else {
        setLoginError('Identifiant (Login / Matricule) ou mot de passe incorrect.');
        logAccessEvent(
          { username: inputUsername || 'inconnu', name: 'Tentative Échouée', role: 'inconnu' },
          'login',
          'failed',
          `Échec d'authentification pour @${inputUsername}`
        );
      }
      setIsLoggingIn(false);
    }, 300);
  };

  const handleLogout = () => {
    if (currentUser) {
      logAccessEvent(currentUser, 'logout', 'success', 'Déconnexion manuelle');
    }
    setCurrentUser(null);
    setIsWorkerTerminalMode(false);
    localStorage.removeItem('krukov_current_user');
  };

  // Database handlers
  const handleSaveSettings = async (newSettings: CompanySettings) => {
    setSettings(newSettings);
    localStorage.setItem('krukov_settings', JSON.stringify(newSettings));
  };

  const handleAddClient = async (client: Client) => {
    const updated = [...clients, client];
    setClients(updated);
    localStorage.setItem('krukov_clients', JSON.stringify(updated));
  };

  const handleUpdateClient = async (client: Client) => {
    const updated = clients.map(c => c.id === client.id ? client : c);
    setClients(updated);
    localStorage.setItem('krukov_clients', JSON.stringify(updated));
  };

  const handleAddInvoice = async (invoice: Invoice) => {
    const updated = [...invoices, invoice];
    setInvoices(updated);
    localStorage.setItem('krukov_invoices', JSON.stringify(updated));
  };

  const handleUpdateInvoice = async (invoice: Invoice) => {
    const updated = invoices.map(i => i.id === invoice.id ? invoice : i);
    setInvoices(updated);
    localStorage.setItem('krukov_invoices', JSON.stringify(updated));
  };

  const handleAddQuote = async (quote: Quote) => {
    const updated = [...quotes, quote];
    setQuotes(updated);
    localStorage.setItem('krukov_quotes', JSON.stringify(updated));
  };

  const handleUpdateQuote = async (quote: Quote) => {
    const updated = quotes.map(q => q.id === quote.id ? quote : q);
    setQuotes(updated);
    localStorage.setItem('krukov_quotes', JSON.stringify(updated));
  };

  const handleAddTransaction = async (transaction: Transaction) => {
    const updated = [...transactions, transaction];
    setTransactions(updated);
    localStorage.setItem('krukov_transactions', JSON.stringify(updated));
  };

  const handleDeleteTransaction = async (txId: string) => {
    const updated = transactions.filter(t => t.id !== txId);
    setTransactions(updated);
    localStorage.setItem('krukov_transactions', JSON.stringify(updated));
  };

  const handleAddPunch = async (punch: TimePunch) => {
    const updated = [...timePunches, punch];
    setTimePunches(updated);
    localStorage.setItem('krukov_time_punches', JSON.stringify(updated));

    // Also log to access logs
    if (currentUser) {
      logAccessEvent(currentUser, 'pointage', 'success', `Pointage ${punch.type} au ${punch.siteLocation}`);
    }
  };

  const handleAddWorker = async (worker: Worker) => {
    const updated = [...workers, worker];
    setWorkers(updated);
    localStorage.setItem('krukov_workers', JSON.stringify(updated));
  };

  const handleToggleWorkerActive = async (workerId: string) => {
    const updated = workers.map(w => w.id === workerId ? { ...w, active: !w.active } : w);
    setWorkers(updated);
    localStorage.setItem('krukov_workers', JSON.stringify(updated));
  };

  // User Account Management handlers (ADMIN ONLY) & Worker Synchronization
  const handleAddUserAccount = async (account: UserAccount) => {
    // 1. Add/Update in userAccounts state
    const cleanUsername = account.username.trim().toLowerCase();
    const cleanMatricule = account.matricule.trim().toUpperCase();

    const existingIndex = userAccounts.findIndex(u => 
      u.id === account.id || 
      u.username.toLowerCase() === cleanUsername || 
      u.matricule.toUpperCase() === cleanMatricule
    );

    let updatedAccounts: UserAccount[];
    if (existingIndex >= 0) {
      updatedAccounts = userAccounts.map((u, i) => i === existingIndex ? account : u);
    } else {
      updatedAccounts = [...userAccounts, account];
    }
    setUserAccounts(updatedAccounts);
    localStorage.setItem('krukov_user_accounts', JSON.stringify(updatedAccounts));

    // 2. Synchronize with workers roster for time tracking & team management
    const existingWorkerIndex = workers.findIndex(w => 
      w.id === account.id || 
      w.name.toLowerCase() === account.name.toLowerCase()
    );
    let updatedWorkers: Worker[];
    if (existingWorkerIndex >= 0) {
      updatedWorkers = workers.map((w, i) => i === existingWorkerIndex ? {
        ...w,
        id: account.id,
        name: account.name,
        role: account.role,
        pinCode: account.password,
        phone: account.phone,
        active: account.active
      } : w);
    } else {
      const newWorker: Worker = {
        id: account.id,
        name: account.name,
        role: account.role,
        pinCode: account.password,
        phone: account.phone,
        active: account.active,
        joinedDate: account.createdDate || new Date().toISOString().split('T')[0]
      };
      updatedWorkers = [...workers, newWorker];
    }
    setWorkers(updatedWorkers);
    localStorage.setItem('krukov_workers', JSON.stringify(updatedWorkers));

    if (currentUser) {
      logAccessEvent(currentUser, 'creation_compte', 'success', `Création du compte @${account.username} (${account.name} - ${account.role})`);
    }
  };

  const handleUpdateUserAccount = async (account: UserAccount) => {
    const oldAccount = userAccounts.find(u => u.id === account.id);

    const updated = userAccounts.map(u => u.id === account.id ? account : u);
    setUserAccounts(updated);
    localStorage.setItem('krukov_user_accounts', JSON.stringify(updated));

    // Synchronize current session if the logged in user was modified
    if (currentUser && (currentUser.id === account.id || (oldAccount && currentUser.username.toLowerCase() === oldAccount.username.toLowerCase()))) {
      const updatedCurrentUser = { ...currentUser, ...account };
      setCurrentUser(updatedCurrentUser);
      localStorage.setItem('krukov_current_user', JSON.stringify(updatedCurrentUser));
    }

    // Synchronize workers roster
    let workerFound = false;
    const updatedWorkers = workers.map(w => {
      const isMatch = w.id === account.id || 
        (oldAccount && w.name.toLowerCase() === oldAccount.name.toLowerCase()) || 
        w.name.toLowerCase() === account.name.toLowerCase();
      
      if (isMatch) {
        workerFound = true;
        return {
          ...w,
          id: account.id,
          name: account.name,
          role: account.role,
          pinCode: account.password,
          phone: account.phone,
          active: account.active
        };
      }
      return w;
    });

    if (!workerFound) {
      updatedWorkers.push({
        id: account.id,
        name: account.name,
        role: account.role,
        pinCode: account.password,
        phone: account.phone,
        active: account.active,
        joinedDate: account.createdDate || new Date().toISOString().split('T')[0]
      });
    }

    setWorkers(updatedWorkers);
    localStorage.setItem('krukov_workers', JSON.stringify(updatedWorkers));

    if (currentUser) {
      logAccessEvent(currentUser, 'creation_compte', 'success', `Mise à jour du profil @${account.username} (${account.name})`);
    }
  };

  const handleToggleUserActive = async (userId: string) => {
    let toggledState = true;
    let targetName = '';
    let targetUsername = '';

    const updated = userAccounts.map(u => {
      if (u.id === userId) {
        toggledState = !u.active;
        targetName = u.name;
        targetUsername = u.username;
        return { ...u, active: !u.active };
      }
      return u;
    });
    setUserAccounts(updated);
    localStorage.setItem('krukov_user_accounts', JSON.stringify(updated));

    // Also synchronize worker active state
    const updatedWorkers = workers.map(w => {
      if (w.id === userId || (targetName && w.name.toLowerCase() === targetName.toLowerCase())) {
        return { ...w, active: toggledState };
      }
      return w;
    });
    setWorkers(updatedWorkers);
    localStorage.setItem('krukov_workers', JSON.stringify(updatedWorkers));

    if (currentUser && currentUser.id === userId) {
      const updatedCurr = { ...currentUser, active: toggledState };
      setCurrentUser(updatedCurr);
      localStorage.setItem('krukov_current_user', JSON.stringify(updatedCurr));
    }

    if (currentUser) {
      logAccessEvent(
        currentUser,
        'creation_compte',
        'success',
        `Compte @${targetUsername || userId} basculé en : ${toggledState ? 'Actif' : 'Désactivé'}`
      );
    }
  };

  const handleDeleteUserAccount = async (userId: string) => {
    const targetUser = userAccounts.find(u => u.id === userId);
    if (!targetUser) return;

    const updatedAccounts = userAccounts.filter(u => u.id !== userId);
    setUserAccounts(updatedAccounts);
    localStorage.setItem('krukov_user_accounts', JSON.stringify(updatedAccounts));

    // Deactivate or remove from workers
    const updatedWorkers = workers.filter(w => w.id !== userId && w.name.toLowerCase() !== targetUser.name.toLowerCase());
    setWorkers(updatedWorkers);
    localStorage.setItem('krukov_workers', JSON.stringify(updatedWorkers));

    if (currentUser) {
      logAccessEvent(currentUser, 'creation_compte', 'success', `Suppression du compte @${targetUser.username} (${targetUser.name})`);
    }
  };

  // Automatic Regulatory Archive Service (+2 ans)
  const runAutoArchive = async (years: number = 2): Promise<AutoArchiveResult> => {
    const cutoff = getArchiveCutoffDate(years);
    const nowStr = new Date().toISOString();
    let invoicesArchivedCount = 0;
    let quotesArchivedCount = 0;

    // 1. Process invoices older than cutoff
    const updatedInvoices = invoices.map(inv => {
      if (!inv.archived && isOlderThanYears(inv.issueDate, years)) {
        invoicesArchivedCount++;
        const historyEntry = {
          timestamp: nowStr,
          date: nowStr.split('T')[0],
          time: new Date().toLocaleTimeString('fr-FR'),
          action: 'auto_archive',
          note: `Archivage automatique de performance (+${years} ans - émis le ${inv.issueDate})`,
          author: currentUser ? currentUser.name : 'Système Automatique'
        };
        return {
          ...inv,
          archived: true,
          history: [...(inv.history || []), historyEntry]
        };
      }
      return inv;
    });

    // 2. Process quotes older than cutoff
    const updatedQuotes = quotes.map(q => {
      if (!q.archived && isOlderThanYears(q.issueDate, years)) {
        quotesArchivedCount++;
        const historyEntry = {
          timestamp: nowStr,
          date: nowStr.split('T')[0],
          time: new Date().toLocaleTimeString('fr-FR'),
          action: 'auto_archive',
          note: `Archivage automatique de performance (+${years} ans - émis le ${q.issueDate})`,
          author: currentUser ? currentUser.name : 'Système Automatique'
        };
        return {
          ...q,
          archived: true,
          history: [...(q.history || []), historyEntry]
        };
      }
      return q;
    });

    if (invoicesArchivedCount > 0) {
      setInvoices(updatedInvoices);
      localStorage.setItem('krukov_invoices', JSON.stringify(updatedInvoices));
    }

    if (quotesArchivedCount > 0) {
      setQuotes(updatedQuotes);
      localStorage.setItem('krukov_quotes', JSON.stringify(updatedQuotes));
    }

    // 3. Update Settings execution stamp
    const updatedSettings: CompanySettings = {
      ...settings,
      lastAutoArchiveDate: nowStr
    };
    setSettings(updatedSettings);
    localStorage.setItem('krukov_settings', JSON.stringify(updatedSettings));

    return {
      invoicesArchived: invoicesArchivedCount,
      quotesArchived: quotesArchivedCount,
      archivedInvoices: invoicesArchivedCount,
      archivedQuotes: quotesArchivedCount,
      totalInvoicesCount: updatedInvoices.length,
      totalQuotesCount: updatedQuotes.length,
      executionTimestamp: new Date().toLocaleTimeString('fr-FR'),
      cutoffDate: cutoff
    };
  };

  // Mission Orders handlers
  const handleAddMissionOrder = async (order: MissionOrder) => {
    const updated = [order, ...missionOrders];
    setMissionOrders(updated);
    localStorage.setItem('krukov_mission_orders', JSON.stringify(updated));
    if (currentUser) {
      logAccessEvent(currentUser, 'ordre_mission', 'success', `Émission Ordre de Mission ${order.reference} pour ${order.clientName}`);
    }
  };

  const handleUpdateMissionOrderStatus = async (orderId: string, status: 'en_cours' | 'cloture' | 'annule') => {
    const updated = missionOrders.map(o => o.id === orderId ? { ...o, status } : o);
    setMissionOrders(updated);
    localStorage.setItem('krukov_mission_orders', JSON.stringify(updated));
  };

  // Field Reports and Incidents Handlers
  const handleAddDailyReport = async (report: DailyFieldReport) => {
    const updated = [report, ...dailyReports];
    setDailyReports(updated);
    localStorage.setItem('krukov_daily_reports', JSON.stringify(updated));
    if (currentUser) {
      logAccessEvent(currentUser, 'rapport_chantier', 'success', `Rapport terrain soumis pour ${report.siteName}`);
    }
  };

  const handleAddSiteIncident = async (incident: SiteIncidentReport) => {
    const updated = [incident, ...siteIncidents];
    setSiteIncidents(updated);
    localStorage.setItem('krukov_site_incidents', JSON.stringify(updated));
    if (currentUser) {
      logAccessEvent(currentUser, 'incident_signale', 'success', `Signalement incident (${incident.severity}) sur ${incident.siteName}`);
    }
  };

  const handleUpdateIncidentStatus = async (incidentId: string, status: 'en_cours' | 'resolu', resolutionNotes?: string) => {
    const resolvedBy = currentUser ? currentUser.name : 'Direction Krukov Tek';
    const updated = siteIncidents.map(inc => inc.id === incidentId ? {
      ...inc,
      status,
      resolutionNotes: resolutionNotes || inc.resolutionNotes,
      resolvedAt: status === 'resolu' ? new Date().toISOString() : inc.resolvedAt,
      resolvedBy: status === 'resolu' ? resolvedBy : inc.resolvedBy
    } : inc);
    setSiteIncidents(updated);
    localStorage.setItem('krukov_site_incidents', JSON.stringify(updated));
  };

  // Worker Rates & Salary Payments Handlers
  const handleUpdateWorkerRate = async (
    userId: string, 
    rates: { hourlyRate?: number; dailyRate?: number; rateType?: 'horaire' | 'journalier' | 'mensuel'; monthlyBaseSalary?: number }
  ) => {
    const updated = userAccounts.map(u => u.id === userId ? { ...u, ...rates } : u);
    setUserAccounts(updated);
    localStorage.setItem('krukov_user_accounts', JSON.stringify(updated));
    if (currentUser) {
      logAccessEvent(currentUser, 'comptes_utilisateurs', 'success', `Ajustement barème salaire pour collaborateur ${userId}`);
    }
  };

  const handleAddSalaryPayment = async (payment: WorkerSalaryPayment) => {
    const updated = [payment, ...salaryPayments];
    setSalaryPayments(updated);
    localStorage.setItem('krukov_salary_payments', JSON.stringify(updated));
    if (currentUser) {
      logAccessEvent(currentUser, 'comptes_utilisateurs', 'success', `Versement salaire / acompte ${payment.id} de ${payment.amount} Ar pour ${payment.workerName}`);
    }
  };

  const handleSaveCapital = (val: number) => {
    setCapital(val);
    localStorage.setItem('krukov_capital', val.toString());
  };

  const handleResetAllData = () => {
    setClients([]);
    setInvoices([]);
    setQuotes([]);
    setTransactions([]);
    setCapital(0);
    localStorage.removeItem('krukov_clients');
    localStorage.removeItem('krukov_invoices');
    localStorage.removeItem('krukov_quotes');
    localStorage.removeItem('krukov_transactions');
    localStorage.setItem('krukov_capital', '0');
  };

  const handleImportData = (data: { clients: Client[]; invoices: Invoice[]; quotes: Quote[]; transactions: Transaction[]; capital: number }) => {
    setClients(data.clients);
    setInvoices(data.invoices);
    setQuotes(data.quotes);
    setTransactions(data.transactions);
    setCapital(data.capital);

    localStorage.setItem('krukov_clients', JSON.stringify(data.clients));
    localStorage.setItem('krukov_invoices', JSON.stringify(data.invoices));
    localStorage.setItem('krukov_quotes', JSON.stringify(data.quotes));
    localStorage.setItem('krukov_transactions', JSON.stringify(data.transactions));
    localStorage.setItem('krukov_capital', data.capital.toString());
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
      paymentMethod: paymentMethod as any,
      receiptRef: `FAC-${invoice.id}`
    };

    await handleAddTransaction(tx);
  };

  // Helper for Role Display Label
  const getRoleBadgeLabel = (role: UserRole) => {
    switch (role) {
      case 'admin': return 'Directeur / Administrateur';
      case 'secretariat': return 'Secrétariat';
      case 'chef_equipe': return 'Chef d\'Équipe';
      case 'equipe_terrain': return 'Équipe Terrain';
      case 'employe': return 'Employé Atelier';
      case 'stagiaire': return 'Stagiaire';
      default: return role;
    }
  };

  // Quick fill helper on login screen
  const handleQuickLogin = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
  };

  // Count active incidents
  const unresolvedIncidentsCount = siteIncidents.filter(i => i.status === 'ouvert').length;

  // Standalone Worker Punch Terminal Mode View
  if (isWorkerTerminalMode) {
    return (
      <div className="min-h-screen bg-stone-100 flex flex-col font-sans p-4 sm:p-6 text-left">
        <div className="max-w-4xl mx-auto w-full space-y-4">
          <div className="flex items-center justify-between bg-white border border-stone-200 p-3 rounded-lg shadow-xs">
            <div className="flex items-center gap-2">
              <Logo className="w-8 h-8" />
              <div>
                <span className="font-bold text-stone-900 text-xs">BORNE DE POINTAGE DU PERSONNEL</span>
                <p className="text-[10px] text-stone-500">Krukov Tek Antsirabe • Prise de poste certifiée pour tous</p>
              </div>
            </div>
            <button
              onClick={() => setIsWorkerTerminalMode(false)}
              className="px-3 py-1.5 bg-stone-800 text-white rounded text-xs font-bold hover:bg-stone-900 cursor-pointer"
            >
              ← Retour au Portail Login
            </button>
          </div>

          <WorkersTimeTracking
            workers={workers}
            timePunches={timePunches}
            onAddPunch={handleAddPunch}
            onAddWorker={handleAddWorker}
            onToggleWorkerActive={handleToggleWorkerActive}
            settings={settings}
            userAccounts={userAccounts}
          />
        </div>
      </div>
    );
  }

  // Render Login Portal
  if (!isAuthenticated || !currentUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-stone-50 via-stone-100 to-amber-50/20 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8 font-sans text-left">
        <div className="max-w-md w-full mx-auto bg-white border border-stone-200 p-6 sm:p-7 rounded-2xl shadow-xl space-y-5 relative overflow-hidden">
          
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center mb-1">
              <Logo className="w-16 h-16 text-stone-900" />
            </div>
            <h1 className="text-xl font-black text-gray-900 tracking-tight flex items-center justify-center gap-1.5">
              KRUKOV <span className="text-[#541515]">TEK</span>
            </h1>
            <p className="text-[10px] text-stone-500 font-bold tracking-wider uppercase font-mono">
              Portail Multi-Accès Sécurisé • Antsirabe
            </p>
            <p className="text-xs text-stone-600 leading-relaxed max-w-sm mx-auto">
              Connexion personnalisée selon votre rôle : Direction, Secrétariat, Chef d'équipe, Équipe terrain, Employé ou Stagiaire.
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-3.5">
            {loginError && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-2.5 text-xs text-red-800 font-semibold">
                {loginError}
              </div>
            )}

            <div className="space-y-2.5">
              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Identifiant de Connexion (Login)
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
                    placeholder="Ex: markov ou jean.terrain"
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
                    placeholder="••••••••••••••"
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
              {isLoggingIn ? 'Authentification Sécurisée...' : 'Se Connecter à mon Espace Privé'}
            </button>
          </form>

          {/* Privacy & Security Guarantee */}
          <div className="pt-3 border-t border-stone-200 space-y-2">
            <div className="flex items-center justify-center gap-1.5 text-[10px] text-stone-600 font-bold uppercase tracking-wider">
              <Lock className="w-3 h-3 text-[#541515]" />
              <span>Confidentialité & Sécurité Stricte</span>
            </div>
            <p className="text-[10px] text-stone-500 text-center leading-relaxed">
              Les identifiants et données de pointage sont strictement privés et isolés par compte. Seule la Direction Générale dispose des droits d'administration de l'ensemble du système.
            </p>
          </div>

          {/* Quick Direct Punch Access for All Workers */}
          <div className="pt-2 border-t border-stone-200 text-center">
            <button
              type="button"
              onClick={() => setIsWorkerTerminalMode(true)}
              className="w-full py-2 px-3 bg-stone-900 hover:bg-stone-950 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
            >
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              Borne Directe de Pointage Terrain (Code PIN / QR)
            </button>
          </div>

        </div>
      </div>
    );
  }

  // Define Allowed Tabs per Role
  const role = currentUser.role;
  const canAccessDashboard = role === 'admin';
  const canAccessInvoices = role === 'admin' || role === 'secretariat';
  const canAccessQuotes = role === 'admin' || role === 'secretariat' || role === 'chef_equipe';
  const canAccessClients = role === 'admin' || role === 'secretariat' || role === 'chef_equipe';
  const canAccessTransactions = role === 'admin';
  const canAccessMissions = role === 'admin' || role === 'secretariat' || role === 'chef_equipe' || role === 'equipe_terrain';
  const canAccessReports = true; // Everyone can access field reporting according to their role (admin/chef view all, workers submit)
  const canAccessAccounts = role === 'admin';
  const canAccessPointage = true; // Everyone has access to pointage as strictly requested!
  const canAccessSettings = role === 'admin';

  // Role-based data isolation
  const visiblePunches = role === 'admin' 
    ? timePunches 
    : timePunches.filter(p => p.workerId === currentUser.id || p.workerName.toLowerCase() === currentUser.name.toLowerCase());

  const visibleUserAccountsForBadges = (role === 'admin' || role === 'secretariat')
    ? userAccounts
    : userAccounts.filter(u => u.id === currentUser.id);

  return (
    <div className="min-h-screen bg-stone-50/50 flex flex-col font-sans text-stone-900 text-left">
      {/* Navigation Top bar */}
      <header className="sticky top-0 z-40 w-full bg-white border-b border-stone-200 px-4 sm:px-6 lg:px-8 shrink-0 print:hidden shadow-xs">
        <div className="flex h-14 items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="shrink-0 flex items-center justify-center">
              <Logo className="w-8 h-8" />
            </div>
            <div>
              <span className="font-black text-stone-950 text-xs tracking-tight flex items-center gap-1.5">
                KRUKOV <span className="text-[#541515]">TEK</span>
              </span>
              <span className="hidden sm:inline-block text-[9px] text-stone-500 font-mono">
                ANTSIRABE
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            {canAccessDashboard && (
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition ${activeTab === 'dashboard' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'}`}
              >
                Tableau de bord
              </button>
            )}

            {canAccessInvoices && (
              <button
                onClick={() => setActiveTab('invoices')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition ${activeTab === 'invoices' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'}`}
              >
                Factures
              </button>
            )}

            {canAccessQuotes && (
              <button
                onClick={() => setActiveTab('quotes')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition ${activeTab === 'quotes' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'}`}
              >
                Devis
              </button>
            )}

            {canAccessClients && (
              <button
                onClick={() => setActiveTab('clients')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition ${activeTab === 'clients' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'}`}
              >
                Clients (CRM)
              </button>
            )}

            {canAccessTransactions && (
              <button
                onClick={() => setActiveTab('transactions')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition ${activeTab === 'transactions' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'}`}
              >
                Trésorerie
              </button>
            )}

            {canAccessMissions && (
              <button
                onClick={() => setActiveTab('missions')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition ${activeTab === 'missions' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'}`}
              >
                Missions & Badges
              </button>
            )}

            {/* Field Reports & Incidents */}
            {canAccessReports && (
              <button
                onClick={() => setActiveTab('reports')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1.5 ${activeTab === 'reports' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'}`}
              >
                <span>Rapports & Alertes</span>
                {unresolvedIncidentsCount > 0 && (
                  <span className="w-4 h-4 rounded-full bg-rose-600 text-white text-[9px] font-mono flex items-center justify-center font-bold">
                    {unresolvedIncidentsCount}
                  </span>
                )}
              </button>
            )}

            {/* Pointage accessible to everyone */}
            <button
              onClick={() => setActiveTab('pointage')}
              className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition ${activeTab === 'pointage' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'}`}
            >
              Pointage
            </button>

            {/* Salaires & Clôture Fin de Mois accessible to everyone (Admin full, worker individual) */}
            <button
              onClick={() => setActiveTab('salaires')}
              className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1 ${activeTab === 'salaires' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'}`}
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>Salaires</span>
            </button>

            {/* Team Chat & VoIP Platform accessible to everyone */}
            <button
              onClick={() => setActiveTab('chat')}
              className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1 ${activeTab === 'chat' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'}`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Discussion Équipe</span>
            </button>

            {/* WhatsApp Gateway Hub */}
            <button
              onClick={() => setActiveTab('whatsapp')}
              className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1 ${activeTab === 'whatsapp' ? 'bg-emerald-800 text-white shadow-xs' : 'text-emerald-800 hover:bg-emerald-50 hover:text-emerald-950'}`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              <span>Passerelle WhatsApp</span>
            </button>

            {canAccessAccounts && (
              <button
                onClick={() => setActiveTab('accounts')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition ${activeTab === 'accounts' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'}`}
              >
                Comptes & Logs
              </button>
            )}

            {canAccessSettings && (
              <button
                onClick={() => setActiveTab('settings')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition ${activeTab === 'settings' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'}`}
              >
                Paramètres
              </button>
            )}
          </nav>

          {/* User Profile & Logout */}
          <div className="flex items-center gap-2.5">
            <div className="hidden lg:flex flex-col text-right">
              <span className="text-xs font-bold text-stone-900 leading-tight">{currentUser.name}</span>
              <span className="text-[9px] text-[#541515] font-bold uppercase tracking-wider">
                {getRoleBadgeLabel(currentUser.role)}
              </span>
            </div>

            {currentUser.photoUrl ? (
              <img 
                src={currentUser.photoUrl} 
                alt={currentUser.name} 
                className="h-8 w-8 rounded-lg object-cover border border-stone-300 shrink-0" 
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="h-8 w-8 rounded-lg border border-stone-300 bg-stone-900 text-white font-bold text-xs flex items-center justify-center shrink-0 font-mono">
                {currentUser.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
              </div>
            )}

            <button
              onClick={handleLogout}
              className="p-1.5 hover:bg-rose-50 text-stone-500 hover:text-rose-700 rounded-lg transition cursor-pointer"
              title="Se déconnecter"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile nav rail */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 w-full bg-white border-t border-stone-200 flex items-center justify-around py-1.5 px-1 shrink-0 print:hidden shadow-lg text-[9px] font-bold">
        {canAccessDashboard && (
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex flex-col items-center p-1 rounded ${activeTab === 'dashboard' ? 'text-[#541515] font-black' : 'text-stone-500'}`}
          >
            <Activity className="w-4 h-4" />
            <span>Accueil</span>
          </button>
        )}
        {canAccessInvoices && (
          <button
            onClick={() => setActiveTab('invoices')}
            className={`flex flex-col items-center p-1 rounded ${activeTab === 'invoices' ? 'text-[#541515] font-black' : 'text-stone-500'}`}
          >
            <FileText className="w-4 h-4" />
            <span>Factures</span>
          </button>
        )}
        {canAccessQuotes && (
          <button
            onClick={() => setActiveTab('quotes')}
            className={`flex flex-col items-center p-1 rounded ${activeTab === 'quotes' ? 'text-[#541515] font-black' : 'text-stone-500'}`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Devis</span>
          </button>
        )}
        {canAccessMissions && (
          <button
            onClick={() => setActiveTab('missions')}
            className={`flex flex-col items-center p-1 rounded ${activeTab === 'missions' ? 'text-[#541515] font-black' : 'text-stone-500'}`}
          >
            <Briefcase className="w-4 h-4" />
            <span>Missions</span>
          </button>
        )}
        {canAccessReports && (
          <button
            onClick={() => setActiveTab('reports')}
            className={`flex flex-col items-center p-1 rounded relative ${activeTab === 'reports' ? 'text-[#541515] font-black' : 'text-stone-500'}`}
          >
            <FileCheck className="w-4 h-4" />
            <span>Rapports</span>
            {unresolvedIncidentsCount > 0 && (
              <span className="absolute top-0 right-1 w-2 h-2 rounded-full bg-rose-600" />
            )}
          </button>
        )}
        <button
          onClick={() => setActiveTab('pointage')}
          className={`flex flex-col items-center p-1 rounded ${activeTab === 'pointage' ? 'text-[#541515] font-black' : 'text-stone-500'}`}
        >
          <Clock className="w-4 h-4" />
          <span>Pointage</span>
        </button>
        <button
          onClick={() => setActiveTab('salaires')}
          className={`flex flex-col items-center p-1 rounded ${activeTab === 'salaires' ? 'text-[#541515] font-black' : 'text-stone-500'}`}
        >
          <DollarSign className="w-4 h-4" />
          <span>Salaires</span>
        </button>
        <button
          onClick={() => setActiveTab('chat')}
          className={`flex flex-col items-center p-1 rounded ${activeTab === 'chat' ? 'text-[#541515] font-black' : 'text-stone-500'}`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Chat</span>
        </button>
        {canAccessAccounts && (
          <button
            onClick={() => setActiveTab('accounts')}
            className={`flex flex-col items-center p-1 rounded ${activeTab === 'accounts' ? 'text-[#541515] font-black' : 'text-stone-500'}`}
          >
            <Shield className="w-4 h-4" />
            <span>Comptes</span>
          </button>
        )}
      </div>

      {/* Main Container */}
      <main className="flex-1 overflow-y-auto px-3 py-4 sm:px-6 lg:px-8 pb-20 md:pb-6">
        {isLoadingData ? (
          <div className="h-64 flex flex-col justify-center items-center space-y-2">
            <span className="text-xs text-stone-500 font-mono">Chargement des modules Krukov Tek...</span>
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
              <Clients 
                clients={clients}
                onAddClient={handleAddClient}
                onUpdateClient={handleUpdateClient}
              />
            )}

            {activeTab === 'transactions' && canAccessTransactions && (
              <Transactions 
                transactions={transactions}
                onAddTransaction={handleAddTransaction}
                onDeleteTransaction={handleDeleteTransaction}
                capital={capital}
                onSaveCapital={handleSaveCapital}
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

            {activeTab === 'pointage' && (
              <WorkersTimeTracking
                workers={currentUser.role === 'admin' ? workers : workers.filter(w => w.id === currentUser.id || w.name.toLowerCase() === currentUser.name.toLowerCase())}
                timePunches={visiblePunches}
                onAddPunch={handleAddPunch}
                onAddWorker={handleAddWorker}
                onToggleWorkerActive={handleToggleWorkerActive}
                settings={settings}
                currentUser={currentUser}
                userAccounts={currentUser.role === 'admin' ? userAccounts : userAccounts.filter(u => u.id === currentUser.id)}
              />
            )}

            {activeTab === 'salaires' && (
              <TeamWageLedger
                userAccounts={userAccounts}
                timePunches={timePunches}
                salaryPayments={salaryPayments}
                currentUser={currentUser}
                settings={settings}
                onUpdateWorkerRate={handleUpdateWorkerRate}
                onAddSalaryPayment={handleAddSalaryPayment}
              />
            )}

            {activeTab === 'chat' && (
              <TeamChatPlatform
                currentUser={currentUser}
                userAccounts={userAccounts}
                settings={settings}
              />
            )}

            {activeTab === 'whatsapp' && (
              <WhatsAppSyncHub
                userAccounts={userAccounts}
                settings={settings}
                currentUser={currentUser}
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
                onSaveCapital={handleSaveCapital}
                onResetAllData={handleResetAllData}
                clients={clients}
                invoices={invoices}
                quotes={quotes}
                transactions={transactions}
                onImportData={handleImportData}
                onRunAutoArchive={runAutoArchive}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
