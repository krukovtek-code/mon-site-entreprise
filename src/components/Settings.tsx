import React, { useState } from 'react';
import { CompanySettings, Invoice, Quote, Transaction, Client, AutoArchiveResult } from '../types';
import { 
  Settings as SettingsIcon, 
  Building, 
  Mail, 
  Phone, 
  MapPin, 
  Key, 
  Info, 
  CheckCircle, 
  Trash2, 
  Download, 
  Upload, 
  ShieldAlert, 
  PiggyBank,
  Archive,
  ArchiveRestore,
  Clock,
  Sparkles,
  Database,
  Calendar
} from 'lucide-react';
import { formatAriary, isOlderThanYears, getDocumentAgeInfo } from '../utils';

interface SettingsProps {
  settings: CompanySettings;
  onSave: (newSettings: CompanySettings) => Promise<void>;
  capital: number;
  onSaveCapital: (val: number) => void;
  onResetAllData: () => void;
  clients: Client[];
  invoices: Invoice[];
  quotes: Quote[];
  transactions: Transaction[];
  onImportData: (data: { clients: any[]; invoices: any[]; quotes: any[]; transactions: any[]; capital: number }) => void;
  onRunAutoArchive?: (retentionYears?: number) => Promise<AutoArchiveResult> | AutoArchiveResult;
}

