import React, { useState, useMemo } from 'react';
import { UserAccount, TimePunch, WorkerSalaryPayment, CompanySettings, MonthlyWageConfig } from '../types';
import { 
  BookOpen, 
  DollarSign, 
  Clock, 
  Calendar, 
  Shield, 
  Lock, 
  Plus, 
  Edit3, 
  CheckCircle2, 
  FileText, 
  Download, 
  User, 
  CreditCard, 
  AlertCircle, 
  Check, 
  Search,
  ArrowDownRight,
  ArrowUpRight,
  Printer,
  ArrowLeft,
  Users,
  Settings as SettingsIcon,
  Layers,
  ChevronRight,
  TrendingUp,
  MessageSquare,
  Send,
  X
} from 'lucide-react';
import { formatAriary, formatDateTimeFR } from '../utils';
import { 
  buildSalarySlipWhatsAppMessage, 
  buildWhatsAppLink, 
  formatPhoneDisplay 
} from '../services/whatsappService';

interface TeamWageLedgerProps {
  userAccounts: UserAccount[];
  timePunches: TimePunch[];
  salaryPayments: WorkerSalaryPayment[];
  currentUser: UserAccount;
  settings: CompanySettings;
  wageConfigs?: MonthlyWageConfig[];
  onSaveWageConfig?: (config: MonthlyWageConfig) => Promise<void>;
  onUpdateWorkerRate: (userId: string, rates: { hourlyRate?: number; dailyRate?: number; rateType?: 'horaire' | 'journalier' | 'mensuel'; monthlyBaseSalary?: number }) => Promise<void>;
  onAddSalaryPayment: (payment: WorkerSalaryPayment) => Promise<void>;
  onLogWhatsApp?: (payload: {
    recipientName: string;
    recipientPhone: string;
    category: 'fiche_paie';
    messagePreview: string;
    directLinkUrl: string;
  }) => Promise<void>;
}

