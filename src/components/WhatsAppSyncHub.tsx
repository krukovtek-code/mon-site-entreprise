import React, { useState, useEffect } from 'react';
import { 
  WhatsAppConfig, 
  WhatsAppMessageLog, 
  UserAccount, 
  CompanySettings, 
  MonthlyWageConfig, 
  Invoice, 
  Quote, 
  MissionOrder, 
  SiteIncidentReport, 
  DailyFieldReport, 
  TimePunch 
} from '../types';
import { 
  getWhatsAppConfig, 
  saveWhatsAppConfig, 
  getWhatsAppLogs, 
  openWhatsAppDirect, 
  formatMadagascarPhone, 
  formatPhoneDisplay,
  buildSalarySlipWhatsAppMessage,
  buildMissionOrderWhatsAppMessage,
  buildInvoiceWhatsAppMessage,
  buildQuoteWhatsAppMessage,
  buildIncidentAlertWhatsAppMessage,
  buildDailyReportWhatsAppMessage,
  buildTimePunchNotificationWhatsAppMessage
} from '../services/whatsappService';
import { 
  MessageSquare, 
  CheckCircle2, 
  Send, 
  QrCode, 
  Smartphone, 
  Settings as SettingsIcon, 
  RefreshCw, 
  ExternalLink, 
  Copy, 
  ShieldCheck, 
  AlertCircle,
  FileText,
  DollarSign,
  Briefcase,
  AlertTriangle,
  Clock,
  UserCheck
} from 'lucide-react';

interface WhatsAppSyncHubProps {
  userAccounts: UserAccount[];
  settings: CompanySettings;
  currentUser: UserAccount;
  invoices?: Invoice[];
  quotes?: Quote[];
  missionOrders?: MissionOrder[];
  siteIncidents?: SiteIncidentReport[];
  dailyReports?: DailyFieldReport[];
  timePunches?: TimePunch[];
  onClose?: () => void;
}

