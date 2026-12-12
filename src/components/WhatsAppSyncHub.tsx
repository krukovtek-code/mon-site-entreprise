import React, { useState, useEffect, useMemo } from 'react';
import {
  WhatsAppConfig,
  WhatsAppMessageLog,
  UserAccount,
  CompanySettings,
  MonthlyWageConfig,
  WorkerSalaryPayment,
  Invoice,
  Quote,
  MissionOrder,
  SiteIncidentReport,
  DailyFieldReport,
  TimePunch,
  DocumentRecord,
} from '../types';
import {
  DEFAULT_WHATSAPP_CONFIG,
  buildWhatsAppLink,
  formatMadagascarPhone,
  formatPhoneDisplay,
  buildSalarySlipWhatsAppMessage,
  buildMissionOrderWhatsAppMessage,
  buildInvoiceWhatsAppMessage,
  buildQuoteWhatsAppMessage,
  buildIncidentAlertWhatsAppMessage,
  buildTimePunchNotificationWhatsAppMessage,
} from '../services/whatsappService';
import { api } from '../services/api';
import {
  MessageSquare,
  CheckCircle2,
  Send,
  QrCode,
  Smartphone,
  Settings as SettingsIcon,
  ExternalLink,
  Copy,
  ShieldCheck,
  AlertCircle,
  FileText,
  DollarSign,
  Briefcase,
  AlertTriangle,
  Clock,
  CheckCheck,
  Cloud,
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
  wageConfigs?: MonthlyWageConfig[];
  salaryPayments?: WorkerSalaryPayment[];
  documents?: DocumentRecord[];
  whatsappConfig?: WhatsAppConfig;
  whatsappLogs?: WhatsAppMessageLog[];
  onSaveConfig?: (cfg: WhatsAppConfig) => Promise<void>;
  onLogMessage?: (payload: {
    recipientName: string;
    recipientPhone: string;
    category: WhatsAppMessageLog['category'];
    messagePreview: string;
    directLinkUrl: string;
  }) => Promise<void>;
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
  timePunches = [],
  wageConfigs = [],
  salaryPayments = [],
  documents = [],
  whatsappConfig,
  whatsappLogs = [],
  onSaveConfig,
  onLogMessage,
  onClose,
}: WhatsAppSyncHubProps) {
  const [config, setConfig] = useState<WhatsAppConfig>(whatsappConfig || DEFAULT_WHATSAPP_CONFIG);
  const [activeSubTab, setActiveSubTab] = useState<'dispatcher' | 'automations' | 'history' | 'qrcode'>('dispatcher');

  useEffect(() => {
    if (whatsappConfig) {
      setConfig(whatsappConfig);
    }
  }, [whatsappConfig]);

  // Dispatcher state
  const [recipientType, setRecipientType] = useState<'worker' | 'custom' | 'admin'>('worker');
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>(userAccounts[0]?.id || currentUser.id);
  const [customPhone, setCustomPhone] = useState<string>('');
  const [customName, setCustomName] = useState<string>('');
  const [messageCategory, setMessageCategory] = useState<
    'fiche_paie' | 'ordre_mission' | 'facture' | 'devis' | 'incident' | 'pointage' | 'libre'
  >('fiche_paie');

  // Specific entity selection for real records
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>(invoices[0]?.id || '');
  const [selectedQuoteId, setSelectedQuoteId] = useState<string>(quotes[0]?.id || '');
  const [selectedMissionId, setSelectedMissionId] = useState<string>(missionOrders[0]?.id || '');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>(siteIncidents[0]?.id || '');
  const [selectedPunchId, setSelectedPunchId] = useState<string>(timePunches[0]?.id || '');
  const [attachedDocumentId, setAttachedDocumentId] = useState<string>('');

  const [generatedMessage, setGeneratedMessage] = useState<string>('');
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [saveNotification, setSaveNotification] = useState<string>('');
  const [errorBanner, setErrorBanner] = useState<string>('');
  const [isSendingCloud, setIsSendingCloud] = useState<boolean>(false);

  const showNotice = (msg: string) => {
    setErrorBanner('');
    setSaveNotification(msg);
    setTimeout(() => setSaveNotification(''), 3500);
  };

  // Compute genuine salary summary for a worker from SQLite records
  const computeRealWorkerSalary = (worker: UserAccount) => {
    const monthKey = new Date().toISOString().slice(0, 7);
    const monthName = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date());
    const activeWageConfig: MonthlyWageConfig =
      wageConfigs.find((c) => c.monthKey === monthKey) || {
        monthKey,
        monthLabel: `Mois de ${monthName}`,
        workingDaysTarget: 22,
        standardHoursPerDay: 8,
        overtimeRateMultiplier: 1.25,
        primeChantierDefault: 5000,
        updatedAt: new Date().toISOString(),
        updatedBy: currentUser.name,
      };

    const userPunches = timePunches.filter(
      (p) =>
        (p.workerId === worker.id || p.workerName.toLowerCase() === worker.name.toLowerCase()) &&
        p.date.startsWith(monthKey)
    );
    const userPayments = salaryPayments.filter(
      (p) =>
        (p.workerId === worker.id || (worker.matricule && p.matricule === worker.matricule)) &&
        p.date.startsWith(monthKey)
    );

    const dayMap = new Map<string, TimePunch[]>();
    userPunches.forEach((p) => {
      const list = dayMap.get(p.date) || [];
      list.push(p);
      dayMap.set(p.date, list);
    });

    let totalWorkedMinutes = 0;
    let workedDays = 0;
    let fieldDays = 0;

    dayMap.forEach((punches) => {
      const sorted = [...punches].sort((a, b) => a.time.localeCompare(b.time));
      if (sorted.some((p) => p.type === 'arrivee')) workedDays++;
      if (sorted.some((p) => p.type === 'chantier' || p.siteLocation.toLowerCase().includes('chantier'))) fieldDays++;
      let arrival: Date | null = null;
      sorted.forEach((p) => {
        const dt = new Date(`${p.date}T${p.time}`);
        if (p.type === 'arrivee') {
          arrival = dt;
        } else if (p.type === 'depart' && arrival) {
          const diff = dt.getTime() - arrival.getTime();
          if (diff > 0 && diff < 16 * 3600 * 1000) {
            totalWorkedMinutes += Math.round(diff / 60000);
          }
          arrival = null;
        }
      });
    });

    const workedHours = totalWorkedMinutes / 60;
    const targetHours = activeWageConfig.workingDaysTarget * activeWageConfig.standardHoursPerDay;
    const overtimeHours = Math.max(0, workedHours - targetHours);
    const dailyRate = worker.dailyRate || 35000;
    const hourlyRate = worker.hourlyRate || 5000;
    const rateType = worker.rateType || 'journalier';

    let baseEarned = 0;
    if (rateType === 'journalier') {
      baseEarned = workedDays * dailyRate;
    } else if (rateType === 'mensuel') {
      const baseMonthly = worker.monthlyBaseSalary || 350000;
      baseEarned =
        activeWageConfig.workingDaysTarget > 0 && workedDays < activeWageConfig.workingDaysTarget
          ? Math.round((baseMonthly / activeWageConfig.workingDaysTarget) * workedDays)
          : baseMonthly;
    } else {
      baseEarned = Math.round(workedHours * hourlyRate);
    }

    const primeChantierEarned = fieldDays * activeWageConfig.primeChantierDefault;
    const overtimeBonus = Math.round(
      overtimeHours * (hourlyRate * (activeWageConfig.overtimeRateMultiplier - 1))
    );
    const totalEarned = baseEarned + primeChantierEarned + overtimeBonus;
    const totalAdvancesPaid = userPayments.reduce((s, p) => s + p.amount, 0);
    const netBalanceDue = totalEarned - totalAdvancesPaid;

    return {
      config: activeWageConfig,
      latestPayment: userPayments[0],
      summary: {
        workedDays,
        workedHours,
        overtimeHours,
        dailySalaryEarned: baseEarned,
        hourlySalaryEarned: baseEarned,
        primeChantierEarned,
        totalEarned,
        totalAdvancesPaid,
        netBalanceDue,
      },
    };
  };

  // Update generated message whenever source selections change
  useEffect(() => {
    const targetWorker = userAccounts.find((w) => w.id === selectedWorkerId) || userAccounts[0] || currentUser;
    let body = '';

    if (messageCategory === 'fiche_paie') {
      const { config: wageCfg, summary, latestPayment } = computeRealWorkerSalary(targetWorker);
      body = buildSalarySlipWhatsAppMessage(targetWorker, wageCfg, summary, latestPayment, settings.companyName);
    } else if (messageCategory === 'ordre_mission') {
      const mission = missionOrders.find((m) => m.id === selectedMissionId) || missionOrders[0];
      if (!mission) {
        body = `Aucun ordre de mission enregistré dans la base. Créez d'abord un ordre de mission ou utilisez Message Libre.`;
      } else {
        body = buildMissionOrderWhatsAppMessage(mission, settings.companyName);
      }
    } else if (messageCategory === 'facture') {
      const invoice = invoices.find((i) => i.id === selectedInvoiceId) || invoices[0];
      if (!invoice) {
        body = `Aucune facture enregistrée dans la base. Créez d'abord une facture ou utilisez Message Libre.`;
      } else {
        body = buildInvoiceWhatsAppMessage(invoice, settings);
      }
    } else if (messageCategory === 'devis') {
      const quote = quotes.find((q) => q.id === selectedQuoteId) || quotes[0];
      if (!quote) {
        body = `Aucun devis enregistré dans la base. Créez d'abord un devis ou utilisez Message Libre.`;
      } else {
        body = buildQuoteWhatsAppMessage(quote, settings);
      }
    } else if (messageCategory === 'incident') {
      const incident = siteIncidents.find((i) => i.id === selectedIncidentId) || siteIncidents[0];
      if (!incident) {
        body = `Aucun incident chantier enregistré dans la base.`;
      } else {
        body = buildIncidentAlertWhatsAppMessage(incident, settings.companyName);
      }
    } else if (messageCategory === 'pointage') {
      const punch = timePunches.find((p) => p.id === selectedPunchId) || timePunches[0];
      if (!punch) {
        body = `Aucun pointage enregistré dans la base.`;
      } else {
        body = buildTimePunchNotificationWhatsAppMessage(punch, settings.companyName);
      }
    } else {
      body = `Bonjour ${targetWorker?.name || ''},\n\nMessage officiel de ${settings.companyName} concernant vos activités en cours.\n\nMerci de confirmer la réception.`;
    }

    if (attachedDocumentId) {
      const doc = documents.find((d) => d.id === attachedDocumentId);
      if (doc) {
        const shareUrl = `${window.location.origin}/api/documents/${encodeURIComponent(doc.id)}/download`;
        body += `\n\n------------------------------------\nDocument joint : ${doc.title} (${doc.fileName})\nLien interne : ${shareUrl}`;
      }
    }

    setGeneratedMessage(body);
  }, [
    messageCategory,
    selectedWorkerId,
    selectedInvoiceId,
    selectedQuoteId,
    selectedMissionId,
    selectedIncidentId,
    selectedPunchId,
    attachedDocumentId,
    userAccounts,
    invoices,
    quotes,
    missionOrders,
    siteIncidents,
    timePunches,
    wageConfigs,
    salaryPayments,
    documents,
    settings,
    currentUser,
  ]);

  const resolvedRecipient = useMemo(() => {
    if (recipientType === 'worker') {
      const worker = userAccounts.find((w) => w.id === selectedWorkerId);
      return {
        phone: worker?.phone || '',
        name: worker?.name || 'Collaborateur',
      };
    }
    if (recipientType === 'admin') {
      return {
        phone: config.adminAlertNumber || config.businessPhoneNumber,
        name: 'Direction Krukov Tek',
      };
    }
    return {
      phone: customPhone,
      name: customName || 'Contact WhatsApp',
    };
  }, [recipientType, selectedWorkerId, userAccounts, config, customPhone, customName]);

  const cleanPhone = formatMadagascarPhone(resolvedRecipient.phone);
  const directWhatsAppHref = buildWhatsAppLink(resolvedRecipient.phone, generatedMessage);

  const persistConfig = async (updated: WhatsAppConfig, notice: string) => {
    setConfig(updated);
    try {
      if (onSaveConfig) {
        await onSaveConfig(updated);
      } else {
        await api.updateWhatsAppConfig(updated);
      }
      showNotice(notice);
    } catch (err: any) {
      setErrorBanner(err?.message || 'Impossible de sauvegarder la configuration WhatsApp.');
    }
  };

  const handleToggleAutomation = (key: keyof WhatsAppConfig) => {
    const updated = { ...config, [key]: !config[key] };
    void persistConfig(updated, 'Paramètre WhatsApp mis à jour');
  };

  const handleSaveBusinessPhone = (val: string) => {
    const updated = { ...config, businessPhoneNumber: val };
    setConfig(updated);
  };

  const handleLogDispatch = async () => {
    setErrorBanner('');
    const cat = messageCategory === 'libre' ? 'discussion' : messageCategory;
    const payload = {
      recipientName: resolvedRecipient.name,
      recipientPhone: cleanPhone || 'Non spécifié',
      category: cat as WhatsAppMessageLog['category'],
      messagePreview: generatedMessage.slice(0, 120) + (generatedMessage.length > 120 ? '...' : ''),
      directLinkUrl: directWhatsAppHref,
    };
    try {
      if (onLogMessage) {
        await onLogMessage(payload);
      } else {
        await api.logWhatsAppMessage(payload);
      }
    } catch (err) {
      console.error('Failed to record WhatsApp dispatch log', err);
    }
  };

  const handleCloudSend = async () => {
    if (!cleanPhone) {
      setErrorBanner('Veuillez renseigner un numéro de téléphone valide pour l\'envoi API Cloud.');
      return;
    }
    setIsSendingCloud(true);
    setErrorBanner('');
    try {
      await api.sendWhatsAppCloud(cleanPhone, generatedMessage);
      await handleLogDispatch();
      showNotice(`Message envoyé via WhatsApp Cloud API à ${resolvedRecipient.name}.`);
    } catch (err: any) {
      setErrorBanner(
        err?.message ||
          'WhatsApp Cloud API non configurée. Utilisez le bouton d\'envoi direct WhatsApp ci-dessus.'
      );
    } finally {
      setIsSendingCloud(false);
    }
  };

  const handleCopyText = () => {
    navigator.clipboard.writeText(generatedMessage);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const qrPhone = formatMadagascarPhone(config.businessPhoneNumber) || '261348920145';

  return (
    <div className="bg-white rounded-xl shadow-xs border border-stone-200 overflow-hidden text-left">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-[#541515] p-4 sm:p-6 text-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
            <MessageSquare className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold">Passerelle WhatsApp Business</h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                Actif
              </span>
            </div>
            <p className="text-xs text-stone-300">
              Envoi direct des bulletins de paie, ordres de mission, factures, devis, alertes et liens documentaires
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          {saveNotification && (
            <span className="text-xs bg-emerald-600 text-white px-2.5 py-1 rounded-md font-bold">
              {saveNotification}
            </span>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-lg transition cursor-pointer"
            >
              Fermer
            </button>
          )}
        </div>
      </div>

      {/* Error banner */}
      {errorBanner && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-2.5 text-xs text-rose-800 font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner('')}
            className="text-rose-700 hover:underline font-bold cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Sub Tabs */}
      <div className="flex border-b border-stone-200 bg-stone-50 px-4 pt-2 gap-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveSubTab('dispatcher')}
          className={`px-4 py-2 text-xs font-bold rounded-t-lg transition flex items-center gap-2 cursor-pointer ${
            activeSubTab === 'dispatcher'
              ? 'bg-white border-t-2 border-emerald-600 text-emerald-950 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Send className="w-3.5 h-3.5" />
          <span>Expéditeur & Envoi Direct</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('automations')}
          className={`px-4 py-2 text-xs font-bold rounded-t-lg transition flex items-center gap-2 cursor-pointer ${
            activeSubTab === 'automations'
              ? 'bg-white border-t-2 border-emerald-600 text-emerald-950 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <SettingsIcon className="w-3.5 h-3.5" />
          <span>Paramètres & Déclencheurs</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('history')}
          className={`px-4 py-2 text-xs font-bold rounded-t-lg transition flex items-center gap-2 cursor-pointer ${
            activeSubTab === 'history'
              ? 'bg-white border-t-2 border-emerald-600 text-emerald-950 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Historique Transmissions ({whatsappLogs.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('qrcode')}
          className={`px-4 py-2 text-xs font-bold rounded-t-lg transition flex items-center gap-2 cursor-pointer ${
            activeSubTab === 'qrcode'
              ? 'bg-white border-t-2 border-emerald-600 text-emerald-950 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <QrCode className="w-3.5 h-3.5" />
          <span>Lien Direct & QR Code</span>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="p-4 sm:p-6">
        {activeSubTab === 'dispatcher' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-4">
              {/* Step 1: Category & Entity Selector */}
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
                    { id: 'libre', label: 'Message Libre', icon: MessageSquare },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setMessageCategory(tab.id as any)}
                        className={`p-2 rounded-lg border text-left text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                          messageCategory === tab.id
                            ? 'bg-emerald-50 border-emerald-600 text-emerald-900 shadow-xs'
                            : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-100'
                        }`}
                      >
                        <Icon
                          className={`w-3.5 h-3.5 ${
                            messageCategory === tab.id ? 'text-emerald-600' : 'text-stone-400'
                          }`}
                        />
                        <span className="truncate">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Real record selectors */}
                {messageCategory === 'facture' && invoices.length > 0 && (
                  <select
                    value={selectedInvoiceId}
                    onChange={(e) => setSelectedInvoiceId(e.target.value)}
                    className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                  >
                    {invoices.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        Facture {inv.id} — {inv.clientName}
                      </option>
                    ))}
                  </select>
                )}

                {messageCategory === 'devis' && quotes.length > 0 && (
                  <select
                    value={selectedQuoteId}
                    onChange={(e) => setSelectedQuoteId(e.target.value)}
                    className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                  >
                    {quotes.map((q) => (
                      <option key={q.id} value={q.id}>
                        Devis {q.id} — {q.clientName}
                      </option>
                    ))}
                  </select>
                )}

                {messageCategory === 'ordre_mission' && missionOrders.length > 0 && (
                  <select
                    value={selectedMissionId}
                    onChange={(e) => setSelectedMissionId(e.target.value)}
                    className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                  >
                    {missionOrders.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.reference} — {m.clientName} ({m.destination})
                      </option>
                    ))}
                  </select>
                )}

                {messageCategory === 'incident' && siteIncidents.length > 0 && (
                  <select
                    value={selectedIncidentId}
                    onChange={(e) => setSelectedIncidentId(e.target.value)}
                    className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                  >
                    {siteIncidents.map((inc) => (
                      <option key={inc.id} value={inc.id}>
                        {inc.id} — {inc.title} ({inc.siteName})
                      </option>
                    ))}
                  </select>
                )}

                {messageCategory === 'pointage' && timePunches.length > 0 && (
                  <select
                    value={selectedPunchId}
                    onChange={(e) => setSelectedPunchId(e.target.value)}
                    className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                  >
                    {timePunches.slice(0, 30).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.date} {p.time} — {p.workerName} ({p.type})
                      </option>
                    ))}
                  </select>
                )}

                {documents.length > 0 && (
                  <div className="pt-1">
                    <label className="text-[11px] font-bold text-stone-600 block mb-1">
                      Joindre un lien documentaire (Optionnel) :
                    </label>
                    <select
                      value={attachedDocumentId}
                      onChange={(e) => setAttachedDocumentId(e.target.value)}
                      className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                    >
                      <option value="">Aucun document joint</option>
                      {documents.map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          {doc.title} ({doc.fileName})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Step 2: Recipient Selection */}
              <div className="bg-stone-50 border border-stone-200 rounded-lg p-4 space-y-3">
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wide">
                  2. Choix du destinataire WhatsApp
                </label>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRecipientType('worker')}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold border transition cursor-pointer ${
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
                    className={`py-1.5 px-3 rounded-lg text-xs font-bold border transition cursor-pointer ${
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
                    className={`py-1.5 px-3 rounded-lg text-xs font-bold border transition cursor-pointer ${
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
                      {userAccounts.map((worker) => (
                        <option key={worker.id} value={worker.id}>
                          {worker.name} ({worker.role}) -{' '}
                          {worker.phone ? formatPhoneDisplay(worker.phone) : 'Pas de téléphone'}
                        </option>
                      ))}
                    </select>

                    {(() => {
                      const sel = userAccounts.find((w) => w.id === selectedWorkerId);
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
                      Transmis directement au canal Direction :{' '}
                      <strong>{formatPhoneDisplay(config.adminAlertNumber || config.businessPhoneNumber)}</strong>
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
                <a
                  href={directWhatsAppHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (!cleanPhone && recipientType === 'custom') {
                      setErrorBanner('Veuillez saisir un numéro WhatsApp ou choisir un contact dans WhatsApp Web.');
                    }
                    void handleLogDispatch();
                  }}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs shadow-xs transition flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>Ouvrir dans WhatsApp (Message pré-rempli)</span>
                </a>

                <button
                  type="button"
                  onClick={handleCloudSend}
                  disabled={isSendingCloud}
                  className="w-full py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-lg font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Cloud className="w-4 h-4 text-emerald-400" />
                  <span>{isSendingCloud ? 'Envoi via Cloud API...' : 'Envoyer via WhatsApp Cloud API (Serveur)'}</span>
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleCopyText}
                    className="flex-1 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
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

            {/* Right Column: Editable Preview */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-700 uppercase tracking-wide flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-emerald-600" />
                  Aperçu et Personnalisation du Message
                </span>
                <span className="text-[10px] text-stone-500">Modifiable avant envoi</span>
              </div>

              <div className="bg-[#e5ddd5] rounded-xl border border-stone-300 p-4 min-h-[340px] flex flex-col justify-between shadow-inner">
                <div className="self-end w-full max-w-[95%] bg-[#dcf8c6] text-stone-900 rounded-lg rounded-tr-none p-3.5 shadow-sm space-y-2">
                  <div className="text-[10px] text-emerald-800 font-bold flex items-center justify-between border-b border-emerald-200/50 pb-1">
                    <span>{settings.companyName} WhatsApp</span>
                    <span>Destinataire : {resolvedRecipient.name}</span>
                  </div>

                  <textarea
                    value={generatedMessage}
                    onChange={(e) => setGeneratedMessage(e.target.value)}
                    rows={14}
                    className="w-full bg-transparent text-xs leading-relaxed text-stone-900 focus:outline-none resize-y font-sans"
                  />

                  <div className="flex justify-end items-center gap-1 text-[9px] text-stone-500 pt-1">
                    <span>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <CheckCheck className="w-3.5 h-3.5 text-blue-600" />
                  </div>
                </div>

                <div className="text-center pt-3 text-[10px] text-stone-600 font-mono">
                  Envoi via api.whatsapp.com ou Meta Cloud API (si configuré côté serveur)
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
                Préférences de Préparation WhatsApp
              </h3>
              <p className="text-xs text-stone-600">
                Activez les modèles automatiques proposés après les actions métier. L'envoi Cloud API direct requiert WHATSAPP_CLOUD_TOKEN et WHATSAPP_PHONE_NUMBER_ID dans le fichier d'environnement serveur.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="bg-white p-4 rounded-lg border border-stone-200 shadow-2xs flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-emerald-600" />
                      <span className="text-xs font-bold text-stone-900">Avis de Salaire / Clôture Fin de Mois</span>
                    </div>
                    <p className="text-[11px] text-stone-500">
                      Prépare le récapitulatif de paie réel calculé depuis les pointages et versements.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.autoSendSalaryPayslip}
                    onChange={() => handleToggleAutomation('autoSendSalaryPayslip')}
                    className="w-4 h-4 text-emerald-600 rounded border-stone-300 mt-1 cursor-pointer"
                  />
                </div>

                <div className="bg-white p-4 rounded-lg border border-stone-200 shadow-2xs flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-emerald-600" />
                      <span className="text-xs font-bold text-stone-900">Ordre de Mission & Liste Outillage</span>
                    </div>
                    <p className="text-[11px] text-stone-500">
                      Transmet la feuille de mission, le lieu et les équipements assignés au chef d'équipe.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.autoSendMissions}
                    onChange={() => handleToggleAutomation('autoSendMissions')}
                    className="w-4 h-4 text-emerald-600 rounded border-stone-300 mt-1 cursor-pointer"
                  />
                </div>

                <div className="bg-white p-4 rounded-lg border border-stone-200 shadow-2xs flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      <span className="text-xs font-bold text-stone-900">Alertes Incidents Critiques Chantiers</span>
                    </div>
                    <p className="text-[11px] text-stone-500">
                      Prépare les alertes d'incidents terrain avec coordonnées GPS vers la Direction.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.autoSendIncidents}
                    onChange={() => handleToggleAutomation('autoSendIncidents')}
                    className="w-4 h-4 text-emerald-600 rounded border-stone-300 mt-1 cursor-pointer"
                  />
                </div>

                <div className="bg-white p-4 rounded-lg border border-stone-200 shadow-2xs flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-emerald-600" />
                      <span className="text-xs font-bold text-stone-900">Récépissé de Pointage Horodaté</span>
                    </div>
                    <p className="text-[11px] text-stone-500">
                      Génère le récapitulatif de pointage scellé pour confirmation directe.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.autoSendPointage}
                    onChange={() => handleToggleAutomation('autoSendPointage')}
                    className="w-4 h-4 text-emerald-600 rounded border-stone-300 mt-1 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-bold text-stone-900">Numéros WhatsApp de l'Entreprise</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                <div>
                  <label className="text-[11px] font-bold text-stone-600">Numéro Officiel Krukov Tek :</label>
                  <input
                    type="text"
                    value={config.businessPhoneNumber}
                    onChange={(e) => handleSaveBusinessPhone(e.target.value)}
                    className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-mono text-stone-900"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-stone-600">Numéro d'Alerte Direction :</label>
                  <input
                    type="text"
                    value={config.adminAlertNumber || ''}
                    onChange={(e) => setConfig({ ...config, adminAlertNumber: e.target.value })}
                    placeholder="+261 34 00 000 00"
                    className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-mono text-stone-900"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => void persistConfig(config, 'Numéros WhatsApp enregistrés en base')}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                Enregistrer les numéros
              </button>
            </div>
          </div>
        )}

        {/* SUBTAB 3: HISTORY LOGS */}
        {activeSubTab === 'history' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-stone-700 uppercase tracking-wide">
                Journal des Messages WhatsApp ({whatsappLogs.length})
              </h3>
            </div>

            {whatsappLogs.length === 0 ? (
              <div className="bg-stone-50 border border-stone-200 rounded-xl p-8 text-center text-stone-500 text-xs">
                Aucun message WhatsApp n'a encore été journalisé depuis cette passerelle.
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
                      <th className="py-2.5 px-3 text-right">Lien</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 font-medium">
                    {whatsappLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-stone-50">
                        <td className="py-2.5 px-3 text-stone-500 whitespace-nowrap">
                          {log.date} à {log.time}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-stone-900">{log.recipientName}</td>
                        <td className="py-2.5 px-3 font-mono text-stone-600">
                          {formatPhoneDisplay(log.recipientPhone)}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 uppercase">
                            {log.category.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-stone-600 max-w-xs truncate">{log.messagePreview}</td>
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

        {/* SUBTAB 4: QR CODE & DIRECT LINK */}
        {activeSubTab === 'qrcode' && (
          <div className="max-w-md mx-auto bg-stone-50 border border-stone-200 rounded-xl p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <QrCode className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-bold text-stone-900">Contact Direct WhatsApp {settings.companyName}</h3>
              <p className="text-xs text-stone-600">
                Scannez ce code QR depuis un smartphone pour ouvrir directement une conversation WhatsApp avec le numéro de l'entreprise ({formatPhoneDisplay(config.businessPhoneNumber)}).
              </p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-stone-300 shadow-xs inline-block">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
                  `https://wa.me/${qrPhone}`
                )}`}
                alt="QR Code WhatsApp"
                className="w-48 h-48 mx-auto"
              />
            </div>

            <div className="pt-2">
              <a
                href={`https://wa.me/${qrPhone}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition"
              >
                <ExternalLink className="w-4 h-4" />
                Ouvrir wa.me/{qrPhone}
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