export default function Settings({ 
  settings, 
  onSave, 
  capital, 
  onSaveCapital, 
  onResetAllData,
  clients,
  invoices,
  quotes,
  transactions,
  onImportData,
  onRunAutoArchive
}: SettingsProps) {
  const [formData, setFormData] = useState<CompanySettings>({ 
    autoArchiveEnabled: true,
    archiveRetentionYears: 2,
    ...settings 
  });
  const [capitalInput, setCapitalInput] = useState<string>(capital.toString());
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [resetSuccess, setResetSuccess] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetError, setResetError] = useState('');
  const [importError, setImportError] = useState('');
  const [importSuccess, setImportSuccess] = useState(false);
  const [pendingImportData, setPendingImportData] = useState<{
    clients: any[];
    invoices: any[];
    quotes: any[];
    transactions: any[];
    capital: number;
    companyName?: string;
  } | null>(null);
  const [archiveExecutionResult, setArchiveExecutionResult] = useState<{
    archivedInvoices: number;
    archivedQuotes: number;
    timestamp: string;
  } | null>(null);

  // Calculate Archival Metrics (> 2 years)
  const retentionYears = formData.archiveRetentionYears || 2;
  const oldInvoicesCount = invoices.filter(inv => isOlderThanYears(inv.issueDate, retentionYears)).length;
  const oldArchivedInvoicesCount = invoices.filter(inv => isOlderThanYears(inv.issueDate, retentionYears) && inv.archived).length;
  const oldPendingInvoicesCount = invoices.filter(inv => isOlderThanYears(inv.issueDate, retentionYears) && !inv.archived).length;

  const oldQuotesCount = quotes.filter(q => isOlderThanYears(q.issueDate, retentionYears)).length;
  const oldArchivedQuotesCount = quotes.filter(q => isOlderThanYears(q.issueDate, retentionYears) && q.archived).length;
  const oldPendingQuotesCount = quotes.filter(q => isOlderThanYears(q.issueDate, retentionYears) && !q.archived).length;

  const totalArchivedInvoices = invoices.filter(inv => inv.archived).length;
  const totalArchivedQuotes = quotes.filter(q => q.archived).length;

  // Cutoff date for display
  const now = new Date();
  const cutoffDate = new Date(now.getFullYear() - retentionYears, now.getMonth(), now.getDate()).toISOString().split('T')[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveSuccess(false);
    setSaveError('');
    try {
      await onSave(formData);
      onSaveCapital(parseFloat(capitalInput) || 0);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error(err);
      setSaveError('Erreur lors de la sauvegarde des paramètres.');
    } finally {
      setIsSaving(false);
    }
  };

  // Run Auto-Archival manual trigger
  const handleExecuteAutoArchive = async () => {
    if (onRunAutoArchive) {
      const res = await onRunAutoArchive(retentionYears);
      const nowStr = new Date().toLocaleTimeString('fr-FR');
      setArchiveExecutionResult({
        archivedInvoices: res.archivedInvoices,
        archivedQuotes: res.archivedQuotes,
        timestamp: nowStr
      });
      // Save lastAutoArchiveDate in settings
      const updatedSettings = {
        ...formData,
        lastAutoArchiveDate: new Date().toISOString()
      };
      setFormData(updatedSettings);
      await onSave(updatedSettings);
      setTimeout(() => setArchiveExecutionResult(null), 8000);
    }
  };

  // Export JSON Backup
  const handleExportJSON = () => {
    const backupData = {
      version: '2.0',
      exportDate: new Date().toISOString(),
      companyName: settings.companyName,
      capital,
      clients,
      invoices,
      quotes,
      transactions,
      settings: formData
    };
    
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `krukov_backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Export Archived Documents only
  const handleExportArchivedDocuments = () => {
    const archivedData = {
      version: '2.0',
      exportDate: new Date().toISOString(),
      retentionYears,
      cutoffDate,
      companyName: settings.companyName,
      archivedInvoices: invoices.filter(inv => inv.archived),
      archivedQuotes: quotes.filter(q => q.archived)
    };
    
    const blob = new Blob([JSON.stringify(archivedData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `krukov_archives_historiques_${retentionYears}ans_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Export to CSV for Excel / Google Sheets
  const handleExportCSV = (type: 'clients' | 'invoices' | 'transactions' | 'archives') => {
    let headers: string[] = [];
    let rows: any[] = [];
    let filename = '';

    if (type === 'transactions') {
      headers = ['ID', 'Date', 'Type', 'Categorie', 'Description', 'Montant HT (Ar)', 'Montant TTC (Ar)', 'Mode Paiement', 'Facture Associee'];
      rows = transactions.map(t => [
        t.id,
        t.date,
        t.type,
        t.category,
        t.description.replace(/"/g, '""'),
        t.amountHT,
        t.amountTTC,
        t.paymentMethod,
        t.invoiceId || ''
      ]);
      filename = `krukov_comptabilite_journal_export.csv`;
    } else if (type === 'invoices') {
      headers = ['ID Facture', 'ID Client', 'Nom Client', 'Date Emission', 'Date Echeance', 'Total HT (Ar)', 'Total TTC (Ar)', 'Statut', 'Archive'];
      rows = invoices.map(i => [
        i.id,
        i.clientId,
        i.clientName.replace(/"/g, '""'),
        i.issueDate,
        i.dueDate,
        i.totalHT,
        i.totalTTC,
        i.status,
        i.archived ? 'OUI' : 'NON'
      ]);
      filename = `krukov_factures_export.csv`;
    } else if (type === 'archives') {
      headers = ['Type Document', 'Reference ID', 'Client', 'Date Emission', 'Montant (Ar)', 'Statut', 'Anciennete (+2 ans)'];
      const archivedInvs = invoices.filter(i => i.archived).map(i => [
        'FACTURE',
        i.id,
        i.clientName.replace(/"/g, '""'),
        i.issueDate,
        i.totalTTC,
        i.status,
        isOlderThanYears(i.issueDate, retentionYears) ? 'Superieur a 2 ans' : 'Moins de 2 ans'
      ]);
      const archivedQts = quotes.filter(q => q.archived).map(q => [
        'DEVIS',
        q.id,
        q.clientName.replace(/"/g, '""'),
        q.issueDate,
        q.totalTTC,
        q.status,
        isOlderThanYears(q.issueDate, retentionYears) ? 'Superieur a 2 ans' : 'Moins de 2 ans'
      ]);
      rows = [...archivedInvs, ...archivedQts];
      filename = `krukov_archives_historiques_export.csv`;
    } else {
      headers = ['ID Client', 'Nom', 'Email', 'Telephone', 'Adresse'];
      rows = clients.map(c => [
        c.id,
        c.name.replace(/"/g, '""'),
        c.email,
        c.phone || '',
        (c.address || '').replace(/"/g, '""')
      ]);
      filename = `krukov_clients_export.csv`;
    }

    const csvContent = "\uFEFF" + [
      headers.join(';'),
      ...rows.map(r => r.map((val: any) => `"${val}"`).join(';'))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Import Backup handler
  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportError('');
    setImportSuccess(false);
    setPendingImportData(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (!parsed.clients || !parsed.invoices || !parsed.quotes || !parsed.transactions) {
          setImportError("Format de fichier de sauvegarde non valide. Les collections requises sont manquantes.");
          return;
        }
        setPendingImportData({
          clients: parsed.clients,
          invoices: parsed.invoices,
          quotes: parsed.quotes,
          transactions: parsed.transactions,
          capital: parsed.capital || 0,
          companyName: parsed.companyName
        });
      } catch {
        setImportError("Erreur lors de la lecture du fichier JSON. Assurez-vous qu'il s'agit d'un fichier de sauvegarde correct.");
      }
    };
    reader.readAsText(file);
  };

  const confirmImportBackup = () => {
    if (!pendingImportData) return;
    onImportData({
      clients: pendingImportData.clients,
      invoices: pendingImportData.invoices,
      quotes: pendingImportData.quotes,
      transactions: pendingImportData.transactions,
      capital: pendingImportData.capital
    });
    if (pendingImportData.companyName) {
      setFormData({
        ...formData,
        companyName: pendingImportData.companyName
      });
    }
    setPendingImportData(null);
    setImportSuccess(true);
    setTimeout(() => setImportSuccess(false), 4000);
  };

  // Danger Reset Handler
  const handleConfirmReset = () => {
    setResetError('');
    if (resetConfirmText.trim().toUpperCase() !== 'REINITIALISER') {
      setResetError('Confirmation invalide. Veuillez saisir exactement le mot REINITIALISER.');
      return;
    }

    onResetAllData();
    setCapitalInput('0');
    setResetConfirmText('');
    setShowResetConfirm(false);
    setResetSuccess(true);
    setTimeout(() => setResetSuccess(false), 5000);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6" id="settings-page">
      <div className="flex items-center justify-between border-b border-stone-200/60 pb-5">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-stone-950 flex items-center gap-2">
            <SettingsIcon className="w-6 h-6 text-[#541515]" />
            Configuration & Gestion de l'Entreprise
          </h1>
          <p className="text-sm text-stone-500 mt-1 font-medium">
            Coordonnées officielles, statut fiscal, archivage automatique (+2 ans) et sauvegardes certifiées.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Identité */}
        <div className="bg-white border border-stone-200/50 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-stone-900 flex items-center gap-2">
            <Building className="w-5 h-5 text-stone-400" />
            Identité Administrative & Logo
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Nom Commercial / Entreprise</label>
              <input
                type="text"
                value={formData.companyName}
                onChange={e => setFormData({ ...formData, companyName: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515] transition"
                placeholder="Ex: Martin Services"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Nom de l'Entrepreneur</label>
              <input
                type="text"
                value={formData.ownerName}
                onChange={e => setFormData({ ...formData, ownerName: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515] transition"
                placeholder="Ex: Jean Martin"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Numéro SIRET (France)</label>
              <input
                type="text"
                value={formData.siret}
                onChange={e => setFormData({ ...formData, siret: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515] transition"
                placeholder="Ex: 123 456 789 00012"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Numéro de TVA Intracommunautaire</label>
              <input
                type="text"
                value={formData.vatNumber}
                onChange={e => setFormData({ ...formData, vatNumber: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515] transition"
                placeholder="Ex: FR 12 345678901 (Optionnel)"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Numéro NIF (Madagascar)</label>
              <input
                type="text"
                value={formData.nif || ''}
                onChange={e => setFormData({ ...formData, nif: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515] transition"
                placeholder="Ex: 401 86 122 96"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Numéro STAT (Madagascar)</label>
              <input
                type="text"
                value={formData.stat || ''}
                onChange={e => setFormData({ ...formData, stat: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515] transition"
                placeholder="Ex: 63122 12 2024 0 01200"
              />
            </div>
          </div>
        </div>

        {/* Configuration de la Comptabilité & Capital */}
        <div className="bg-white border border-stone-200/50 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-stone-900 flex items-center gap-2">
            <PiggyBank className="w-5 h-5 text-[#541515]" />
            Comptabilité Pro & Capital Social
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Capital Initial (Ariary)</label>
              <input
                type="number"
                value={capitalInput}
                onChange={e => setCapitalInput(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm font-mono font-bold text-stone-800 focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515] transition"
                placeholder="Ex: 10000000"
                min="0"
                required
              />
              <p className="text-3xs text-stone-400 mt-1 font-medium">Votre capital de base pour le calcul de votre trésorerie globale en temps réel.</p>
            </div>
            <div className="flex flex-col justify-center bg-stone-50 p-4 rounded-xl border border-stone-200/50">
              <span className="text-2xs text-stone-400 font-bold uppercase tracking-wide block">Capital Actuel Configuré :</span>
              <span className="text-lg font-black text-[#541515] font-mono">{formatAriary(parseFloat(capitalInput) || 0)}</span>
            </div>
          </div>
        </div>

        {/* Contact */}
        <div className="bg-white border border-stone-200/50 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-stone-900 flex items-center gap-2">
            <Mail className="w-5 h-5 text-stone-400" />
            Contact & Coordonnées
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">E-mail</label>
              <input
                type="email"
                value={formData.email}
                onChange={e => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515] transition"
                placeholder="Ex: jean.martin@example.com"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Téléphone Principal (WhatsApp)</label>
              <input
                type="tel"
                value={formData.phone}
                onChange={e => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515] transition font-mono font-bold"
                placeholder="Ex: 033 51 848 75"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Téléphone Secondaire / Ligne 2</label>
              <input
                type="tel"
                value={formData.phoneSecondary || ''}
                onChange={e => setFormData({ ...formData, phoneSecondary: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515] transition font-mono font-bold"
                placeholder="Ex: 038 85 430 13"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Adresse Postale (Siège)</label>
              <textarea
                value={formData.address}
                onChange={e => setFormData({ ...formData, address: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515] transition h-20"
                placeholder="Ex: Lot 0704b41BIS ANTSEVA ANTSIRABE"
                required
              />
            </div>
          </div>
        </div>

        {/* Régime fiscal & social */}
        <div className="bg-white border border-stone-200/50 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-stone-900 flex items-center gap-2">
            <Key className="w-5 h-5 text-stone-400" />
            Régime Fiscal & Social (Législation Française / Malgache)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Statut Juridique</label>
              <select
                value={formData.legalStatus}
                onChange={e => setFormData({ ...formData, legalStatus: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515] transition bg-white font-medium text-stone-800"
              >
                <option value="micro-entreprise">Micro-entreprise (Auto-entrepreneur)</option>
                <option value="ei-reel">Entreprise Individuelle (Régime Réel)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Nature de l'Activité</label>
              <select
                value={formData.activityType}
                onChange={e => setFormData({ ...formData, activityType: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515] transition bg-white font-medium text-stone-800"
              >
                <option value="service">Prestation de services (BNC / BIC - Artisanal / Commercial)</option>
                <option value="liberal">Profession libérale réglementée (CIPAV / BNC)</option>
                <option value="vente">Achat / Vente de marchandises (BIC)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Régime de TVA</label>
              <select
                value={formData.vatRegime}
                onChange={e => setFormData({ ...formData, vatRegime: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515] transition bg-white font-medium text-stone-800"
              >
                <option value="non-assujetti">Franchise en base de TVA (Non assujetti - Art. 293 B du CGI / Malgache)</option>
                <option value="assujetti">Assujetti à la TVA (Réel simplifié / Réel normal)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Option pour le Versement Libératoire (Impôt)</label>
              <select
                value={formData.taxSystem}
                onChange={e => setFormData({ ...formData, taxSystem: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515] transition bg-white font-medium text-stone-800"
                disabled={formData.legalStatus !== 'micro-entreprise'}
              >
                <option value="standard">Non (Régime standard, barème progressif de l'IR)</option>
                <option value="liberatoire">Oui (Prélèvement de 1%, 1.7% ou 2.2% selon l'activité)</option>
              </select>
            </div>
          </div>

          <div className="bg-stone-50 border border-stone-200/60 rounded-xl p-4 flex gap-3 text-xs text-stone-600 leading-relaxed">
            <Info className="w-5 h-5 text-[#541515] shrink-0 mt-0.5" />
            <div className="text-left">
              <span className="font-bold text-stone-850 block mb-0.5">Législations & Mentions d'activité :</span>
              <ul className="list-disc pl-4 space-y-1 text-stone-500 font-medium">
                <li><strong>Mentions de Franchise de TVA :</strong> Les mentions légales de franchise sont appliquées automatiquement sur tous les devis et factures d'installations électriques et de réseaux.</li>
                <li><strong>Devise Principale :</strong> Tous vos montants de caisse et de facturation sont calculés en **Ariary (Ar)**.</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Module Archivage Automatique (+2 ans) & Performance Base Locale */}
        <div className="bg-white border border-stone-200/60 rounded-2xl p-6 shadow-sm space-y-5 text-left">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-4">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-stone-900 flex items-center gap-2">
                <Archive className="w-5 h-5 text-[#541515]" />
                Archivage Automatique & Performance de la Base Locale
              </h2>
              <p className="text-xs text-stone-500 font-medium leading-relaxed">
                Maintient la rapidité du navigateur en déplaçant automatiquement les factures et devis de plus de 2 ans ({cutoffDate}) dans les archives historiques sans aucune suppression.
              </p>
            </div>
            
            <div className="flex items-center gap-2 shrink-0">
              <span className={`px-2.5 py-1 rounded-full text-xs font-bold font-mono border ${
                formData.autoArchiveEnabled 
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                  : 'bg-stone-100 text-stone-600 border-stone-200'
              }`}>
                {formData.autoArchiveEnabled ? 'AUTO-ARCHIVAGE ACTIF' : 'AUTO-ARCHIVAGE DÉSACTIVÉ'}
              </span>
            </div>
          </div>

          {/* Metrics Overview */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 space-y-1">
              <span className="text-[10px] font-bold uppercase text-stone-500 block">Factures Éligibles (+2 ans)</span>
              <p className="text-xl font-black text-stone-950 font-mono">{oldInvoicesCount}</p>
              <span className="text-[10px] text-stone-500 font-mono">
                {oldArchivedInvoicesCount} archivées / {oldPendingInvoicesCount} en attente
              </span>
            </div>

            <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 space-y-1">
              <span className="text-[10px] font-bold uppercase text-stone-500 block">Devis Éligibles (+2 ans)</span>
              <p className="text-xl font-black text-stone-950 font-mono">{oldQuotesCount}</p>
              <span className="text-[10px] text-stone-500 font-mono">
                {oldArchivedQuotesCount} archivés / {oldPendingQuotesCount} en attente
              </span>
            </div>

            <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 space-y-1">
              <span className="text-[10px] font-bold uppercase text-stone-500 block">Total Documents Archivés</span>
              <p className="text-xl font-black text-[#541515] font-mono">
                {totalArchivedInvoices + totalArchivedQuotes}
              </p>
              <span className="text-[10px] text-stone-500 font-mono">Factures & Devis</span>
            </div>

            <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 space-y-1">
              <span className="text-[10px] font-bold uppercase text-stone-500 block">Date Butoir d'Archivage</span>
              <p className="text-sm font-black text-stone-900 font-mono mt-1.5">{cutoffDate}</p>
              <span className="text-[10px] text-stone-500">Antériorité : {retentionYears} ans</span>
            </div>
          </div>

          {/* Form Settings for Auto Archive */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-700 uppercase">
                Exécution Automatique au Chargement
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="autoArchiveCheck"
                  checked={formData.autoArchiveEnabled ?? true}
                  onChange={e => setFormData({ ...formData, autoArchiveEnabled: e.target.checked })}
                  className="w-4 h-4 text-[#541515] rounded border-stone-300 focus:ring-[#541515] cursor-pointer"
                />
                <label htmlFor="autoArchiveCheck" className="text-xs text-stone-700 font-medium cursor-pointer">
                  Archiver automatiquement les documents de plus de 2 ans à l'ouverture de l'application
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-700 uppercase">
                Délai de Conservation avant Archivage
              </label>
              <select
                value={formData.archiveRetentionYears || 2}
                onChange={e => setFormData({ ...formData, archiveRetentionYears: parseInt(e.target.value, 10) })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium cursor-pointer"
              >
                <option value={1}>1 an (12 mois d'activité active)</option>
                <option value={2}>2 ans (Recommandé - 24 mois d'activité active)</option>
                <option value={3}>3 ans (36 mois d'activité active)</option>
                <option value={5}>5 ans (60 mois d'activité active)</option>
              </select>
            </div>
          </div>

          {/* Last Run Info */}
          <div className="text-[11px] text-stone-500 flex flex-wrap items-center justify-between gap-2 bg-stone-50 px-3.5 py-2.5 rounded-xl border border-stone-200">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-stone-400" />
              Dernière exécution de l'archivage automatique :{' '}
              <strong className="text-stone-800 font-mono">
                {formData.lastAutoArchiveDate ? new Date(formData.lastAutoArchiveDate).toLocaleString('fr-FR') : 'Non encore exécuté'}
              </strong>
            </span>
            <span className="text-[10px] text-stone-400 font-mono">Conservation légale intégrale garantie</span>
          </div>

          {/* Action Trigger Buttons */}
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleExecuteAutoArchive}
              className="px-4 py-2.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Exécuter l'Archivage (+2 ans) Maintenant</span>
            </button>

            <button
              type="button"
              onClick={handleExportArchivedDocuments}
              className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-stone-300 shadow-xs"
            >
              <Download className="w-3.5 h-3.5 text-stone-600" />
              <span>Exporter les Archives (+2 ans) en JSON</span>
            </button>

            <button
              type="button"
              onClick={() => handleExportCSV('archives')}
              className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-stone-300 shadow-xs"
            >
              <Download className="w-3.5 h-3.5 text-stone-600" />
              <span>Exporter les Archives en CSV</span>
            </button>
          </div>

          {archiveExecutionResult && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-xl font-bold flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Archivage automatique exécuté à {archiveExecutionResult.timestamp} :{' '}
                {archiveExecutionResult.archivedInvoices} facture(s) et {archiveExecutionResult.archivedQuotes} devis de plus de {retentionYears} ans ont été archivés avec succès.
              </span>
            </div>
          )}
        </div>

        {/* Sauvegarde & Export Sheets / Drive */}
        <div className="bg-white border border-stone-200/50 rounded-2xl p-6 shadow-sm space-y-4 text-left">
          <h2 className="text-lg font-bold text-stone-900 flex items-center gap-2">
            <Download className="w-5 h-5 text-[#541515]" />
            Sauvegarde & Exportations (Google Sheets / Excel)
          </h2>
          <p className="text-xs text-stone-500 leading-relaxed max-w-2xl font-medium">
            Pour sauvegarder vos données dans vos espaces de stockage distants (Google Drive, Sheets, Excel), vous pouvez exporter vos tables sous format de fichiers Excel-compatibles (CSV) ou exporter une archive de sécurité complète ré-importable instantanément.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2">
            <button
              type="button"
              onClick={() => handleExportCSV('transactions')}
              className="px-4 py-2.5 bg-stone-50 hover:bg-stone-100 border border-stone-200 text-stone-800 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              Livre de Caisse (CSV)
            </button>
            <button
              type="button"
              onClick={() => handleExportCSV('invoices')}
              className="px-4 py-2.5 bg-stone-50 hover:bg-stone-100 border border-stone-200 text-stone-800 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              Liste Factures (CSV)
            </button>
            <button
              type="button"
              onClick={() => handleExportCSV('clients')}
              className="px-4 py-2.5 bg-stone-50 hover:bg-stone-100 border border-stone-200 text-stone-800 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              Base Clients CRM (CSV)
            </button>
          </div>

          <div className="border-t border-stone-100 pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <span className="text-xs font-bold text-stone-700 block">Télécharger une Archive de Sécurité Complète</span>
              <button
                type="button"
                onClick={handleExportJSON}
                className="px-4 py-3 bg-[#541515]/5 hover:bg-[#541515]/10 border border-[#541515]/20 text-[#541515] rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer w-full"
              >
                <Download className="w-3.5 h-3.5" />
                Télécharger l'Archive .JSON de sauvegarde
              </button>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-stone-700 block">Restaurer une Archive de Sécurité</span>
              <div className="relative cursor-pointer">
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImportFile}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div className="px-4 py-3 bg-stone-50 hover:bg-stone-100 border border-stone-200 border-dashed text-stone-700 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-stone-400" />
                  Sélectionner un fichier de sauvegarde (.json)
                </div>
              </div>
            </div>
          </div>

          {pendingImportData && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-3">
              <p className="text-xs font-bold text-amber-900">
                Confirmer l'importation de cette sauvegarde ({pendingImportData.clients.length} client(s), {pendingImportData.invoices.length} facture(s), {pendingImportData.quotes.length} devis, {pendingImportData.transactions.length} écriture(s)) ? Cette action remplacera les données actuelles.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingImportData(null)}
                  className="px-3 py-1.5 bg-white border border-stone-200 text-stone-700 rounded-lg text-xs font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={confirmImportBackup}
                  className="px-4 py-1.5 bg-[#541515] text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  Confirmer la Restauration
                </button>
              </div>
            </div>
          )}

          {importSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-100 text-emerald-850 text-xs rounded-xl font-bold flex items-center justify-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              Archive de sécurité restaurée avec succès ! Les données ont été chargées.
            </div>
          )}

          {importError && (
            <div className="p-3 bg-red-50 border border-red-100 text-red-800 text-xs rounded-xl font-bold flex items-center justify-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-600" />
              {importError}
            </div>
          )}
        </div>

        {/* Danger Zone: Réinitialiser le compte */}
        <div className="bg-red-50/40 border border-red-100 rounded-2xl p-6 shadow-sm space-y-4 text-left">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-base font-bold text-red-950">Zone de Danger : Réinitialisation Complète</h2>
              <p className="text-xs text-red-700 leading-relaxed max-w-xl font-medium">
                Cette action supprimera instantanément et de manière irréversible toutes les écritures de Krukov Tek Antsirabe : Clients, Devis, Factures, et Historique de Caisse.
              </p>
            </div>
          </div>

          {showResetConfirm ? (
            <div className="p-4 bg-white border border-red-200 rounded-xl space-y-3 max-w-lg">
              <p className="text-xs font-bold text-red-900">
                Pour confirmer la suppression totale, saisissez le mot REINITIALISER ci-dessous :
              </p>
              <input
                type="text"
                value={resetConfirmText}
                onChange={e => setResetConfirmText(e.target.value)}
                placeholder="REINITIALISER"
                className="w-full px-3 py-2 border border-red-200 rounded-lg text-xs font-mono"
              />
              {resetError && <p className="text-xs font-bold text-red-600">{resetError}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowResetConfirm(false);
                    setResetConfirmText('');
                    setResetError('');
                  }}
                  className="px-3 py-1.5 bg-stone-100 text-stone-700 rounded-lg text-xs font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  Confirmer la Réinitialisation
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Réinitialiser tout le compte à zéro
            </button>
          )}

          {resetSuccess && (
            <div className="p-3 bg-red-100 text-red-900 border border-red-200 text-xs rounded-xl text-center font-bold">
              Le compte a été réinitialisé à zéro avec succès. Vous pouvez configurer un nouveau départ.
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-stone-100 pt-5">
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-3.5 bg-stone-950 hover:bg-[#541515] text-white font-bold rounded-xl text-sm shadow-lg transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
          >
            {isSaving ? 'Enregistrement...' : 'Enregistrer toutes les configurations'}
          </button>
        </div>

        {saveError && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl text-center font-bold">
            {saveError}
          </div>
        )}

        {saveSuccess && (
          <div className="p-3 bg-emerald-50 border border-emerald-100 text-emerald-850 text-sm rounded-xl text-center font-bold flex items-center justify-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            Configuration et capital sauvegardés avec succès.
          </div>
        )}
      </form>
    </div>
  );
}