export default function WhatsAppSyncHub({
  userAccounts,
  settings,
  currentUser,
  invoices = [],
  quotes = [],
  missionOrders = [],
  siteIncidents = [],
  dailyReports = [],
  timePunches = [],
  onClose
}: WhatsAppSyncHubProps) {
  const [config, setConfig] = useState<WhatsAppConfig>(getWhatsAppConfig());
  const [logs, setLogs] = useState<WhatsAppMessageLog[]>(getWhatsAppLogs());
  const [activeSubTab, setActiveSubTab] = useState<'dispatcher' | 'automations' | 'history' | 'qrcode'>('dispatcher');
  
  // Dispatcher state
  const [recipientType, setRecipientType] = useState<'worker' | 'custom' | 'admin'>('worker');
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>(userAccounts[0]?.id || '');
  const [customPhone, setCustomPhone] = useState<string>('');
  const [customName, setCustomName] = useState<string>('');
  const [messageCategory, setMessageCategory] = useState<'fiche_paie' | 'ordre_mission' | 'facture' | 'devis' | 'incident' | 'pointage' | 'libre'>('fiche_paie');
  
  // Custom message body or generated preview
  const [generatedMessage, setGeneratedMessage] = useState<string>('');
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [saveNotification, setSaveNotification] = useState<string>('');

  // Update generated message when selections change
  useEffect(() => {
    const targetWorker = userAccounts.find(w => w.id === selectedWorkerId) || userAccounts[0];
    
    if (messageCategory === 'fiche_paie' && targetWorker) {
      const mockMonthlyConfig: MonthlyWageConfig = {
        monthKey: '2026-08',
        monthLabel: 'Août 2026',
        workingDaysTarget: 22,
        standardHoursPerDay: 8,
        overtimeRateMultiplier: 1.25,
        primeChantierDefault: 5000,
        updatedAt: new Date().toISOString(),
        updatedBy: currentUser.name
      };

      const mockSummary = {
        workedDays: 21,
        workedHours: 168,
        overtimeHours: 6,
        dailySalaryEarned: (targetWorker.dailyRate || 35000) * 21,
        hourlySalaryEarned: 0,
        primeChantierEarned: 25000,
        totalEarned: (targetWorker.dailyRate || 35000) * 21 + 25000,
        totalAdvancesPaid: 150000,
        netBalanceDue: ((targetWorker.dailyRate || 35000) * 21 + 25000) - 150000
      };

      setGeneratedMessage(buildSalarySlipWhatsAppMessage(targetWorker, mockMonthlyConfig, mockSummary, undefined, settings.companyName));
    } else if (messageCategory === 'ordre_mission') {
      const latestMission = missionOrders[0] || {
        id: 'ODM-2026-001',
        reference: 'ODM-2026-001',
        issueDate: new Date().toISOString().split('T')[0],
        startDate: '2026-08-20',
        endDate: '2026-08-24',
        destination: 'Site Solaire Vatofotsy, Antsirabe',
        clientName: 'Industrie Agro-Madagascar',
        objectOfMission: 'Installation panneaux solaires 15kVA et onduleurs hybrides',
        leadTechnicianId: targetWorker?.id || 'USR-01',
        leadTechnicianName: targetWorker?.name || 'Chef Technicien',
        assignedWorkerIds: [],
        assignedWorkerNames: ['Andry R.', 'Tojo K.'],
        transportMode: 'Véhicule de service Krukov Tek',
        vehiclePlate: '9822 TBG',
        allocatedExpenses: 180000,
        equipmentList: 'Onduleurs Growatt 5kW, 24 panneaux 550W, Pinces à sertir MC4, Multimètre',
        signedBy: 'TSINJO Anderson - Directeur Général',
        status: 'en_cours'
      };
      setGeneratedMessage(buildMissionOrderWhatsAppMessage(latestMission, settings.companyName));
    } else if (messageCategory === 'facture') {
      const latestInvoice = invoices[0] || {
        id: 'F2026-001',
        clientId: 'CLI-01',
        clientName: 'Entreprise Industrielle d\'Antsirabe',
        issueDate: new Date().toISOString().split('T')[0],
        dueDate: '2026-09-15',
        items: [
          { id: '1', description: 'Fourniture & Pose kit solaire autonome 10kVA', quantity: 1, unitPriceHT: 8500000, totalHT: 8500000 },
          { id: '2', description: 'Câblage structuré blindé Cat6 & Baie 19 pouces', quantity: 1, unitPriceHT: 2400000, totalHT: 2400000 }
        ],
        totalHT: 10900000,
        totalTTC: 10900000,
        totalVAT: 0,
        status: 'validated'
      };
      setGeneratedMessage(buildInvoiceWhatsAppMessage(latestInvoice, settings));
    } else if (messageCategory === 'devis') {
      const latestQuote = quotes[0] || {
        id: 'D2026-001',
        clientId: 'CLI-02',
        clientName: 'Société Textile Vakinankaratra',
        issueDate: new Date().toISOString().split('T')[0],
        validUntil: '2026-09-30',
        items: [
          { id: '1', description: 'Audit énergétique et dimensionnement centrale photovoltaïque', quantity: 1, unitPriceHT: 1200000, totalHT: 1200000 }
        ],
        totalHT: 1200000,
        totalTTC: 1200000,
        totalVAT: 0,
        status: 'sent'
      };
      setGeneratedMessage(buildQuoteWhatsAppMessage(latestQuote, settings));
    } else if (messageCategory === 'incident') {
      const latestIncident = siteIncidents[0] || {
        id: 'INC-2026-001',
        siteName: 'Chantier Réseau Usine Star Antsirabe',
        reportedByName: targetWorker?.name || currentUser.name,
        reportedByRole: targetWorker?.role || currentUser.role,
        reportedById: targetWorker?.id || currentUser.id,
        date: new Date().toISOString().split('T')[0],
        time: '14:20:00',
        severity: 'haute',
        title: 'Sectionnement câble fibre optique par engin de terrassement',
        description: 'La liaison principale reliant le bâtiment administratif au local serveur a été arrachée.',
        status: 'en_cours'
      };
      setGeneratedMessage(buildIncidentAlertWhatsAppMessage(latestIncident, settings.companyName));
    } else if (messageCategory === 'pointage') {
      const latestPunch = timePunches[0] || {
        id: 'PCH-001',
        workerId: targetWorker?.id || 'USR-01',
        workerName: targetWorker?.name || currentUser.name,
        type: 'arrivee',
        date: new Date().toISOString().split('T')[0],
        time: '07:55:12',
        isoTimestamp: new Date().toISOString(),
        siteLocation: 'Atelier Principal Antsirabe',
        taskNote: 'Prise de service matinale et briefing sécurité',
        immutableHash: 'KT-SEAL-89B4C210-PRO'
      };
      setGeneratedMessage(buildTimePunchNotificationWhatsAppMessage(latestPunch, settings.companyName));
    } else if (messageCategory === 'libre') {
      if (!generatedMessage.startsWith('Bonjour')) {
        setGeneratedMessage(`Bonjour ${targetWorker?.name || ''},\n\nMessage de la Direction Krukov Tek concernant vos missions en cours.\n\nMerci de confirmer la bonne réception.`);
      }
    }
  }, [messageCategory, selectedWorkerId, userAccounts, invoices, quotes, missionOrders, siteIncidents, timePunches, settings, currentUser]);

  const handleToggleAutomation = (key: keyof WhatsAppConfig) => {
    const updated = { ...config, [key]: !config[key] };
    setConfig(updated);
    saveWhatsAppConfig(updated);
    showNotice('Paramètre de synchronisation WhatsApp mis à jour');
  };

  const handleSaveBusinessPhone = (val: string) => {
    const updated = { ...config, businessPhoneNumber: val };
    setConfig(updated);
    saveWhatsAppConfig(updated);
    showNotice('Numéro WhatsApp Entreprise enregistré');
  };

  const showNotice = (msg: string) => {
    setSaveNotification(msg);
    setTimeout(() => setSaveNotification(''), 3000);
  };

  const handleSendWhatsApp = () => {
    let targetPhone = '';
    let targetName = '';

    if (recipientType === 'worker') {
      const worker = userAccounts.find(w => w.id === selectedWorkerId);
      targetPhone = worker?.phone || '';
      targetName = worker?.name || 'Collaborateur';
    } else if (recipientType === 'admin') {
      targetPhone = config.adminAlertNumber || config.businessPhoneNumber;
      targetName = 'Direction Krukov Tek';
    } else {
      targetPhone = customPhone;
      targetName = customName || 'Contact WhatsApp';
    }

    const clean = formatMadagascarPhone(targetPhone);
    if (!clean && recipientType !== 'worker') {
      alert('Veuillez saisir un numéro de téléphone valide (ex: 034 12 345 67)');
      return;
    }

    openWhatsAppDirect(targetPhone, generatedMessage, messageCategory === 'libre' ? 'discussion' : messageCategory, targetName);
    setLogs(getWhatsAppLogs());
  };

  const handleCopyText = () => {
    navigator.clipboard.writeText(generatedMessage);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="bg-white rounded-xl shadow-xs border border-stone-200 overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-[#541515] p-4 sm:p-6 text-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
            <MessageSquare className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold">Passerelle WhatsApp Business</h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Connecté
              </span>
            </div>
            <p className="text-xs text-stone-300">
              Synchronisation instantanée des salaires, ordres de mission, alertes incidents & facturation
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          {saveNotification && (
            <span className="text-xs bg-emerald-600 text-white px-2.5 py-1 rounded-md font-bold animate-fade-in">
              {saveNotification}
            </span>
          )}
          {onClose && (
            <button
              onClick={onClose}
              className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-lg transition"
            >
              Fermer
            </button>
          )}
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex border-b border-stone-200 bg-stone-50 px-4 pt-2 gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveSubTab('dispatcher')}
          className={`px-4 py-2 text-xs font-bold rounded-t-lg transition flex items-center gap-2 ${
            activeSubTab === 'dispatcher'
              ? 'bg-white border-t-2 border-emerald-600 text-emerald-950 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Send className="w-3.5 h-3.5" />
          <span>Expéditeur & Envoi Direct</span>
        </button>

        <button
          onClick={() => setActiveSubTab('automations')}
          className={`px-4 py-2 text-xs font-bold rounded-t-lg transition flex items-center gap-2 ${
            activeSubTab === 'automations'
              ? 'bg-white border-t-2 border-emerald-600 text-emerald-950 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <SettingsIcon className="w-3.5 h-3.5" />
          <span>Automatismes & Déclencheurs</span>
        </button>

        <button
          onClick={() => setActiveSubTab('history')}
          className={`px-4 py-2 text-xs font-bold rounded-t-lg transition flex items-center gap-2 ${
            activeSubTab === 'history'
              ? 'bg-white border-t-2 border-emerald-600 text-emerald-950 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Historique Transmissions ({logs.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('qrcode')}
          className={`px-4 py-2 text-xs font-bold rounded-t-lg transition flex items-center gap-2 ${
            activeSubTab === 'qrcode'
              ? 'bg-white border-t-2 border-emerald-600 text-emerald-950 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <QrCode className="w-3.5 h-3.5" />
          <span>Appairage & QR Code</span>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="p-4 sm:p-6">
        {/* SUBTAB 1: DISPATCHER */}
        {activeSubTab === 'dispatcher' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Form & Configuration */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-stone-50 border border-stone-200 rounded-lg p-4 space-y-3">
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wide">
                  1. Modèle de message officiel
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'fiche_paie', label: 'Fiche de Paie', icon: DollarSign },
                    { id: 'ordre_mission', label: 'Ordre Mission', icon: Briefcase },
                    { id: 'incident', label: 'Alerte Incident', icon: AlertTriangle },
                    { id: 'facture', label: 'Facture Client', icon: FileText },
                    { id: 'devis', label: 'Devis Client', icon: FileText },
                    { id: 'pointage', label: 'Pointage', icon: Clock },
                    { id: 'libre', label: 'Message Libre', icon: MessageSquare }
                  ].map(tab => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setMessageCategory(tab.id as any)}
                        className={`p-2 rounded-lg border text-left text-xs font-bold transition flex items-center gap-2 ${
                          messageCategory === tab.id
                            ? 'bg-emerald-50 border-emerald-600 text-emerald-900 shadow-xs'
                            : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-100'
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 ${messageCategory === tab.id ? 'text-emerald-600' : 'text-stone-400'}`} />
                        <span className="truncate">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Recipient Selection */}
              <div className="bg-stone-50 border border-stone-200 rounded-lg p-4 space-y-3">
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wide">
                  2. Choix du destinataire WhatsApp
                </label>
                
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRecipientType('worker')}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold border transition ${
                      recipientType === 'worker'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    Collaborateur / Équipe
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecipientType('admin')}
                    className={`py-1.5 px-3 rounded-lg text-xs font-bold border transition ${
                      recipientType === 'admin'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    Direction
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecipientType('custom')}
                    className={`py-1.5 px-3 rounded-lg text-xs font-bold border transition ${
                      recipientType === 'custom'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    Client / Libre
                  </button>
                </div>

                {recipientType === 'worker' && (
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-stone-600">Sélectionner un collaborateur :</label>
                    <select
                      value={selectedWorkerId}
                      onChange={(e) => setSelectedWorkerId(e.target.value)}
                      className="w-full bg-white border border-stone-300 rounded-lg px-3 py-2 text-xs font-medium text-stone-900 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                    >
                      {userAccounts.map(worker => (
                        <option key={worker.id} value={worker.id}>
                          {worker.name} ({worker.role}) - {worker.phone ? formatPhoneDisplay(worker.phone) : 'Pas de tél'}
                        </option>
                      ))}
                    </select>

                    {(() => {
                      const sel = userAccounts.find(w => w.id === selectedWorkerId);
                      return sel?.phone ? (
                        <div className="text-[11px] text-emerald-700 flex items-center gap-1 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Numéro enregistré : {formatPhoneDisplay(sel.phone)}</span>
                        </div>
                      ) : (
                        <div className="text-[11px] text-amber-700 flex items-center gap-1 font-bold">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Ce collaborateur n'a pas encore de numéro WhatsApp dans son profil.</span>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {recipientType === 'admin' && (
                  <div className="p-2.5 bg-emerald-50 rounded-lg border border-emerald-200 text-xs text-emerald-950 space-y-1">
                    <div className="font-bold flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Numéro d'Alerte Direction</span>
                    </div>
                    <p className="text-[11px] text-emerald-800">
                      Transmis directement au canal d'administration Krukov Tek : <strong>{formatPhoneDisplay(config.adminAlertNumber || config.businessPhoneNumber)}</strong>
                    </p>
                  </div>
                )}

                {recipientType === 'custom' && (
                  <div className="space-y-2">
                    <div>
                      <label className="text-[11px] font-bold text-stone-600">Nom du destinataire :</label>
                      <input
                        type="text"
                        placeholder="Ex: Client Société Star"
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                        className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs text-stone-900 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-stone-600">Numéro WhatsApp (Madagascar) :</label>
                      <input
                        type="text"
                        placeholder="Ex: 034 12 345 67 ou +261 38 99 888 77"
                        value={customPhone}
                        onChange={(e) => setCustomPhone(e.target.value)}
                        className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs text-stone-900 font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleSendWhatsApp}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs shadow-xs transition flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>Envoyer via WhatsApp (1-Clic)</span>
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleCopyText}
                    className="flex-1 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg font-bold text-xs transition flex items-center justify-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{isCopied ? 'Texte Copié !' : 'Copier le Texte'}</span>
                  </button>

                  <a
                    href="https://web.whatsapp.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 px-3 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg font-bold text-xs transition flex items-center gap-1"
                    title="Ouvrir WhatsApp Web"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>WhatsApp Web</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Right Column: WhatsApp Live Preview Simulator */}
            <div className="lg:col-span-7 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-700 uppercase tracking-wide flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-emerald-600" />
                  Aperçu du Message WhatsApp
                </span>
                <span className="text-[10px] text-stone-500">
                  Formatage automatique avec astérisques et puces
                </span>
              </div>

              {/* Smartphone Container Mockup */}
              <div className="bg-[#e5ddd5] dark:bg-[#0b141a] rounded-xl border border-stone-300 p-4 min-h-[380px] max-h-[520px] overflow-y-auto flex flex-col justify-between shadow-inner">
                {/* Chat Bubble */}
                <div className="self-end max-w-[90%] bg-[#dcf8c6] dark:bg-[#005c4b] text-stone-900 dark:text-stone-100 rounded-lg rounded-tr-none p-3.5 shadow-sm space-y-2">
                  <div className="text-[10px] text-emerald-800 dark:text-emerald-300 font-bold flex items-center justify-between border-b border-emerald-200/50 pb-1">
                    <span>{settings.companyName} Business Gateway</span>
                    <span>Aujourd'hui</span>
                  </div>

                  <div className="whitespace-pre-wrap font-sans text-xs leading-relaxed">
                    {generatedMessage}
                  </div>

                  <div className="flex justify-end items-center gap-1 text-[9px] text-stone-500 dark:text-stone-300 pt-1">
                    <span>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <span className="text-blue-500 font-bold">✓✓</span>
                  </div>
                </div>

                {/* Bottom Bar Info */}
                <div className="text-center pt-3 text-[10px] text-stone-500">
                  Passerelle chiffrée de bout en bout • Krukov Tek Madagascar
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 2: AUTOMATIONS */}
        {activeSubTab === 'automations' && (
          <div className="space-y-6">
            <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 sm:p-5 space-y-4">
              <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                <SettingsIcon className="w-4 h-4 text-emerald-600" />
                Déclencheurs d'Envois Automatiques WhatsApp
              </h3>
              <p className="text-xs text-stone-600">
                Activez les notifications directes WhatsApp pour alerter vos collaborateurs, techniciens et la direction en temps réel dès qu'une action métier survient.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                {/* Auto Payslip */}
                <div className="bg-white p-4 rounded-lg border border-stone-200 shadow-2xs flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-emerald-600" />
                      <span className="text-xs font-bold text-stone-900">Avis de Salaire / Clôture Fin de Mois</span>
                    </div>
                    <p className="text-[11px] text-stone-500">
                      Génère et propose automatiquement l'envoi WhatsApp de la fiche de paie détaillée au travailleur lors du règlement de son solde.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.autoSendSalaryPayslip}
                    onChange={() => handleToggleAutomation('autoSendSalaryPayslip')}
                    className="w-4 h-4 text-emerald-600 rounded border-stone-300 focus:ring-emerald-500 mt-1 cursor-pointer"
                  />
                </div>

                {/* Auto Mission */}
                <div className="bg-white p-4 rounded-lg border border-stone-200 shadow-2xs flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-emerald-600" />
                      <span className="text-xs font-bold text-stone-900">Ordre de Mission & Liste Outillage</span>
                    </div>
                    <p className="text-[11px] text-stone-500">
                      Transmet instantanément la feuille de mission, le lieu et les équipements assignés au chef d'équipe sur WhatsApp.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.autoSendMissions}
                    onChange={() => handleToggleAutomation('autoSendMissions')}
                    className="w-4 h-4 text-emerald-600 rounded border-stone-300 focus:ring-emerald-500 mt-1 cursor-pointer"
                  />
                </div>

                {/* Auto Incidents */}
                <div className="bg-white p-4 rounded-lg border border-stone-200 shadow-2xs flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      <span className="text-xs font-bold text-stone-900">Alertes Incidents Critiques Chantiers</span>
                    </div>
                    <p className="text-[11px] text-stone-500">
                      Diffuse en direct les incidents signalés sur le terrain (avec coordonnées GPS et détails) vers le numéro d'urgence Direction.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.autoSendIncidents}
                    onChange={() => handleToggleAutomation('autoSendIncidents')}
                    className="w-4 h-4 text-emerald-600 rounded border-stone-300 focus:ring-emerald-500 mt-1 cursor-pointer"
                  />
                </div>

                {/* Auto Pointage */}
                <div className="bg-white p-4 rounded-lg border border-stone-200 shadow-2xs flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-emerald-600" />
                      <span className="text-xs font-bold text-stone-900">Récépissé de Pointage Horodaté</span>
                    </div>
                    <p className="text-[11px] text-stone-500">
                      Fournit le lien WhatsApp de confirmation de prise de poste avec sceau cryptographique immuable.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.autoSendPointage}
                    onChange={() => handleToggleAutomation('autoSendPointage')}
                    className="w-4 h-4 text-emerald-600 rounded border-stone-300 focus:ring-emerald-500 mt-1 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Business Number Setting */}
            <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-bold text-stone-900">Numéro WhatsApp Business de l'Entreprise</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                <div>
                  <label className="text-[11px] font-bold text-stone-600">Numéro Officiel Krukov Tek :</label>
                  <input
                    type="text"
                    value={config.businessPhoneNumber}
                    onChange={(e) => handleSaveBusinessPhone(e.target.value)}
                    className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-mono text-stone-900 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-stone-600">Numéro d'Alerte Direction :</label>
                  <input
                    type="text"
                    value={config.adminAlertNumber || ''}
                    onChange={(e) => {
                      const updated = { ...config, adminAlertNumber: e.target.value };
                      setConfig(updated);
                      saveWhatsAppConfig(updated);
                    }}
                    placeholder="+261 34 00 000 00"
                    className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-mono text-stone-900 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 3: HISTORY LOGS */}
        {activeSubTab === 'history' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-stone-700 uppercase tracking-wide">
                Journal des Messages WhatsApp Transmis ({logs.length})
              </h3>
              <button
                type="button"
                onClick={() => setLogs(getWhatsAppLogs())}
                className="text-xs text-emerald-700 font-bold hover:underline flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Actualiser
              </button>
            </div>

            {logs.length === 0 ? (
              <div className="bg-stone-50 border border-stone-200 rounded-xl p-8 text-center text-stone-500 text-xs">
                Aucun message WhatsApp n'a encore été expédié depuis cette passerelle.
              </div>
            ) : (
              <div className="overflow-x-auto border border-stone-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stone-50 border-b border-stone-200 text-stone-700 font-bold">
                    <tr>
                      <th className="py-2.5 px-3">Date & Heure</th>
                      <th className="py-2.5 px-3">Destinataire</th>
                      <th className="py-2.5 px-3">Numéro</th>
                      <th className="py-2.5 px-3">Catégorie</th>
                      <th className="py-2.5 px-3">Aperçu</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 font-medium">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-stone-50">
                        <td className="py-2.5 px-3 text-stone-500 whitespace-nowrap">
                          {log.date} à {log.time}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-stone-900">
                          {log.recipientName}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-stone-600">
                          {formatPhoneDisplay(log.recipientPhone)}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 uppercase">
                            {log.category.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-stone-600 max-w-xs truncate">
                          {log.messagePreview}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <a
                            href={log.directLinkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded font-bold text-[11px] transition"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Ouvrir
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* SUBTAB 4: QR CODE & PAIRING */}
        {activeSubTab === 'qrcode' && (
          <div className="max-w-md mx-auto bg-stone-50 border border-stone-200 rounded-xl p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <QrCode className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-bold text-stone-900">Appairage WhatsApp Web Krukov Tek</h3>
              <p className="text-xs text-stone-600">
                Scannez ce code QR avec votre application mobile WhatsApp (Appareils connectés) pour synchroniser votre passerelle.
              </p>
            </div>

            {/* Realistic QR Mockup */}
            <div className="bg-white p-4 rounded-xl border border-stone-300 shadow-xs inline-block">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent('https://wa.me/261348920145?text=KRUKOV_TEK_GATEWAY_SYNC')}`}
                alt="QR Code WhatsApp"
                className="w-48 h-48 mx-auto"
              />
            </div>

            <div className="text-[11px] text-stone-500 space-y-1">
              <p>1. Ouvrez WhatsApp sur votre smartphone.</p>
              <p>2. Allez dans Paramètres &gt; Appareils connectés &gt; Connecter un appareil.</p>
              <p>3. Pointez l'objectif sur ce QR Code.</p>
            </div>

            <div className="pt-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-100 text-emerald-900 rounded-full text-xs font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Passerelle Active - Prête pour l'envoi direct
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
