import React, { useState, useMemo } from 'react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  Cell, 
  ReferenceLine 
} from 'recharts';
import { 
  TrendingUp, 
  BarChart3, 
  Activity, 
  CheckCircle2, 
  Clock, 
  HardHat, 
  Calendar, 
  ArrowUpRight
} from 'lucide-react';
import { CompanySettings, Client, Invoice, Transaction, DailyFieldReport, MissionOrder, Quote } from '../types';
import { formatAriary } from '../utils';

interface DashboardProps {
  settings: CompanySettings;
  clients: Client[];
  invoices: Invoice[];
  transactions: Transaction[];
  capital: number;
  dailyReports?: DailyFieldReport[];
  missionOrders?: MissionOrder[];
  quotes?: Quote[];
  onNavigate?: (tab: string) => void;
}

export default function Dashboard({ 
  settings, 
  clients, 
  invoices, 
  transactions, 
  capital,
  dailyReports = [],
  missionOrders = [],
  quotes = [],
  onNavigate 
}: DashboardProps) {
  const [taxRate, setTaxRate] = useState<number>(1); // 1% or 5% Impôt Synthétique Madagascar
  const [chartView, setChartView] = useState<'financial' | 'chantiers' | 'all'>('all');
  const [financeChartType, setFinanceChartType] = useState<'bar' | 'area'>('bar');

  // 1. Core Financial Calculations
  const recipesThisYear = transactions.filter(t => t.type === 'recette');
  const revenuePaidHT = recipesThisYear.reduce((acc, c) => acc + c.amountHT, 0);

  const expensesThisYear = transactions.filter(t => t.type === 'depense');
  const totalExpensesHT = expensesThisYear.reduce((acc, c) => acc + c.amountHT, 0);

  const netEarningsHT = revenuePaidHT - totalExpensesHT;
  const currentCapital = capital + netEarningsHT;
  const marginPercentage = revenuePaidHT > 0 ? Math.round((netEarningsHT / revenuePaidHT) * 100) : 0;

  // Invoices metrics
  const outstandingInvoices = invoices.filter(i => i.status === 'pending');
  const totalOutstandingTTC = outstandingInvoices.reduce((acc, c) => acc + (settings.vatRegime === 'assujetti' ? c.totalTTC : c.totalHT), 0);
  const paidInvoices = invoices.filter(i => i.status === 'paid');

  // Days with revenue
  const uniqueDaysWithRevenue = Array.from(new Set(recipesThisYear.map(r => r.date))).length;
  const averageGainPerDay = uniqueDaysWithRevenue > 0 ? Math.round(revenuePaidHT / uniqueDaysWithRevenue) : 0;

  // Tax calculation
  const estimatedTax = Math.round(revenuePaidHT * (taxRate / 100));
  const netAfterTax = currentCapital - estimatedTax;

  // Top clients by invoiced volume
  const clientVolumeMap: { [key: string]: { name: string; total: number; count: number } } = {};
  invoices.forEach(inv => {
    const key = inv.clientId || inv.clientName;
    if (!clientVolumeMap[key]) {
      clientVolumeMap[key] = { name: inv.clientName, total: 0, count: 0 };
    }
    clientVolumeMap[key].total += (settings.vatRegime === 'assujetti' ? inv.totalTTC : inv.totalHT);
    clientVolumeMap[key].count += 1;
  });
  const topClients = Object.values(clientVolumeMap).sort((a, b) => b.total - a.total).slice(0, 4);

  // 2. RECHARTS DATA PREPARATION: Monthly Revenue & Expenses
  const monthlyFinancialData = useMemo(() => {
    const months = [
      { key: '01', shortName: 'Jan', fullName: 'Janvier' },
      { key: '02', shortName: 'Fév', fullName: 'Février' },
      { key: '03', shortName: 'Mar', fullName: 'Mars' },
      { key: '04', shortName: 'Avr', fullName: 'Avril' },
      { key: '05', shortName: 'Mai', fullName: 'Mai' },
      { key: '06', shortName: 'Juin', fullName: 'Juin' },
      { key: '07', shortName: 'Juil', fullName: 'Juillet' },
      { key: '08', shortName: 'Août', fullName: 'Août' },
      { key: '09', shortName: 'Sep', fullName: 'Septembre' },
      { key: '10', shortName: 'Oct', fullName: 'Octobre' },
      { key: '11', shortName: 'Nov', fullName: 'Novembre' },
      { key: '12', shortName: 'Déc', fullName: 'Décembre' }
    ];

    const currentYear = new Date().getFullYear().toString();

    let cumulativeRevenue = 0;
    let cumulativeExpenses = 0;

    return months.map(m => {
      // Find transactions in this month
      const monthTransactions = transactions.filter(t => {
        if (!t.date) return false;
        const [y, mon] = t.date.split('-');
        return mon === m.key && (!y || y === currentYear);
      });

      const recettes = monthTransactions
        .filter(t => t.type === 'recette')
        .reduce((sum, t) => sum + (t.amountHT || 0), 0);

      const depenses = monthTransactions
        .filter(t => t.type === 'depense')
        .reduce((sum, t) => sum + (t.amountHT || 0), 0);

      const margeNette = recettes - depenses;
      cumulativeRevenue += recettes;
      cumulativeExpenses += depenses;

      return {
        month: m.shortName,
        fullName: m.fullName,
        monthKey: m.key,
        recettes,
        depenses,
        margeNette,
        cumulCA: cumulativeRevenue,
        cumulDepenses: cumulativeExpenses,
        soldeCumule: cumulativeRevenue - cumulativeExpenses
      };
    });
  }, [transactions]);

  // Best month calculation
  const bestRevenueMonth = useMemo(() => {
    const sorted = [...monthlyFinancialData].sort((a, b) => b.recettes - a.recettes);
    return sorted[0]?.recettes > 0 ? sorted[0] : null;
  }, [monthlyFinancialData]);

  // 3. RECHARTS DATA PREPARATION: Chantiers & Progression Tracker
  const chantiersProgressionData = useMemo(() => {
    const sitesMap: { 
      [siteName: string]: {
        siteName: string;
        clientName: string;
        progressPercent: number;
        reportsCount: number;
        lastReportDate: string;
        lastWorkerName: string;
        materialsUsed?: string;
        status: string;
      } 
    } = {};

    // First collect from daily reports (primary source of real ground truth)
    dailyReports.forEach(rep => {
      const key = rep.siteName.trim();
      if (!sitesMap[key]) {
        sitesMap[key] = {
          siteName: key,
          clientName: rep.clientName || 'Client Chantier',
          progressPercent: rep.progressPercent,
          reportsCount: 1,
          lastReportDate: rep.date,
          lastWorkerName: rep.workerName,
          materialsUsed: rep.materialsUsed,
          status: rep.progressPercent >= 100 ? 'Terminé' : rep.progressPercent >= 75 ? 'Phase finale' : rep.progressPercent >= 35 ? 'En cours' : 'Démarrage'
        };
      } else {
        sitesMap[key].reportsCount += 1;
        // Keep the latest progress percent and last report date
        if (rep.progressPercent > sitesMap[key].progressPercent || rep.date >= sitesMap[key].lastReportDate) {
          sitesMap[key].progressPercent = rep.progressPercent;
          sitesMap[key].lastReportDate = rep.date;
          sitesMap[key].lastWorkerName = rep.workerName;
          if (rep.materialsUsed) sitesMap[key].materialsUsed = rep.materialsUsed;
          sitesMap[key].status = rep.progressPercent >= 100 ? 'Terminé' : rep.progressPercent >= 75 ? 'Phase finale' : rep.progressPercent >= 35 ? 'En cours' : 'Démarrage';
        }
      }
    });

    // Also link from mission orders if not already in reports
    missionOrders.forEach(mo => {
      const siteKey = mo.destination.trim();
      if (!sitesMap[siteKey]) {
        const estProgress = mo.status === 'cloture' ? 100 : 50;
        sitesMap[siteKey] = {
          siteName: siteKey,
          clientName: mo.clientName,
          progressPercent: estProgress,
          reportsCount: 0,
          lastReportDate: mo.startDate || mo.issueDate,
          lastWorkerName: mo.leadTechnicianName,
          status: mo.status === 'cloture' ? 'Terminé' : 'En cours'
        };
      }
    });

    // If no reports or missions yet, provide default structured demo sites for clear preview
    if (Object.keys(sitesMap).length === 0) {
      return [
        {
          siteName: 'Chantier Madacom Vatofotsy',
          clientName: 'Société Madacom',
          progressPercent: 85,
          reportsCount: 4,
          lastReportDate: '2026-08-15',
          lastWorkerName: 'Jean Rakotomalala',
          status: 'Phase finale'
        },
        {
          siteName: 'Centrale Solaire Antsirabe',
          clientName: 'Mina Randriana',
          progressPercent: 60,
          reportsCount: 2,
          lastReportDate: '2026-08-12',
          lastWorkerName: 'Hery Andriamahazo',
          status: 'En cours'
        },
        {
          siteName: 'Câblage Baie Réseau Star',
          clientName: 'Usine Star Antsirabe',
          progressPercent: 30,
          reportsCount: 1,
          lastReportDate: '2026-08-10',
          lastWorkerName: 'Faly Raveloson',
          status: 'Démarrage'
        }
      ];
    }

    return Object.values(sitesMap);
  }, [dailyReports, missionOrders]);

  // Overall average progression
  const averageProgression = useMemo(() => {
    if (chantiersProgressionData.length === 0) return 0;
    const total = chantiersProgressionData.reduce((acc, site) => acc + site.progressPercent, 0);
    return Math.round(total / chantiersProgressionData.length);
  }, [chantiersProgressionData]);

  // Timeline progress reports data for trend line
  const timelineReportsData = useMemo(() => {
    if (dailyReports.length === 0) return [];
    return [...dailyReports]
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      .map((rep, idx) => ({
        index: idx + 1,
        date: rep.date.split('-').slice(1).join('/'),
        site: rep.siteName.length > 18 ? rep.siteName.substring(0, 18) + '...' : rep.siteName,
        progress: rep.progressPercent,
        technicien: rep.workerName
      }));
  }, [dailyReports]);

  // Custom Recharts Tooltip for Financials
  const CustomFinancialTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-stone-900 text-white p-3 rounded-lg shadow-xl border border-stone-700 text-xs space-y-1.5 min-w-[200px]">
          <p className="font-bold text-amber-400 border-b border-stone-800 pb-1 flex items-center justify-between">
            <span>{data.fullName || label} {new Date().getFullYear()}</span>
            <span className="text-[10px] font-mono text-stone-400">KRUKOV TEK</span>
          </p>
          <div className="space-y-1 pt-1 font-mono">
            <div className="flex justify-between items-center text-emerald-400">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span> Recettes (CA) :</span>
              <span className="font-bold">{formatAriary(data.recettes)}</span>
            </div>
            <div className="flex justify-between items-center text-rose-400">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500 inline-block"></span> Dépenses :</span>
              <span className="font-bold">{formatAriary(data.depenses)}</span>
            </div>
            <div className="flex justify-between items-center text-stone-200 pt-1 border-t border-stone-800">
              <span>Marge Nette :</span>
              <span className={`font-bold ${data.margeNette >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                {data.margeNette >= 0 ? '+' : ''}{formatAriary(data.margeNette)}
              </span>
            </div>
            {data.cumulCA > 0 && (
              <div className="flex justify-between items-center text-[10px] text-stone-400 pt-0.5">
                <span>CA Cumulé Année :</span>
                <span>{formatAriary(data.cumulCA)}</span>
              </div>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  // Custom Recharts Tooltip for Chantiers Progression
  const CustomChantierTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-stone-900 text-white p-3 rounded-lg shadow-xl border border-stone-700 text-xs space-y-1.5 min-w-[220px]">
          <p className="font-bold text-white border-b border-stone-800 pb-1 flex items-center justify-between">
            <span className="truncate">{data.siteName}</span>
          </p>
          <div className="space-y-1 pt-1">
            <div className="flex justify-between items-center">
              <span className="text-stone-400">Donneur d'ordre :</span>
              <span className="font-semibold text-amber-300">{data.clientName}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-stone-400">Taux d'avancement :</span>
              <span className="font-mono font-bold text-emerald-400 text-sm">{data.progressPercent}%</span>
            </div>
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-stone-400">Statut :</span>
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                data.progressPercent >= 100 ? 'bg-emerald-900/80 text-emerald-300' :
                data.progressPercent >= 75 ? 'bg-amber-900/80 text-amber-300' :
                'bg-blue-900/80 text-blue-300'
              }`}>
                {data.status}
              </span>
            </div>
            <div className="flex justify-between items-center text-[10px] text-stone-400 pt-1 border-t border-stone-800">
              <span>Dernier rapport :</span>
              <span>{data.lastReportDate} ({data.lastWorkerName})</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4 text-left font-sans text-stone-900" id="dashboard-page">
      
      {/* Top Header: Company Identity */}
      <div className="bg-stone-900 text-stone-100 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-stone-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
              <Activity className="w-3 h-3 inline" />
              TABLEAU DE BORD & ANALYTIQUE
            </span>
            <span className="text-[10px] text-stone-400 font-mono">• Exercice {new Date().getFullYear()}</span>
          </div>
          
          <h1 className="text-lg font-bold tracking-tight text-white uppercase">
            {settings.companyName || "Krukov Tek"}
          </h1>
          
          <p className="text-xs text-stone-300">
            Responsable : <span className="font-semibold text-white">{settings.ownerName || "Mr TSINJO Anderson"}</span> — Ingénieur Électronique
          </p>
        </div>

        <div className="bg-stone-800/80 border border-stone-700/80 rounded-lg p-2.5 text-xs text-stone-300 space-y-0.5 sm:text-right shrink-0">
          <p className="text-[10px] uppercase text-stone-400 font-bold">Régime Fiscal Madagascar</p>
          <p className="font-semibold text-white">{settings.vatRegime === 'assujetti' ? 'Assujetti TVA (20%)' : 'Micro-Franchise TVA'}</p>
          <p className="text-[10px] font-mono text-stone-400">
            {settings.nif ? `NIF: ${settings.nif}` : 'NIF en cours'} {settings.stat ? `• STAT: ${settings.stat}` : ''}
          </p>
        </div>
      </div>

      {/* KPI Cards Grid (4 Columns, compact) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        
        {/* KPI 1: Trésorerie Globale */}
        <div className="bg-white border border-stone-200 rounded-lg p-3.5 shadow-xs flex flex-col justify-between space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Trésorerie / Capital</span>
          <div>
            <p className="text-lg font-bold font-mono text-stone-950">
              {formatAriary(currentCapital)}
            </p>
            <p className="text-[10px] text-stone-500 mt-0.5">
              Capital Initial : <span className="font-mono font-medium text-stone-700">{formatAriary(capital)}</span>
            </p>
          </div>
          <div className="pt-1.5 border-t border-stone-100 flex items-center justify-between text-[10px]">
            <span className="text-stone-400">Évolution nette</span>
            <span className={`font-mono font-bold ${netEarningsHT >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
              {netEarningsHT >= 0 ? '+' : ''}{formatAriary(netEarningsHT)}
            </span>
          </div>
        </div>

        {/* KPI 2: Chiffre d'Affaires Encaissé */}
        <div className="bg-white border border-stone-200 rounded-lg p-3.5 shadow-xs flex flex-col justify-between space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Chiffre d'Affaires Réglé</span>
          <div>
            <p className="text-lg font-bold font-mono text-emerald-800">
              {formatAriary(revenuePaidHT)}
            </p>
            <p className="text-[10px] text-stone-500 mt-0.5">
              {recipesThisYear.length} encaissement(s) enregistré(s)
            </p>
          </div>
          <div className="pt-1.5 border-t border-stone-100 flex items-center justify-between text-[10px]">
            <span className="text-stone-400">Factures réglées</span>
            <span className="font-mono font-bold text-emerald-700">{paidInvoices.length} factures</span>
          </div>
        </div>

        {/* KPI 3: Dépenses & Achats */}
        <div className="bg-white border border-stone-200 rounded-lg p-3.5 shadow-xs flex flex-col justify-between space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Dépenses & Matériel</span>
          <div>
            <p className="text-lg font-bold font-mono text-rose-800">
              {formatAriary(totalExpensesHT)}
            </p>
            <p className="text-[10px] text-stone-500 mt-0.5">
              {expensesThisYear.length} opération(s) de charge
            </p>
          </div>
          <div className="pt-1.5 border-t border-stone-100 flex items-center justify-between text-[10px]">
            <span className="text-stone-400">Taux de charges</span>
            <span className="font-mono font-bold text-rose-700">
              {revenuePaidHT > 0 ? Math.round((totalExpensesHT / revenuePaidHT) * 100) : 0}% du CA
            </span>
          </div>
        </div>

        {/* KPI 4: Avancement Global Chantiers */}
        <div className="bg-white border border-stone-200 rounded-lg p-3.5 shadow-xs flex flex-col justify-between space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Avancement Chantiers</span>
          <div>
            <div className="flex items-baseline gap-2">
              <p className="text-lg font-bold font-mono text-[#541515]">
                {averageProgression}%
              </p>
              <span className="text-[10px] font-medium text-stone-500">moyenne globale</span>
            </div>
            <div className="w-full bg-stone-100 rounded-full h-1.5 mt-1.5 overflow-hidden">
              <div 
                className="h-full rounded-full transition-all duration-500" 
                style={{ 
                  width: `${Math.min(100, Math.max(5, averageProgression))}%`,
                  backgroundColor: averageProgression >= 75 ? '#059669' : averageProgression >= 40 ? '#d97706' : '#2563eb'
                }}
              />
            </div>
          </div>
          <div className="pt-1.5 border-t border-stone-100 flex items-center justify-between text-[10px]">
            <span className="text-stone-400">Chantiers suivis</span>
            <span className="font-mono font-bold text-stone-800">{chantiersProgressionData.length} projet(s)</span>
          </div>
        </div>

      </div>

      {/* Ratios bar */}
      <div className="bg-stone-100 border border-stone-200 rounded-lg p-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div>
          <span className="font-bold text-stone-900">Marge d'Exploitation : </span>
          <span className="font-mono font-semibold text-stone-700">{formatAriary(netEarningsHT)} ({marginPercentage}%)</span>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono">
          <div>
            <span className="text-stone-500">Moyenne / jour actif : </span>
            <span className="font-bold text-stone-900">{formatAriary(averageGainPerDay)}</span>
          </div>
          <div className="text-stone-300">•</div>
          <div>
            <span className="text-stone-500">Jours avec recettes : </span>
            <span className="font-bold text-stone-900">{uniqueDaysWithRevenue} j</span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* PERFORMANCE CHARTS SECTION WITH RECHARTS (Monthly Revenue + Chantiers) */}
      {/* ========================================================================= */}
      <div className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4" id="performance-charts-section">
        
        {/* Section Header with Navigation Filter Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1 bg-[#541515]/10 text-[#541515] rounded">
                <BarChart3 className="w-4 h-4" />
              </span>
              <h2 className="text-sm font-bold text-stone-950 uppercase tracking-tight">
                Graphiques de Performance & Suivi Opérationnel
              </h2>
            </div>
            <p className="text-[11px] text-stone-500 mt-0.5">
              Analyse du chiffre d'affaires mensuel et taux d'avancement des interventions terrain
            </p>
          </div>

          <div className="flex items-center gap-1.5 self-start sm:self-auto bg-stone-100 p-1 rounded-lg border border-stone-200 text-xs">
            <button
              onClick={() => setChartView('all')}
              className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${
                chartView === 'all' 
                  ? 'bg-white text-stone-900 font-bold shadow-xs border border-stone-200' 
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Vue Complète
            </button>
            <button
              onClick={() => setChartView('financial')}
              className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${
                chartView === 'financial' 
                  ? 'bg-white text-stone-900 font-bold shadow-xs border border-stone-200' 
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Chiffre d'Affaires
            </button>
            <button
              onClick={() => setChartView('chantiers')}
              className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${
                chartView === 'chantiers' 
                  ? 'bg-white text-stone-900 font-bold shadow-xs border border-stone-200' 
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Avancement Chantiers
            </button>
          </div>
        </div>

        {/* Charts Container Grid */}
        <div className="space-y-6">

          {/* 1. FINANCIAL PERFORMANCE CHART: Monthly Revenue & Expenses */}
          {(chartView === 'all' || chartView === 'financial') && (
            <div className="bg-stone-50/60 border border-stone-200 rounded-lg p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-900 flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-700" />
                    Chiffre d'Affaires Mensuel vs Dépenses ({new Date().getFullYear()})
                  </h3>
                  <p className="text-[10px] text-stone-500">
                    Évolution des encaissements, achats de matériels et marge nette en Ariary
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  {bestRevenueMonth && (
                    <div className="hidden md:flex items-center gap-1 text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded font-mono">
                      <ArrowUpRight className="w-3 h-3 text-emerald-600" />
                      <span>Meilleur mois : <strong>{bestRevenueMonth.fullName}</strong> ({formatAriary(bestRevenueMonth.recettes)})</span>
                    </div>
                  )}

                  <div className="flex items-center bg-white border border-stone-200 rounded p-0.5 text-[10px]">
                    <button
                      onClick={() => setFinanceChartType('bar')}
                      className={`px-2 py-0.5 rounded cursor-pointer ${financeChartType === 'bar' ? 'bg-[#541515] text-white font-bold' : 'text-stone-600'}`}
                    >
                      Barres
                    </button>
                    <button
                      onClick={() => setFinanceChartType('area')}
                      className={`px-2 py-0.5 rounded cursor-pointer ${financeChartType === 'area' ? 'bg-[#541515] text-white font-bold' : 'text-stone-600'}`}
                    >
                      Cumul
                    </button>
                  </div>
                </div>
              </div>

              {/* Recharts Financial Chart */}
              <div className="w-full h-64 sm:h-72">
                <ResponsiveContainer width="100%" height="100%">
                  {financeChartType === 'bar' ? (
                    <BarChart
                      data={monthlyFinancialData}
                      margin={{ top: 10, right: 10, left: 10, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                      <XAxis 
                        dataKey="month" 
                        stroke="#6b7280" 
                        fontSize={11} 
                        tickLine={false}
                        axisLine={{ stroke: '#e5e7eb' }}
                      />
                      <YAxis 
                        stroke="#6b7280" 
                        fontSize={10} 
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(value) => value >= 1000000 ? `${(value / 1000000).toFixed(1)}M` : value >= 1000 ? `${(value / 1000).toFixed(0)}k` : `${value}`}
                      />
                      <Tooltip content={<CustomFinancialTooltip />} />
                      <Legend 
                        verticalAlign="top" 
                        height={36} 
                        iconType="circle"
                        formatter={(value) => {
                          const labels: Record<string, string> = {
                            recettes: "Recettes (CA Réglé)",
                            depenses: "Dépenses & Achats",
                            margeNette: "Marge Nette"
                          };
                          return <span className="text-xs text-stone-700 font-medium">{labels[value] || value}</span>;
                        }}
                      />
                      <Bar 
                        dataKey="recettes" 
                        fill="#059669" 
                        radius={[4, 4, 0, 0]} 
                        maxBarSize={32}
                        name="recettes"
                      />
                      <Bar 
                        dataKey="depenses" 
                        fill="#e11d48" 
                        radius={[4, 4, 0, 0]} 
                        maxBarSize={32}
                        name="depenses"
                      />
                      <Line 
                        type="monotone" 
                        dataKey="margeNette" 
                        stroke="#541515" 
                        strokeWidth={2.5} 
                        dot={{ r: 3, fill: '#541515' }}
                        name="margeNette"
                      />
                    </BarChart>
                  ) : (
                    <AreaChart
                      data={monthlyFinancialData}
                      margin={{ top: 10, right: 10, left: 10, bottom: 5 }}
                    >
                      <defs>
                        <linearGradient id="colorCumulCA" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#059669" stopOpacity={0.4}/>
                          <stop offset="95%" stopColor="#059669" stopOpacity={0.0}/>
                        </linearGradient>
                        <linearGradient id="colorCumulDep" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#e11d48" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#e11d48" stopOpacity={0.0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                      <XAxis 
                        dataKey="month" 
                        stroke="#6b7280" 
                        fontSize={11} 
                        tickLine={false}
                        axisLine={{ stroke: '#e5e7eb' }}
                      />
                      <YAxis 
                        stroke="#6b7280" 
                        fontSize={10} 
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(value) => value >= 1000000 ? `${(value / 1000000).toFixed(1)}M` : value >= 1000 ? `${(value / 1000).toFixed(0)}k` : `${value}`}
                      />
                      <Tooltip content={<CustomFinancialTooltip />} />
                      <Legend 
                        verticalAlign="top" 
                        height={36} 
                        iconType="circle"
                        formatter={(value) => {
                          const labels: Record<string, string> = {
                            cumulCA: "CA Cumulé",
                            cumulDepenses: "Dépenses Cumulées",
                            soldeCumule: "Solde Net Cumulé"
                          };
                          return <span className="text-xs text-stone-700 font-medium">{labels[value] || value}</span>;
                        }}
                      />
                      <Area 
                        type="monotone" 
                        dataKey="cumulCA" 
                        stroke="#059669" 
                        strokeWidth={2}
                        fillOpacity={1} 
                        fill="url(#colorCumulCA)" 
                        name="cumulCA"
                      />
                      <Area 
                        type="monotone" 
                        dataKey="cumulDepenses" 
                        stroke="#e11d48" 
                        strokeWidth={2}
                        fillOpacity={1} 
                        fill="url(#colorCumulDep)" 
                        name="cumulDepenses"
                      />
                      <Line 
                        type="monotone" 
                        dataKey="soldeCumule" 
                        stroke="#541515" 
                        strokeWidth={2.5} 
                        strokeDasharray="4 4"
                        dot={{ r: 3, fill: '#541515' }}
                        name="soldeCumule"
                      />
                    </AreaChart>
                  )}
                </ResponsiveContainer>
              </div>

              {/* Financial Quick Summary Footnotes */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-stone-200 text-xs">
                <div className="bg-white p-2 rounded border border-stone-200/80">
                  <span className="text-[10px] text-stone-500 block">CA Total Réglé :</span>
                  <span className="font-mono font-bold text-emerald-800">{formatAriary(revenuePaidHT)}</span>
                </div>
                <div className="bg-white p-2 rounded border border-stone-200/80">
                  <span className="text-[10px] text-stone-500 block">Total Dépenses :</span>
                  <span className="font-mono font-bold text-rose-800">{formatAriary(totalExpensesHT)}</span>
                </div>
                <div className="bg-white p-2 rounded border border-stone-200/80">
                  <span className="text-[10px] text-stone-500 block">Bénéfice Net :</span>
                  <span className={`font-mono font-bold ${netEarningsHT >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {netEarningsHT >= 0 ? '+' : ''}{formatAriary(netEarningsHT)}
                  </span>
                </div>
                <div className="bg-white p-2 rounded border border-stone-200/80">
                  <span className="text-[10px] text-stone-500 block">Régime & IS ({taxRate}%) :</span>
                  <span className="font-mono font-bold text-stone-800">{formatAriary(estimatedTax)}</span>
                </div>
              </div>
            </div>
          )}

          {/* 2. CHANTIERS PROGRESSION CHART: Progress % by site & Project Tracker */}
          {(chartView === 'all' || chartView === 'chantiers') && (
            <div className="bg-stone-50/60 border border-stone-200 rounded-lg p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-900 flex items-center gap-1.5">
                    <HardHat className="w-3.5 h-3.5 text-[#541515]" />
                    Taux d'Avancement des Chantiers & Missions ({chantiersProgressionData.length} Sites Suivis)
                  </h3>
                  <p className="text-[10px] text-stone-500">
                    Pourcentage de réalisation par chantier basé sur les rapports quotidiens et ordres de mission
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                    <CheckCircle2 className="w-3 h-3" />
                    ≥ 80% Avancé / Réception
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                    <Clock className="w-3 h-3" />
                    40-79% En Cours
                  </span>
                </div>
              </div>

              {/* Recharts Horizontal Bar Chart for Sites Progression */}
              <div className="w-full h-64 sm:h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    layout="vertical"
                    data={chantiersProgressionData}
                    margin={{ top: 10, right: 30, left: 20, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" horizontal={false} />
                    <XAxis 
                      type="number" 
                      domain={[0, 100]} 
                      stroke="#6b7280" 
                      fontSize={10} 
                      tickFormatter={(val) => `${val}%`}
                      tickLine={false}
                    />
                    <YAxis 
                      type="category" 
                      dataKey="siteName" 
                      stroke="#4b5563" 
                      fontSize={11} 
                      width={140}
                      tickLine={false}
                      tickFormatter={(val) => val.length > 20 ? val.substring(0, 20) + '...' : val}
                    />
                    <Tooltip content={<CustomChantierTooltip />} />
                    <ReferenceLine x={100} stroke="#059669" strokeDasharray="3 3" label={{ value: '100% (Fin)', position: 'insideTopRight', fill: '#059669', fontSize: 10 }} />
                    <ReferenceLine x={50} stroke="#d97706" strokeDasharray="2 2" />
                    <Bar 
                      dataKey="progressPercent" 
                      radius={[0, 4, 4, 0]} 
                      maxBarSize={24}
                    >
                      {chantiersProgressionData.map((entry, index) => {
                        let color = '#3b82f6';
                        if (entry.progressPercent >= 80) color = '#059669';
                        else if (entry.progressPercent >= 40) color = '#d97706';
                        return <Cell key={`cell-${index}`} fill={color} />;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Project Progression Detail Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-2 border-t border-stone-200">
                {chantiersProgressionData.slice(0, 3).map((site, sIdx) => (
                  <div key={sIdx} className="bg-white p-3 rounded-lg border border-stone-200 text-xs space-y-1.5 shadow-2xs">
                    <div className="flex items-start justify-between gap-1">
                      <div className="min-w-0">
                        <p className="font-bold text-stone-900 truncate">{site.siteName}</p>
                        <p className="text-[10px] text-stone-500 truncate">{site.clientName}</p>
                      </div>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ${
                        site.progressPercent >= 80 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                        site.progressPercent >= 40 ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                        'bg-blue-50 text-blue-700 border border-blue-200'
                      }`}>
                        {site.progressPercent}%
                      </span>
                    </div>

                    <div className="w-full bg-stone-100 rounded-full h-1.5 overflow-hidden">
                      <div 
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${site.progressPercent}%`,
                          backgroundColor: site.progressPercent >= 80 ? '#059669' : site.progressPercent >= 40 ? '#d97706' : '#3b82f6'
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-stone-400 pt-1">
                      <span>Rapport : {site.lastReportDate || 'En cours'}</span>
                      <span className="truncate max-w-[110px] font-medium text-stone-600">{site.lastWorkerName}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Timeline curve if multiple daily reports submitted */}
              {timelineReportsData.length > 1 && (
                <div className="bg-white border border-stone-200 rounded p-3 space-y-2 mt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-stone-800 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-stone-500" />
                      Courbe Chronologique des Rapports Soumis
                    </span>
                    <span className="text-[10px] font-mono text-stone-400">{timelineReportsData.length} rapports enregistrés</span>
                  </div>
                  <div className="w-full h-32">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={timelineReportsData} margin={{ top: 5, right: 15, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="2 2" stroke="#f3f4f6" />
                        <XAxis dataKey="date" fontSize={9} stroke="#9ca3af" />
                        <YAxis domain={[0, 100]} fontSize={9} stroke="#9ca3af" tickFormatter={(v) => `${v}%`} />
                        <Tooltip 
                          formatter={(value: any, name: any, item: any) => [`${value}% (${item.payload.site})`, 'Avancement']}
                          labelFormatter={(lbl) => `Date : ${lbl}`}
                        />
                        <Line type="monotone" dataKey="progress" stroke="#541515" strokeWidth={2} dot={{ r: 3, fill: '#541515' }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

            </div>
          )}

        </div>

      </div>

      {/* Main Grid: Fiscal Simulator + Recent Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        
        {/* Left Column: Fiscal Simulation & Top Clients (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          
          {/* Fiscal Simulator (Impôt Synthétique Madagascar) */}
          <div className="bg-white border border-stone-200 rounded-lg p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-stone-100 pb-2">
              <h3 className="font-bold text-stone-950 text-xs uppercase tracking-wider">
                Fiscalité Simplifiée (Madagascar)
              </h3>
              <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded text-[10px] font-mono">
                <button
                  onClick={() => setTaxRate(1)}
                  className={`px-1.5 py-0.5 rounded cursor-pointer ${taxRate === 1 ? 'bg-white text-stone-900 font-bold shadow-xs' : 'text-stone-500'}`}
                >
                  IS 1%
                </button>
                <button
                  onClick={() => setTaxRate(5)}
                  className={`px-1.5 py-0.5 rounded cursor-pointer ${taxRate === 5 ? 'bg-white text-stone-900 font-bold shadow-xs' : 'text-stone-500'}`}
                >
                  IS 5%
                </button>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-0.5 border-b border-stone-50">
                <span className="text-stone-500">Base CA Imposable :</span>
                <span className="font-mono font-semibold text-stone-900">{formatAriary(revenuePaidHT)}</span>
              </div>
              <div className="flex justify-between py-0.5 border-b border-stone-50">
                <span className="text-stone-500">Impôt Synthétique ({taxRate}%) :</span>
                <span className="font-mono text-rose-700">- {formatAriary(estimatedTax)}</span>
              </div>
              <div className="flex justify-between py-1 bg-stone-50 px-2 rounded font-medium">
                <span className="text-stone-900 font-bold">Trésorerie nette estimée :</span>
                <span className="font-mono font-bold text-[#541515]">{formatAriary(netAfterTax)}</span>
              </div>
            </div>

            <p className="text-[10px] text-stone-500 leading-normal bg-stone-50 p-2 rounded border border-stone-200/60">
              Note : L'Impôt Synthétique (IS) s'applique aux micro-entreprises réalisant des prestations à Madagascar.
            </p>
          </div>

          {/* Top Clients by Volume */}
          <div className="bg-white border border-stone-200 rounded-lg p-4 shadow-xs space-y-2.5">
            <h3 className="font-bold text-stone-950 text-xs uppercase tracking-wider border-b border-stone-100 pb-2">
              Principaux Donneurs d'Ordres
            </h3>

            {topClients.length === 0 ? (
              <p className="text-[11px] text-stone-400 py-2 text-center italic">Aucune facture enregistrée.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {topClients.map((client, idx) => (
                  <div key={idx} className="flex items-center justify-between py-1 border-b border-stone-50 last:border-none">
                    <div className="min-w-0 pr-2">
                      <p className="font-semibold text-stone-900 truncate">{client.name}</p>
                      <p className="text-[10px] text-stone-400">{client.count} document(s)</p>
                    </div>
                    <span className="font-mono font-bold text-stone-900 text-xs shrink-0">
                      {formatAriary(client.total)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Right Column: Recent Ledger (7 cols) */}
        <div className="lg:col-span-7 bg-white border border-stone-200 rounded-lg p-4 shadow-xs flex flex-col justify-between space-y-3">
          
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-stone-100 pb-2">
              <h3 className="font-bold text-stone-950 text-xs uppercase tracking-wider">
                Journal Récent des Opérations
              </h3>
              <span className="text-[10px] font-mono text-stone-400">
                {transactions.length} écritures
              </span>
            </div>

            {transactions.length === 0 ? (
              <div className="py-8 text-center space-y-1">
                <p className="text-xs text-stone-500">Aucun mouvement de caisse enregistré.</p>
                <p className="text-[10px] text-stone-400">Les encaissements et achats apparaîtront ici.</p>
              </div>
            ) : (
              <div className="divide-y divide-stone-100 text-xs">
                {transactions.slice(-6).reverse().map(tx => {
                  const isRecette = tx.type === 'recette';
                  return (
                    <div key={tx.id} className="py-2 flex items-center justify-between gap-2 hover:bg-stone-50 px-1 rounded transition">
                      <div className="min-w-0">
                        <p className="font-medium text-stone-900 truncate">{tx.description}</p>
                        <p className="text-[10px] text-stone-400 font-mono">
                          {tx.date} • <span className="capitalize">{tx.category}</span>
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className={`font-mono font-bold text-xs block ${isRecette ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {isRecette ? '+' : '-'}{formatAriary(tx.amountTTC)}
                        </span>
                        <span className="text-[10px] text-stone-400 capitalize">
                          {tx.paymentMethod}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-stone-50 border border-stone-200 rounded p-2.5 text-[10px] text-stone-500 leading-normal">
            Gestion comptable informatisée pour Krukov Tek. Les factures marquées « Payée » sont synchronisées directement avec la trésorerie.
          </div>

        </div>

      </div>

    </div>
  );
}