export default function TeamWageLedger({
  userAccounts,
  timePunches,
  salaryPayments,
  currentUser,
  settings,
  wageConfigs = [],
  onSaveWageConfig,
  onUpdateWorkerRate,
  onAddSalaryPayment,
  onLogWhatsApp
}: TeamWageLedgerProps) {
  const isAdmin = currentUser.role === 'admin';
  
  // Navigation Subtabs
  const [activeTab, setActiveTab] = useState<'monthly_closing' | 'individual_ledger' | 'role_rates'>('monthly_closing');

  // Inline feedback banner (replaces window.alert)
  const [statusNotice, setStatusNotice] = useState<string>('');
  const [errorNotice, setErrorNotice] = useState<string>('');

  const showNotice = (msg: string) => {
    setErrorNotice('');
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(''), 3500);
  };

  // Month Configuration (Target set by Admin)
  const currentMonthKey = new Date().toISOString().slice(0, 7); // e.g. "2026-08"
  const currentMonthName = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date());

  const defaultMonthConfig: MonthlyWageConfig = {
    monthKey: currentMonthKey,
    monthLabel: `Mois de ${currentMonthName}`,
    workingDaysTarget: 22,
    standardHoursPerDay: 8,
    overtimeRateMultiplier: 1.25,
    primeChantierDefault: 5000,
    updatedAt: new Date().toISOString(),
    updatedBy: currentUser.name
  };

  const [monthlyConfig, setMonthlyConfig] = useState<MonthlyWageConfig>(() => {
    return wageConfigs.find(c => c.monthKey === currentMonthKey) || defaultMonthConfig;
  });

  React.useEffect(() => {
    const matched = wageConfigs.find(c => c.monthKey === currentMonthKey);
    if (matched) {
      setMonthlyConfig(matched);
    }
  }, [wageConfigs, currentMonthKey]);

  const [showConfigModal, setShowConfigModal] = useState(false);
  const [targetDaysInput, setTargetDaysInput] = useState(monthlyConfig.workingDaysTarget);
  const [standardHoursInput, setStandardHoursInput] = useState(monthlyConfig.standardHoursPerDay);

  const handleSaveMonthlyConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const updated: MonthlyWageConfig = {
      ...monthlyConfig,
      workingDaysTarget: Number(targetDaysInput) || 22,
      standardHoursPerDay: Number(standardHoursInput) || 8,
      updatedAt: new Date().toISOString(),
      updatedBy: currentUser.name
    };
    setMonthlyConfig(updated);
    try {
      if (onSaveWageConfig) {
        await onSaveWageConfig(updated);
      }
      setShowConfigModal(false);
      showNotice('Paramètres du mois enregistrés.');
    } catch (err: any) {
      console.error(err);
      setErrorNotice(err?.message || 'Erreur lors de la sauvegarde des paramètres du mois.');
    }
  };

  // Selected Worker View for Individual Ledger
  const [selectedUserId, setSelectedUserId] = useState<string>(
    isAdmin ? (userAccounts[0]?.id || currentUser.id) : currentUser.id
  );

  // Rate Editing Modal (Admin Only)
  const [showRateModal, setShowRateModal] = useState(false);
  const [rateModalTargetUser, setRateModalTargetUser] = useState<UserAccount | null>(null);
  const [editingHourlyRate, setEditingHourlyRate] = useState<number>(5000);
  const [editingDailyRate, setEditingDailyRate] = useState<number>(35000);
  const [editingRateType, setEditingRateType] = useState<'horaire' | 'journalier' | 'mensuel'>('journalier');
  const [editingMonthlySalary, setEditingMonthlySalary] = useState<number>(350000);
  const [isSavingRate, setIsSavingRate] = useState(false);

  // Payment Settlement Modal (Admin Only)
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentTargetUser, setPaymentTargetUser] = useState<UserAccount | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number>(50000);
  const [paymentType, setPaymentType] = useState<WorkerSalaryPayment['type']>('salaire_complet');
  const [paymentMethod, setPaymentMethod] = useState<WorkerSalaryPayment['paymentMethod']>('mvola');
  const [paymentPeriod, setPaymentPeriod] = useState(`Solde Fin de Mois - ${currentMonthName}`);
  const [paymentNote, setPaymentNote] = useState('');
  const [isSavingPayment, setIsSavingPayment] = useState(false);

  // Printable Payslip Modal
  const [payslipUser, setPayslipUser] = useState<UserAccount | null>(null);

  // Calculate work metrics for ANY given user
  const getUserMetrics = (user: UserAccount) => {
    const userPunches = timePunches.filter(p => 
      (p.workerId === user.id || p.workerName.toLowerCase() === user.name.toLowerCase()) &&
      p.date.startsWith(currentMonthKey)
    );

    const userPayments = salaryPayments.filter(p => 
      (p.workerId === user.id || p.matricule === user.matricule) &&
      (p.date.startsWith(currentMonthKey) || p.periodLabel.includes(monthlyConfig.monthLabel) || p.periodLabel.includes(currentMonthKey))
    );

    // Group punches by date
    const dayMap = new Map<string, TimePunch[]>();
    userPunches.forEach(punch => {
      const existing = dayMap.get(punch.date) || [];
      existing.push(punch);
      dayMap.set(punch.date, existing);
    });

    let totalWorkedMinutes = 0;
    let daysPresentCount = 0;
    let fieldMissionDaysCount = 0;

    dayMap.forEach((punches) => {
      const sorted = punches.sort((a, b) => a.time.localeCompare(b.time));
      const hasArrival = sorted.some(p => p.type === 'arrivee');
      if (hasArrival) daysPresentCount++;

      const isFieldDay = sorted.some(p => p.type === 'chantier' || p.siteLocation.toLowerCase().includes('chantier'));
      if (isFieldDay) fieldMissionDaysCount++;

      let arrivalTime: Date | null = null;
      sorted.forEach(p => {
        const pDate = new Date(`${p.date}T${p.time}`);
        if (p.type === 'arrivee') {
          arrivalTime = pDate;
        } else if (p.type === 'depart' && arrivalTime) {
          const diffMs = pDate.getTime() - arrivalTime.getTime();
          if (diffMs > 0 && diffMs < 16 * 3600 * 1000) {
            totalWorkedMinutes += Math.round(diffMs / 60000);
          }
          arrivalTime = null;
        }
      });
    });

    const totalWorkedHours = totalWorkedMinutes / 60;
    const standardTargetHours = monthlyConfig.workingDaysTarget * monthlyConfig.standardHoursPerDay;
    const overtimeHours = Math.max(0, totalWorkedHours - standardTargetHours);

    // Rate calculations
    const hourlyRate = user.hourlyRate || 5000;
    const dailyRate = user.dailyRate || 35000;
    const rateType = user.rateType || 'journalier';

    let baseGrossEarned = 0;
    if (rateType === 'journalier') {
      baseGrossEarned = daysPresentCount * dailyRate;
    } else if (rateType === 'mensuel') {
      // Prorata of days present if less than target
      const baseMonthly = user.monthlyBaseSalary || 350000;
      if (monthlyConfig.workingDaysTarget > 0 && daysPresentCount < monthlyConfig.workingDaysTarget) {
        baseGrossEarned = Math.round((baseMonthly / monthlyConfig.workingDaysTarget) * daysPresentCount);
      } else {
        baseGrossEarned = baseMonthly;
      }
    } else {
      // Hourly
      baseGrossEarned = Math.round(totalWorkedHours * hourlyRate);
    }

    // Additional allowances (Field mission prime)
    const primeChantier = fieldMissionDaysCount * monthlyConfig.primeChantierDefault;
    const overtimeBonus = Math.round(overtimeHours * (hourlyRate * (monthlyConfig.overtimeRateMultiplier - 1)));
    const totalGrossEarned = baseGrossEarned + primeChantier + overtimeBonus;

    // Payments already made
    const totalPaid = userPayments.reduce((sum, p) => sum + p.amount, 0);
    const balanceDue = totalGrossEarned - totalPaid;

    const presencePercent = monthlyConfig.workingDaysTarget > 0 
      ? Math.round((daysPresentCount / monthlyConfig.workingDaysTarget) * 100)
      : 100;

    return {
      daysPresentCount,
      fieldMissionDaysCount,
      totalWorkedHours,
      overtimeHours,
      presencePercent,
      rateType,
      dailyRate,
      hourlyRate,
      baseGrossEarned,
      primeChantier,
      overtimeBonus,
      totalGrossEarned,
      totalPaid,
      balanceDue,
      userPayments,
      userPunches
    };
  };

  // Team-wide aggregated metrics
  const teamPayrollSummary = useMemo(() => {
    const activeStaff = userAccounts.filter(u => u.active);
    const summaries = activeStaff.map(user => {
      const m = getUserMetrics(user);
      return {
        user,
        metrics: m
      };
    });

    const totalGrossTeam = summaries.reduce((acc, s) => acc + s.metrics.totalGrossEarned, 0);
    const totalPaidTeam = summaries.reduce((acc, s) => acc + s.metrics.totalPaid, 0);
    const totalRemainingTeam = summaries.reduce((acc, s) => acc + Math.max(0, s.metrics.balanceDue), 0);
    const totalDaysWorkedTeam = summaries.reduce((acc, s) => acc + s.metrics.daysPresentCount, 0);
    const totalHoursWorkedTeam = summaries.reduce((acc, s) => acc + s.metrics.totalWorkedHours, 0);

    return {
      summaries,
      totalGrossTeam,
      totalPaidTeam,
      totalRemainingTeam,
      totalDaysWorkedTeam,
      totalHoursWorkedTeam
    };
  }, [userAccounts, timePunches, salaryPayments, monthlyConfig]);

  // Target User for Individual View
  const targetUser = userAccounts.find(u => u.id === (isAdmin ? selectedUserId : currentUser.id)) || currentUser;
  const targetMetrics = getUserMetrics(targetUser);

  // Open Rate Modal
  const handleOpenRateModal = (user: UserAccount) => {
    if (!isAdmin) return;
    setRateModalTargetUser(user);
    setEditingHourlyRate(user.hourlyRate || 5000);
    setEditingDailyRate(user.dailyRate || 35000);
    setEditingRateType(user.rateType || 'journalier');
    setEditingMonthlySalary(user.monthlyBaseSalary || 350000);
    setShowRateModal(true);
  };

  // Save Rate
  const handleSaveRates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !rateModalTargetUser) return;
    setIsSavingRate(true);
    try {
      await onUpdateWorkerRate(rateModalTargetUser.id, {
        hourlyRate: Number(editingHourlyRate),
        dailyRate: Number(editingDailyRate),
        rateType: editingRateType,
        monthlyBaseSalary: Number(editingMonthlySalary)
      });
      setShowRateModal(false);
      showNotice(`Tarifs mis à jour avec succès pour ${rateModalTargetUser.name}.`);
    } catch (err) {
      console.error(err);
      setErrorNotice('Erreur lors de la mise à jour des tarifs.');
    } finally {
      setIsSavingRate(false);
    }
  };

  // Open Payment Settlement Modal
  const handleOpenPaymentModal = (user: UserAccount, suggestedAmount?: number) => {
    if (!isAdmin) return;
    setPaymentTargetUser(user);
    const m = getUserMetrics(user);
    const amount = suggestedAmount !== undefined ? suggestedAmount : Math.max(0, m.balanceDue);
    setPaymentAmount(amount > 0 ? amount : 50000);
    setPaymentType(amount === m.balanceDue ? 'salaire_complet' : 'acompte');
    setPaymentPeriod(`Mois de ${currentMonthName}`);
    setShowPaymentModal(true);
  };

  // Save Payment
  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !paymentTargetUser) return;
    if (paymentAmount <= 0) {
      setErrorNotice('Veuillez spécifier un montant supérieur à 0.');
      return;
    }

    setIsSavingPayment(true);
    try {
      const now = new Date();
      const count = salaryPayments.length + 1;
      const m = getUserMetrics(paymentTargetUser);

      const newPayment: WorkerSalaryPayment = {
        id: `PAY-${now.getFullYear()}-${count.toString().padStart(3, '0')}`,
        workerId: paymentTargetUser.id,
        workerName: paymentTargetUser.name,
        matricule: paymentTargetUser.matricule,
        date: now.toISOString().split('T')[0],
        time: now.toTimeString().split(' ')[0],
        type: paymentType,
        amount: Number(paymentAmount),
        periodLabel: paymentPeriod,
        workedHours: Math.round(m.totalWorkedHours * 10) / 10,
        paymentMethod,
        recordedBy: currentUser.name,
        note: paymentNote
      };

      await onAddSalaryPayment(newPayment);
      setShowPaymentModal(false);
      setPaymentNote('');
      showNotice(`Versement de ${formatAriary(paymentAmount)} enregistré pour ${paymentTargetUser.name}.`);
    } catch (err) {
      console.error(err);
      setErrorNotice('Erreur lors de l\'enregistrement du versement.');
    } finally {
      setIsSavingPayment(false);
    }
  };

  function getRoleLabel(role: string): string {
    switch (role) {
      case 'admin': return 'Directeur Général / Admin';
      case 'secretaire': return 'Secrétariat & Gestion';
      case 'chef_equipe': return 'Chef d\'Équipe Terrain';
      case 'equipe_terrain': return 'Technicien Équipe Terrain';
      case 'employe': return 'Technicien Atelier';
      case 'stagiaire': return 'Stagiaire Technique';
      default: return role;
    }
  }

  function getPayslipWhatsAppPayload(targetUser: UserAccount) {
    const metrics = getUserMetrics(targetUser);
    const latestPayment = metrics.userPayments[0];
    const message = buildSalarySlipWhatsAppMessage(
      targetUser,
      monthlyConfig,
      {
        workedDays: metrics.daysPresentCount,
        workedHours: metrics.totalWorkedHours,
        overtimeHours: metrics.overtimeHours,
        dailySalaryEarned: metrics.baseGrossEarned,
        hourlySalaryEarned: metrics.baseGrossEarned,
        primeChantierEarned: metrics.primeChantier,
        totalEarned: metrics.totalGrossEarned,
        totalAdvancesPaid: metrics.totalPaid,
        netBalanceDue: metrics.balanceDue
      },
      latestPayment,
      settings.companyName
    );
    const url = buildWhatsAppLink(targetUser.phone || '', message);
    return { message, url };
  }

  // PRINT VIEW: OFFICIAL A4 PAYSLIP
  if (payslipUser) {
    const payslipMetrics = getUserMetrics(payslipUser);
    const payslipWa = getPayslipWhatsAppPayload(payslipUser);

    return (
      <div className="bg-stone-100 min-h-screen py-6 px-2 sm:px-4 text-stone-900 font-sans print:p-0 print:bg-white text-left">
        
        {/* Print Controls Top Bar */}
        <div className="max-w-3xl mx-auto mb-4 flex flex-wrap justify-between items-center gap-2 print:hidden bg-white p-3 rounded-lg border border-stone-300 shadow-sm">
          <button
            onClick={() => setPayslipUser(null)}
            className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Retour aux Salaires</span>
          </button>

          <div className="flex items-center gap-2">
            <a
              href={payslipWa.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                onLogWhatsApp?.({
                  recipientName: payslipUser.name,
                  recipientPhone: payslipUser.phone || 'Non spécifié',
                  category: 'fiche_paie',
                  messagePreview: payslipWa.message.slice(0, 120),
                  directLinkUrl: payslipWa.url
                });
              }}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold transition cursor-pointer shadow-xs flex items-center gap-1.5"
              title="Envoyer l'Avis de Salaire au Collaborateur par WhatsApp"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Transmettre par WhatsApp</span>
            </a>
            
            <button
              onClick={() => window.print()}
              className="px-4 py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded text-xs font-bold transition cursor-pointer shadow-xs flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimer le Bulletin de Paie (A4)</span>
            </button>
          </div>
        </div>

        {/* A4 Payslip Sheet */}
        <div className="max-w-[210mm] mx-auto bg-white p-8 sm:p-12 border border-stone-300 shadow-md print:shadow-none print:border-none print:p-8 space-y-6 text-stone-900 text-xs leading-relaxed">
          
          {/* Header */}
          <div className="border-b-2 border-stone-900 pb-4 flex justify-between items-start">
            <div className="space-y-1">
              <h1 className="text-xl font-black text-stone-950 tracking-tight uppercase">
                {settings.companyName || 'KRUKOV TEK'}
              </h1>
              <p className="text-[11px] font-bold text-[#541515] uppercase tracking-wider">
                Ingénierie Électronique, Systèmes Solaires & Réseaux
              </p>
              <p className="text-[10px] text-stone-600">
                {settings.address || 'Lot 0704b41BIS ANTSEVA, Antsirabe, Madagascar'}
              </p>
              <p className="text-[10px] font-mono text-stone-600">
                Tél : {settings.phone || '033 51 848 75'} • Email : {settings.email || 'krukovtek@gmail.com'}
              </p>
              <p className="text-[9px] font-mono text-stone-500">
                NIF : {settings.nif || '401 86 122 96'} • STAT : {settings.stat || '63122 12 2024 0 01200'}
              </p>
            </div>

            <div className="text-right space-y-1 border-l-2 border-stone-200 pl-4">
              <span className="text-[10px] font-bold uppercase tracking-widest text-stone-500 block">
                DOCUMENT OFFICIEL
              </span>
              <p className="text-base font-bold font-mono text-stone-950">
                BULLETIN DE PAIE
              </p>
              <p className="text-[10px] text-stone-600 font-mono">
                Période : {monthlyConfig.monthLabel}
              </p>
              <p className="text-[9px] text-stone-400 font-mono">
                Émis le {new Date().toLocaleDateString('fr-FR')}
              </p>
            </div>
          </div>

          {/* Employee & Target Grid */}
          <div className="grid grid-cols-2 gap-4 border border-stone-300 p-4 rounded bg-stone-50/50">
            <div className="space-y-1">
              <span className="text-[9px] font-bold text-stone-500 uppercase block">Informations Salarié :</span>
              <p className="text-sm font-bold text-stone-950">{payslipUser.name}</p>
              <p className="text-xs text-stone-700 font-medium">{getRoleLabel(payslipUser.role)}</p>
              <p className="text-[10px] text-stone-600 font-mono">Matricule : {payslipUser.matricule}</p>
              {payslipUser.cin && <p className="text-[10px] text-stone-600 font-mono">CIN : {payslipUser.cin}</p>}
              {payslipUser.phone && <p className="text-[10px] text-stone-600 font-mono">Tél : {payslipUser.phone}</p>}
            </div>

            <div className="space-y-1 border-l border-stone-200 pl-4">
              <span className="text-[9px] font-bold text-stone-500 uppercase block">Barème & Quota Mensuel Admin :</span>
              <p className="text-xs font-semibold text-stone-900">
                Quota posé par l'Admin : <span className="font-bold font-mono">{monthlyConfig.workingDaysTarget} jours ouvrés</span> ({monthlyConfig.workingDaysTarget * monthlyConfig.standardHoursPerDay}h)
              </p>
              <p className="text-xs text-stone-900">
                Jours Réalisés par Pointage : <span className="font-bold font-mono text-emerald-800">{payslipMetrics.daysPresentCount} jour(s)</span> ({payslipMetrics.presencePercent}%)
              </p>
              <p className="text-xs text-stone-900">
                Heures Effectuées : <span className="font-bold font-mono">{payslipMetrics.totalWorkedHours.toFixed(1)} h</span>
              </p>
              <p className="text-[10px] font-mono text-stone-600">
                Tarif Journalier Appliqué : {formatAriary(payslipMetrics.dailyRate)}/jour
              </p>
            </div>
          </div>

          {/* Salary Breakdown Table */}
          <div className="border border-stone-300 rounded overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stone-900 text-white font-bold font-mono text-[10px] uppercase">
                  <th className="py-2.5 px-3">Rubrique de Rémunération</th>
                  <th className="py-2.5 px-3 text-center">Base / Unité</th>
                  <th className="py-2.5 px-3 text-right">Taux / Tarif</th>
                  <th className="py-2.5 px-3 text-right">Montant (Ariary)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                <tr>
                  <td className="py-2.5 px-3 font-semibold text-stone-900">
                    Salaire de Base Réalisé (Présence & Pointages)
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono">
                    {payslipMetrics.rateType === 'journalier' ? `${payslipMetrics.daysPresentCount} jours` : `${payslipMetrics.totalWorkedHours.toFixed(1)} h`}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {payslipMetrics.rateType === 'journalier' ? formatAriary(payslipMetrics.dailyRate) : formatAriary(payslipMetrics.hourlyRate)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-stone-950">
                    {formatAriary(payslipMetrics.baseGrossEarned)}
                  </td>
                </tr>

                {payslipMetrics.primeChantier > 0 && (
                  <tr>
                    <td className="py-2 px-3 font-semibold text-stone-900">
                      Indemnités / Primes de Chantiers Extérieurs
                    </td>
                    <td className="py-2 px-3 text-center font-mono">
                      {payslipMetrics.fieldMissionDaysCount} intervention(s)
                    </td>
                    <td className="py-2 px-3 text-right font-mono">
                      {formatAriary(monthlyConfig.primeChantierDefault)}/j
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-stone-950">
                      +{formatAriary(payslipMetrics.primeChantier)}
                    </td>
                  </tr>
                )}

                {payslipMetrics.overtimeBonus > 0 && (
                  <tr>
                    <td className="py-2 px-3 font-semibold text-stone-900">
                      Majoration Heures Supplémentaires (+25%)
                    </td>
                    <td className="py-2 px-3 text-center font-mono">
                      {payslipMetrics.overtimeHours.toFixed(1)} h
                    </td>
                    <td className="py-2 px-3 text-right font-mono">
                      {formatAriary(payslipMetrics.hourlyRate * 0.25)}/h
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-stone-950">
                      +{formatAriary(payslipMetrics.overtimeBonus)}
                    </td>
                  </tr>
                )}

                <tr className="bg-stone-50 font-bold">
                  <td className="py-2.5 px-3 text-stone-900" colSpan={3}>
                    TOTAL BRUT DU MOIS
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-black text-stone-950">
                    {formatAriary(payslipMetrics.totalGrossEarned)}
                  </td>
                </tr>

                {payslipMetrics.totalPaid > 0 && (
                  <tr className="text-amber-900">
                    <td className="py-2 px-3" colSpan={3}>
                      Déduction : Acomptes & Avances sur Salaire déjà perçus ({payslipMetrics.userPayments.length} versement(s))
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold">
                      -{formatAriary(payslipMetrics.totalPaid)}
                    </td>
                  </tr>
                )}

                <tr className="bg-[#541515] text-white font-black text-sm">
                  <td className="py-3 px-3 uppercase tracking-wider" colSpan={3}>
                    NET À PAYER EN FIN DE MOIS
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-base">
                    {formatAriary(Math.max(0, payslipMetrics.balanceDue))}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Signatures & Certification stamps */}
          <div className="pt-6 border-t-2 border-stone-300 grid grid-cols-2 gap-8 text-center text-xs">
            <div className="space-y-12">
              <span className="font-bold text-stone-800 uppercase text-[10px] block">
                Signature du Salarié (Pour Acquit)
              </span>
              {payslipUser.signatureDataUrl ? (
                <div className="flex flex-col items-center">
                  <img src={payslipUser.signatureDataUrl} alt="Signature Salarié" className="h-14 object-contain" />
                  <span className="text-[9px] text-stone-500 font-mono">Signé électroniquement le {payslipUser.signedDate || '2026'}</span>
                </div>
              ) : (
                <p className="text-stone-400 text-[10px] italic">(Signature manuscrite ou électronique)</p>
              )}
            </div>

            <div className="space-y-12 border-l border-stone-200 pl-4">
              <div>
                <span className="font-bold text-stone-900 uppercase text-[10px] block">
                  La Direction Générale — Krukov Tek
                </span>
                <span className="text-[10px] font-semibold text-stone-700 block">
                  {settings.ownerName || 'TSINJO Anderson'}
                </span>
              </div>
              <div className="border border-dashed border-stone-400 p-2 rounded text-[9px] text-stone-500 font-mono">
                [ Cachet & Signature de l'Entreprise ]
              </div>
            </div>
          </div>

          {/* Footer note */}
          <div className="border-t border-stone-200 pt-3 text-center text-[9px] text-stone-500 space-y-0.5">
            <p>Conforme à la législation du travail à Madagascar. Document à conserver sans limitation de durée.</p>
            <p className="font-mono">Fait à Antsirabe, le {new Date().toLocaleDateString('fr-FR')}</p>
          </div>

        </div>

      </div>
    );
  }

  return (
    <div className="space-y-5 text-left font-sans text-stone-900" id="team-wage-ledger">
      
      {/* Top Header */}
      <div className="bg-stone-900 text-stone-100 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-stone-800 shadow-md">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
              RÉMUNÉRATION, POINTAGE & TARIFS JOURNALIERS
            </span>
            <span className="text-[10px] text-stone-400 font-mono">• Conforme Règlementation Madagascar</span>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white uppercase mt-0.5 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-amber-400" />
            {isAdmin ? "Gestion des Salaires & Rémunération Équipe" : "Mon Suivi de Salaire & Heures Travaillées"}
          </h1>
          <p className="text-xs text-stone-300 mt-1">
            Calcul automatique du salaire mensuel selon le barème fixé par l'Admin, les heures de travail réelles et le quota de jours ouvrés posé pour le mois.
          </p>
        </div>

        {/* Subtabs Switcher */}
        <div className="flex flex-wrap items-center gap-1.5 bg-stone-800 border border-stone-700 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('monthly_closing')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'monthly_closing' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-300 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Clôture Fin de Mois Équipe</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('individual_ledger')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'individual_ledger' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-300 hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Livre Individuel Collaborateur</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('role_rates')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'role_rates' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-300 hover:text-white'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Barème Admin</span>
            </button>
          )}
        </div>
      </div>

      {statusNotice && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs text-emerald-800 font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {errorNotice && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5 text-xs text-rose-800 font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorNotice}</span>
          </div>
          <button type="button" onClick={() => setErrorNotice('')} className="text-rose-700 hover:underline font-bold cursor-pointer">
            Fermer
          </button>
        </div>
      )}

      {/* SUBTAB 1: MONTHLY TEAM CLOSING & WAGE SUMMARY */}
      {activeTab === 'monthly_closing' && (
        <div className="space-y-4">
          
          {/* Admin Month Target & Quota Banner */}
          <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">
                  Période Active :
                </span>
                <span className="font-bold text-stone-950 font-mono text-sm">
                  {monthlyConfig.monthLabel}
                </span>
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded-full">
                  En cours
                </span>
              </div>
              <p className="text-xs text-stone-600">
                Nombre de jours ouvrés posé par l'Admin : <strong className="text-stone-900 font-mono">{monthlyConfig.workingDaysTarget} jours</strong> ({monthlyConfig.workingDaysTarget * monthlyConfig.standardHoursPerDay} heures standard) • Majoration Heures Sup : <strong>+{Math.round((monthlyConfig.overtimeRateMultiplier - 1) * 100)}%</strong>
              </p>
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setTargetDaysInput(monthlyConfig.workingDaysTarget);
                  setStandardHoursInput(monthlyConfig.standardHoursPerDay);
                  setShowConfigModal(true);
                }}
                className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-stone-300 shrink-0"
              >
                <SettingsIcon className="w-3.5 h-3.5 text-stone-600" />
                <span>Fixer Quota Jours / Heures (Admin)</span>
              </button>
            )}
          </div>

          {/* Team Aggregated Financial Overview Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white border border-stone-200 p-4 rounded-xl shadow-xs space-y-1">
              <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                Total Jours Travaillés Équipe
              </span>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-black text-stone-950 font-mono">
                  {teamPayrollSummary.totalDaysWorkedTeam} j
                </span>
                <span className="text-xs text-stone-500 font-bold font-mono">
                  {teamPayrollSummary.totalHoursWorkedTeam.toFixed(1)} h
                </span>
              </div>
              <span className="text-[10px] text-stone-400 block">Pointages vérifiés et scellés</span>
            </div>

            <div className="bg-white border border-stone-200 p-4 rounded-xl shadow-xs space-y-1">
              <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                Masse Salariale Brute du Mois
              </span>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-black text-stone-950 font-mono">
                  {formatAriary(teamPayrollSummary.totalGrossTeam)}
                </span>
              </div>
              <span className="text-[10px] text-stone-400 block">Selon barème et tarifs journaliers</span>
            </div>

            <div className="bg-white border border-stone-200 p-4 rounded-xl shadow-xs space-y-1">
              <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">
                Acomptes Déjà Versés
              </span>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-black text-emerald-800 font-mono">
                  {formatAriary(teamPayrollSummary.totalPaidTeam)}
                </span>
              </div>
              <span className="text-[10px] text-emerald-600 block">Avances & règlements enregistrés</span>
            </div>

            <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl shadow-xs space-y-1">
              <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">
                Net Total Restant à Payer
              </span>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-black text-amber-950 font-mono">
                  {formatAriary(teamPayrollSummary.totalRemainingTeam)}
                </span>
              </div>
              <span className="text-[10px] text-amber-700 block">Solde à clôturer en fin de mois</span>
            </div>
          </div>

          {/* Master Team Payroll Table */}
          <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
              <div>
                <h3 className="text-sm font-bold text-stone-950 flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#541515]" />
                  <span>Tableau Récapitulatif des Salaires Mensuels par Collaborateur</span>
                </h3>
                <p className="text-[11px] text-stone-500">
                  Vue d'ensemble des salaires calculés selon le nombre de pointages, les tarifs journaliers et les acomptes.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[850px]">
                <thead>
                  <tr className="bg-stone-900 text-white font-mono text-[10px] uppercase">
                    <th className="py-3 px-3.5">Collaborateur & Rôle</th>
                    <th className="py-3 px-3 text-center">Tarif Fixé Admin</th>
                    <th className="py-3 px-3 text-center">Jours / Quota Admin</th>
                    <th className="py-3 px-3 text-center">Heures & Sup</th>
                    <th className="py-3 px-3 text-right">Salaire Brut</th>
                    <th className="py-3 px-3 text-right">Acomptes Versés</th>
                    <th className="py-3 px-3 text-right">Net à Payer</th>
                    <th className="py-3 px-3 text-center">Statut</th>
                    <th className="py-3 px-3.5 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 font-sans">
                  {teamPayrollSummary.summaries.map(({ user, metrics }) => {
                    const isFullyPaid = metrics.balanceDue <= 0 && metrics.totalGrossEarned > 0;

                    return (
                      <tr key={user.id} className="hover:bg-stone-50/80 transition">
                        
                        {/* User & Role */}
                        <td className="py-3 px-3.5">
                          <div className="flex items-center gap-2.5">
                            {user.photoUrl ? (
                              <img src={user.photoUrl} alt={user.name} className="w-8 h-8 rounded-full object-cover border border-stone-300" referrerPolicy="no-referrer" />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-stone-900 text-amber-400 font-bold text-xs flex items-center justify-center font-mono">
                                {user.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                              </div>
                            )}
                            <div>
                              <span className="font-bold text-stone-950 block">{user.name}</span>
                              <span className="text-[10px] text-stone-500 font-mono">
                                {user.matricule} • {getRoleLabel(user.role)}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Configured Rate */}
                        <td className="py-3 px-3 text-center font-mono">
                          <span className="font-bold text-stone-900 block">
                            {formatAriary(metrics.dailyRate)}/j
                          </span>
                          <span className="text-[10px] text-stone-500">
                            ({formatAriary(metrics.hourlyRate)}/h)
                          </span>
                        </td>

                        {/* Days / Quota */}
                        <td className="py-3 px-3 text-center">
                          <span className="font-mono font-bold text-stone-950 block">
                            {metrics.daysPresentCount} / {monthlyConfig.workingDaysTarget} j
                          </span>
                          <span className={`text-[10px] font-bold ${
                            metrics.presencePercent >= 90 ? 'text-emerald-700' : 'text-amber-700'
                          }`}>
                            {metrics.presencePercent}% assiduité
                          </span>
                        </td>

                        {/* Hours */}
                        <td className="py-3 px-3 text-center font-mono">
                          <span className="font-bold text-stone-900 block">
                            {metrics.totalWorkedHours.toFixed(1)} h
                          </span>
                          {metrics.overtimeHours > 0 && (
                            <span className="text-[10px] text-purple-700 font-bold">
                              +{metrics.overtimeHours.toFixed(1)}h sup
                            </span>
                          )}
                        </td>

                        {/* Gross Earned */}
                        <td className="py-3 px-3 text-right font-mono font-bold text-stone-950">
                          {formatAriary(metrics.totalGrossEarned)}
                        </td>

                        {/* Advances Paid */}
                        <td className="py-3 px-3 text-right font-mono text-emerald-700 font-semibold">
                          {metrics.totalPaid > 0 ? `-${formatAriary(metrics.totalPaid)}` : '0 Ar'}
                        </td>

                        {/* Balance Due (Net to pay) */}
                        <td className="py-3 px-3 text-right font-mono font-black text-sm">
                          <span className={metrics.balanceDue > 0 ? 'text-[#541515]' : 'text-emerald-800'}>
                            {formatAriary(Math.max(0, metrics.balanceDue))}
                          </span>
                        </td>

                        {/* Status */}
                        <td className="py-3 px-3 text-center">
                          {isFullyPaid ? (
                            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded-full">
                              Soldé
                            </span>
                          ) : metrics.balanceDue > 0 ? (
                            <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-bold rounded-full">
                              À Régler
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-stone-100 text-stone-600 text-[10px] font-bold rounded-full">
                              En Attente
                            </span>
                          )}
                        </td>

                        {/* Action Buttons */}
                        <td className="py-3 px-3.5 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => handleOpenPaymentModal(user, Math.max(0, metrics.balanceDue))}
                                className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center gap-1 shadow-xs"
                                title="Régler le Solde de Fin de Mois"
                              >
                                <DollarSign className="w-3 h-3 text-amber-300" />
                                <span>Régler</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => setPayslipUser(user)}
                              className="px-2 py-1 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center gap-1 border border-stone-200"
                              title="Imprimer Fiche de Paie A4"
                            >
                              <Printer className="w-3 h-3 text-stone-600" />
                              <span>Fiche Paie</span>
                            </button>

                            {(() => {
                              const rowWa = getPayslipWhatsAppPayload(user);
                              return (
                                <a
                                  href={rowWa.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => {
                                    onLogWhatsApp?.({
                                      recipientName: user.name,
                                      recipientPhone: user.phone || 'Non spécifié',
                                      category: 'fiche_paie',
                                      messagePreview: rowWa.message.slice(0, 120),
                                      directLinkUrl: rowWa.url
                                    });
                                  }}
                                  className="p-1 text-emerald-700 hover:text-emerald-900 hover:bg-emerald-50 rounded-lg transition cursor-pointer border border-emerald-200 inline-flex items-center justify-center"
                                  title="Envoyer l'Avis de Salaire par WhatsApp"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                </a>
                              );
                            })()}

                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => handleOpenRateModal(user)}
                                className="p-1 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition cursor-pointer"
                                title="Modifier les Tarifs Admin"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>

                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

          </div>

        </div>
      )}

      {/* SUBTAB 2: INDIVIDUAL WORKER LEDGER */}
      {activeTab === 'individual_ledger' && (
        <div className="space-y-4">
          
          {/* Worker Selector Bar */}
          <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {targetUser.photoUrl ? (
                <img src={targetUser.photoUrl} alt={targetUser.name} className="w-12 h-12 rounded-xl object-cover border-2 border-[#541515]" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-stone-900 text-white font-bold flex items-center justify-center text-sm font-mono">
                  {targetUser.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-stone-950">{targetUser.name}</h2>
                  <span className="px-2 py-0.5 bg-[#541515]/10 text-[#541515] rounded text-[10px] font-mono font-bold">
                    {targetUser.matricule}
                  </span>
                </div>
                <p className="text-xs text-stone-500 font-medium">
                  {getRoleLabel(targetUser.role)} • Tarif Journalier : <strong className="text-stone-900 font-mono">{formatAriary(targetMetrics.dailyRate)}/j</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              {isAdmin && (
                <select
                  value={selectedUserId}
                  onChange={e => setSelectedUserId(e.target.value)}
                  className="px-3 py-1.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold text-stone-900 shadow-xs cursor-pointer outline-none"
                >
                  {userAccounts.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role}) [{u.matricule}]
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => setPayslipUser(targetUser)}
                className="px-3.5 py-1.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Bulletin A4</span>
              </button>
            </div>
          </div>

          {/* Individual Metrics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white border border-stone-200 p-4 rounded-xl shadow-xs space-y-1">
              <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                Jours & Heures Travaillées
              </span>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-black text-stone-950 font-mono">
                  {targetMetrics.daysPresentCount} j
                </span>
                <span className="text-xs text-stone-500 font-bold font-mono">
                  {targetMetrics.totalWorkedHours.toFixed(1)} h
                </span>
              </div>
              <span className="text-[10px] text-stone-400 block">Sur {monthlyConfig.workingDaysTarget} jours ouvrés posés</span>
            </div>

            <div className="bg-white border border-stone-200 p-4 rounded-xl shadow-xs space-y-1">
              <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                Gains Bruts Cumulés
              </span>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-black text-stone-950 font-mono">
                  {formatAriary(targetMetrics.totalGrossEarned)}
                </span>
              </div>
              <span className="text-[10px] text-stone-400 block">Rémunération théorique acquise</span>
            </div>

            <div className="bg-white border border-stone-200 p-4 rounded-xl shadow-xs space-y-1">
              <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">
                Acomptes & Salaires Reçus
              </span>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-black text-emerald-800 font-mono">
                  {formatAriary(targetMetrics.totalPaid)}
                </span>
              </div>
              <span className="text-[10px] text-emerald-600 block">{targetMetrics.userPayments.length} versement(s) acquitté(s)</span>
            </div>

            <div className={`border p-4 rounded-xl shadow-xs space-y-1 ${
              targetMetrics.balanceDue > 0 ? 'bg-amber-50 border-amber-200 text-amber-950' : 'bg-stone-50 border-stone-200 text-stone-900'
            }`}>
              <span className="text-[10px] font-bold uppercase tracking-wider block text-amber-800">
                Solde Restant Dû
              </span>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-black font-mono text-amber-950">
                  {formatAriary(Math.max(0, targetMetrics.balanceDue))}
                </span>
              </div>
              <span className="text-[10px] text-amber-700 block">Montant à clôturer en fin de mois</span>
            </div>
          </div>

          {/* Two Columns: Payments & Punches */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            
            {/* Payments History */}
            <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
                <h3 className="text-xs font-bold text-stone-950 uppercase tracking-wider flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-[#541515]" />
                  <span>Historique des Versements & Acomptes</span>
                </h3>
                <span className="text-[10px] font-bold font-mono text-stone-500">
                  Total : {formatAriary(targetMetrics.totalPaid)}
                </span>
              </div>

              {targetMetrics.userPayments.length === 0 ? (
                <div className="py-8 text-center text-stone-400 space-y-1">
                  <DollarSign className="w-8 h-8 text-stone-200 mx-auto" />
                  <p className="text-xs font-bold text-stone-600">Aucun versement enregistré ce mois-ci</p>
                </div>
              ) : (
                <div className="divide-y divide-stone-100 space-y-2">
                  {targetMetrics.userPayments.map(p => (
                    <div key={p.id} className="pt-2 flex items-center justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[#541515] text-[11px]">{p.id}</span>
                          <span className="px-2 py-0.5 bg-stone-100 rounded text-[10px] font-bold text-stone-700 uppercase">
                            {p.type.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-600 font-medium">
                          {p.periodLabel} {p.note ? `• ${p.note}` : ''}
                        </p>
                        <span className="text-[10px] text-stone-400 block font-mono">
                          {p.date} à {p.time} via {p.paymentMethod.toUpperCase()} • Validé par {p.recordedBy}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono font-black text-sm text-emerald-800 block">
                          +{formatAriary(p.amount)}
                        </span>
                        <span className="text-[9px] text-emerald-700 font-bold uppercase">Acquitté</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Time Punches Log */}
            <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
                <h3 className="text-xs font-bold text-stone-950 uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#541515]" />
                  <span>Journal des Pointages Scellés ({targetMetrics.userPunches.length})</span>
                </h3>
              </div>

              {targetMetrics.userPunches.length === 0 ? (
                <div className="py-8 text-center text-stone-400 space-y-1">
                  <Clock className="w-8 h-8 text-stone-200 mx-auto" />
                  <p className="text-xs font-bold text-stone-600">Aucun pointage ce mois-ci</p>
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {targetMetrics.userPunches.slice().reverse().map(punch => (
                    <div key={punch.id} className="p-2.5 bg-stone-50 border border-stone-200 rounded-xl space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          punch.type === 'arrivee' 
                            ? 'bg-emerald-100 text-emerald-800' 
                            : punch.type === 'depart' 
                              ? 'bg-red-100 text-red-800' 
                              : 'bg-blue-100 text-blue-800'
                        }`}>
                          {punch.type === 'arrivee' ? 'Arrivée' : punch.type === 'depart' ? 'Départ' : 'Chantier Extérieur'}
                        </span>
                        <span className="font-mono font-bold text-stone-900 text-xs">
                          {punch.date} à {punch.time}
                        </span>
                      </div>

                      <p className="text-[11px] text-stone-700 font-medium">
                        Lieu : {punch.siteLocation} {punch.taskNote ? `— ${punch.taskNote}` : ''}
                      </p>

                      <div className="flex items-center justify-between text-[9px] text-stone-400 font-mono border-t border-stone-200/60 pt-1">
                        <span className="truncate max-w-[180px]">Scellement : {punch.immutableHash.slice(0, 16)}...</span>
                        <span>GPS : {punch.gpsAddress ? 'Précis' : 'Atelier Antsirabe'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

        </div>
      )}

      {/* SUBTAB 3: ROLE RATES GRID (ADMIN ONLY) */}
      {activeTab === 'role_rates' && isAdmin && (
        <div className="space-y-4">
          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs space-y-3">
            <div>
              <h3 className="text-sm font-bold text-stone-950 uppercase tracking-wider flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#541515]" />
                <span>Grille & Barème des Tarifs Journaliers par Rôle d'Équipe</span>
              </h3>
              <p className="text-xs text-stone-500">
                Fixez le barème officiel appliqué aux différents postes de travail pour le calcul automatique de la paie en fin de mois.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              {userAccounts.map(user => (
                <div key={user.id} className="bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-3 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-stone-950">{user.name}</span>
                      <span className="text-[10px] font-mono text-stone-500">{user.matricule}</span>
                    </div>
                    <p className="text-[11px] text-stone-600">{getRoleLabel(user.role)}</p>
                  </div>

                  <div className="bg-white p-3 rounded-lg border border-stone-200 space-y-1 text-xs font-mono">
                    <div className="flex justify-between">
                      <span className="text-stone-500">Tarif Journalier :</span>
                      <span className="font-bold text-stone-950">{formatAriary(user.dailyRate || 35000)}/j</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-500">Tarif Horaire :</span>
                      <span className="font-bold text-stone-950">{formatAriary(user.hourlyRate || 5000)}/h</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-500">Mode :</span>
                      <span className="font-bold uppercase text-[#541515]">{user.rateType || 'journalier'}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenRateModal(user)}
                    className="w-full py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Modifier Tarifs Salarié</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: ADMIN EDIT MONTH CONFIGURATION */}
      {showConfigModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-left">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-stone-950 flex items-center gap-2">
                  <SettingsIcon className="w-5 h-5 text-[#541515]" />
                  <span>Paramètres du Mois & Quota Jours (Admin)</span>
                </h3>
                <p className="text-xs text-stone-500">{monthlyConfig.monthLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMonthlyConfig} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Nombre de Jours Ouvrés Posé par l'Admin pour le Mois *
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  required
                  value={targetDaysInput}
                  onChange={e => setTargetDaysInput(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-mono font-bold bg-white outline-none focus:ring-1 focus:ring-[#541515]"
                />
                <span className="text-[10px] text-stone-400 block mt-0.5">
                  Généralement 22 jours ouvrés par mois à Madagascar.
                </span>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Heures Journalières Standard par Défaut
                </label>
                <input
                  type="number"
                  min="4"
                  max="12"
                  required
                  value={standardHoursInput}
                  onChange={e => setStandardHoursInput(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-mono font-bold bg-white outline-none focus:ring-1 focus:ring-[#541515]"
                />
                <span className="text-[10px] text-stone-400 block mt-0.5">
                  Quota total d'heures du mois : {targetDaysInput * standardHoursInput} heures.
                </span>
              </div>

              <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowConfigModal(false)}
                  className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Enregistrer Paramètres</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADMIN EDIT RATES FOR SPECIFIC WORKER */}
      {showRateModal && rateModalTargetUser && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-left">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-stone-950 flex items-center gap-2">
                  <Shield className="w-5 h-5 text-[#541515]" />
                  <span>Ajustement des Tarifs (Admin Seul)</span>
                </h3>
                <p className="text-xs text-stone-500 font-semibold">{rateModalTargetUser.name} ({rateModalTargetUser.matricule})</p>
              </div>
              <button
                type="button"
                onClick={() => setShowRateModal(false)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRates} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Type de Rémunération Principal
                </label>
                <select
                  value={editingRateType}
                  onChange={e => setEditingRateType(e.target.value as any)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-bold bg-white cursor-pointer outline-none focus:ring-1 focus:ring-[#541515]"
                >
                  <option value="journalier">Tarif Journalier (Forfait par journée de pointage)</option>
                  <option value="horaire">Taux Horaire (Calcul par heure travaillée)</option>
                  <option value="mensuel">Salaire Fixe Mensuel Proratisé</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Tarif Journalier (Ar/jour)
                  </label>
                  <input
                    type="number"
                    min="5000"
                    step="1000"
                    required
                    value={editingDailyRate}
                    onChange={e => setEditingDailyRate(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono font-bold bg-white"
                  />
                  <span className="text-[9px] text-stone-400 font-mono block mt-0.5">{formatAriary(editingDailyRate)}</span>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Tarif Horaire (Ar/h)
                  </label>
                  <input
                    type="number"
                    min="1000"
                    step="500"
                    required
                    value={editingHourlyRate}
                    onChange={e => setEditingHourlyRate(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono font-bold bg-white"
                  />
                  <span className="text-[9px] text-stone-400 font-mono block mt-0.5">{formatAriary(editingHourlyRate)}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRateModal(false)}
                  className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSavingRate}
                  className="px-4 py-2 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSavingRate ? 'Sauvegarde...' : 'Enregistrer Tarifs'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: ADMIN PAYMENT SETTLEMENT MODAL */}
      {showPaymentModal && paymentTargetUser && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-left">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-stone-950 flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-emerald-600" />
                  <span>Règlement de Salaire / Acompte de Fin de Mois</span>
                </h3>
                <p className="text-xs text-stone-500 font-semibold">Bénéficiaire : {paymentTargetUser.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePayment} className="space-y-3.5">
              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Type de Paiement
                </label>
                <select
                  value={paymentType}
                  onChange={e => setPaymentType(e.target.value as any)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-bold bg-white cursor-pointer outline-none"
                >
                  <option value="salaire_complet">Règlement Solde de Fin de Mois (Complet)</option>
                  <option value="acompte">Acompte sur Salaire / Avance</option>
                  <option value="prime_rendement">Prime de Rendement / Chantier</option>
                  <option value="remboursement_frais">Remboursement Frais de Déplacement</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Montant à Régler (Ariary) *
                  </label>
                  <input
                    type="number"
                    min="1000"
                    step="1000"
                    required
                    value={paymentAmount}
                    onChange={e => setPaymentAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-mono font-bold bg-white outline-none"
                  />
                  <span className="text-[9px] text-stone-400 font-mono block mt-0.5">{formatAriary(paymentAmount)}</span>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Mode de Paiement
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={e => setPaymentMethod(e.target.value as any)}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium bg-white cursor-pointer outline-none"
                  >
                    <option value="mvola">MVola Entreprise</option>
                    <option value="orange_money">Orange Money</option>
                    <option value="airtel_money">Airtel Money</option>
                    <option value="especes">Espèces Caisse</option>
                    <option value="virement">Virement Bancaire</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Période Concernée
                </label>
                <input
                  type="text"
                  value={paymentPeriod}
                  onChange={e => setPaymentPeriod(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium bg-white outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Notes / Réf. Transaction (Optionnel)
                </label>
                <input
                  type="text"
                  placeholder="Ex : Réf MVola 76543, Solde Août..."
                  value={paymentNote}
                  onChange={e => setPaymentNote(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium bg-white outline-none"
                />
              </div>

              <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSavingPayment}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSavingPayment ? 'Validation...' : 'Confirmer le Règlement'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
