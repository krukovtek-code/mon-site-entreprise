import React, { useState, useEffect } from 'react';
import { Invoice, Client, InvoiceItem, CompanySettings, DocumentHistoryEvent } from '../types';
import InvoicePrint from './InvoicePrint';
import { 
  formatAriary, 
  generateInvoiceWhatsAppMessage, 
  formatDateTimeFR,
  isOlderThanYears,
  getDocumentAgeInfo
} from '../utils';
import { 
  FileText, 
  Search, 
  Plus, 
  Filter, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  Ban, 
  Eye, 
  ArrowLeft, 
  MessageSquare, 
  Send, 
  History, 
  Archive, 
  ArchiveRestore, 
  DollarSign, 
  Check, 
  PlusCircle, 
  Sparkles,
  CreditCard,
  Download,
  FileSpreadsheet,
  X
} from 'lucide-react';
import { downloadInvoicePDF, downloadInvoiceDOCX } from '../services/documentGenerator';
import { buildWhatsAppLink } from '../services/whatsappService';

interface InvoicesProps {
  invoices: Invoice[];
  clients: Client[];
  settings: CompanySettings;
  onAddInvoice: (invoice: Invoice) => Promise<void>;
  onUpdateInvoice: (invoice: Invoice) => Promise<void>;
  onTriggerPaymentLogged: (invoice: Invoice, paymentMethod: string) => Promise<void>;
  onAddClient: (client: Client) => Promise<void>;
}

export default function Invoices({ 
  invoices, 
  clients, 
  settings, 
  onAddInvoice, 
  onUpdateInvoice, 
  onTriggerPaymentLogged,
  onAddClient 
}: InvoicesProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [activePrintInvoice, setActivePrintInvoice] = useState<Invoice | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showArchived, setShowArchived] = useState(false);
  
  // WhatsApp Notification Modal State
  const [whatsAppInvoice, setWhatsAppInvoice] = useState<Invoice | null>(null);
  const [whatsAppMode, setWhatsAppMode] = useState<'client_send' | 'admin_alert' | 'payment_receipt' | 'reminder'>('client_send');
  const [recipientPhone, setRecipientPhone] = useState<string>('');
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  // History & Tracking Modal State
  const [historyInvoice, setHistoryInvoice] = useState<Invoice | null>(null);

  // Payment Settlement Modal State
  const [settlingInvoice, setSettlingInvoice] = useState<Invoice | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'mvola' | 'orange_money' | 'airtel_money' | 'virement' | 'especes'>('mvola');
  const [cancelConfirmInvoice, setCancelConfirmInvoice] = useState<Invoice | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string>('');
  const [errorBanner, setErrorBanner] = useState<string>('');

  // New Invoice Form State
  const [selectedClientId, setSelectedClientId] = useState('');
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30); // Default due in 30 days
    return d.toISOString().split('T')[0];
  });
  const [items, setItems] = useState<InvoiceItem[]>([
    { id: '1', description: '', unitPriceHT: 0, quantity: 1, vatRate: settings.vatRegime === 'assujetti' ? 20 : 0 }
  ]);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Quick Client CRM State
  const [showQuickClient, setShowQuickClient] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickEmail, setQuickEmail] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [quickAddress, setQuickAddress] = useState('');

  // Auto-generate Invoice ID
  const [invoiceId, setInvoiceId] = useState('');

  useEffect(() => {
    if (showAddForm) {
      const year = new Date().getFullYear();
      const relevantInvoices = invoices.filter(inv => inv.id.startsWith(`F${year}-`));
      const nextNum = relevantInvoices.length + 1;
      const paddedNum = nextNum.toString().padStart(3, '0');
      setInvoiceId(`F${year}-${paddedNum}`);
    }
  }, [showAddForm, invoices]);

  const handleAddItem = () => {
    setItems([
      ...items,
      { id: Date.now().toString(), description: '', unitPriceHT: 0, quantity: 1, vatRate: settings.vatRegime === 'assujetti' ? 20 : 0 }
    ]);
  };

  const handleRemoveItem = (id: string) => {
    if (items.length > 1) {
      setItems(items.filter(item => item.id !== id));
    }
  };

  const handleItemChange = (id: string, field: keyof InvoiceItem, value: any) => {
    setItems(items.map(item => {
      if (item.id === id) {
        return { ...item, [field]: value };
      }
      return item;
    }));
  };

  const calculateTotals = () => {
    let totalHT = 0;
    let totalVAT = 0;
    
    items.forEach(item => {
      const lineHT = item.unitPriceHT * item.quantity;
      const lineVAT = lineHT * (item.vatRate / 100);
      totalHT += lineHT;
      totalVAT += lineVAT;
    });

    const totalTTC = totalHT + totalVAT;
    return { totalHT, totalVAT, totalTTC };
  };

  const { totalHT, totalVAT, totalTTC } = calculateTotals();

  const handleSaveInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner('');
    if (!selectedClientId) {
      setErrorBanner('Veuillez sélectionner un client.');
      return;
    }
    setIsSubmitting(true);

    try {
      const client = clients.find(c => c.id === selectedClientId);
      if (!client) throw new Error('Client introuvable');

      const now = new Date();
      const timeStr = now.toTimeString().split(' ')[0];
      const isoStr = now.toISOString();

      const initialHistory: DocumentHistoryEvent[] = [
        {
          timestamp: isoStr,
          date: issueDate,
          time: timeStr,
          action: 'Émission Facture',
          note: `Facture émise pour un montant net de ${formatAriary(totalTTC)}`,
          author: settings.ownerName || 'Direction Krukov Tek'
        }
      ];

      const newInv: Invoice = {
        id: invoiceId,
        clientId: selectedClientId,
        clientName: client.name,
        issueDate,
        issueTime: timeStr,
        issueDateTime: isoStr,
        dueDate,
        items,
        totalHT,
        totalTTC,
        totalVAT,
        status: 'pending',
        archived: false,
        notes,
        history: initialHistory
      };

      await onAddInvoice(newInv);
      
      setShowAddForm(false);
      setSelectedClientId('');
      setItems([{ id: '1', description: '', unitPriceHT: 0, quantity: 1, vatRate: settings.vatRegime === 'assujetti' ? 20 : 0 }]);
      setNotes('');
      setFeedbackBanner(`Facture ${newInv.id} créée avec succès.`);

      openWhatsAppModal(newInv, 'client_send');
    } catch (err) {
      console.error(err);
      setErrorBanner('Erreur lors de la création de la facture.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmPayment = async () => {
    if (!settlingInvoice) return;
    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0];
    const dateStr = now.toISOString().split('T')[0];

    const newHistoryEvent: DocumentHistoryEvent = {
      timestamp: now.toISOString(),
      date: dateStr,
      time: timeStr,
      action: 'Règlement Encaissé',
      note: `Paiement intégral de ${formatAriary(settlingInvoice.totalTTC)} perçu via ${paymentMethod.toUpperCase()}`,
      author: settings.ownerName || 'Direction'
    };

    const updated: Invoice = {
      ...settlingInvoice,
      status: 'paid',
      history: [...(settlingInvoice.history || []), newHistoryEvent]
    };

    await onUpdateInvoice(updated);
    await onTriggerPaymentLogged(updated, paymentMethod);
    setSettlingInvoice(null);
    setFeedbackBanner(`Facture ${updated.id} réglée avec succès.`);
    openWhatsAppModal(updated, 'payment_receipt');
  };

  const handleCancelInvoice = async (invoice: Invoice) => {
    const now = new Date();
    const newHistoryEvent: DocumentHistoryEvent = {
      timestamp: now.toISOString(),
      date: now.toISOString().split('T')[0],
      time: now.toTimeString().split(' ')[0],
      action: 'Facture Annulée',
      note: 'Annulation comptable de la facture',
      author: settings.ownerName || 'Direction'
    };

    await onUpdateInvoice({
      ...invoice,
      status: 'cancelled',
      history: [...(invoice.history || []), newHistoryEvent]
    });
    setCancelConfirmInvoice(null);
    setFeedbackBanner(`Facture ${invoice.id} annulée.`);
  };

  const handleToggleArchive = async (invoice: Invoice) => {
    const now = new Date();
    const newArchived = !invoice.archived;
    const newHistoryEvent: DocumentHistoryEvent = {
      timestamp: now.toISOString(),
      date: now.toISOString().split('T')[0],
      time: now.toTimeString().split(' ')[0],
      action: newArchived ? 'Facture Archivée' : 'Facture Restaurée',
      note: newArchived ? 'Facture déplacée vers les archives comptables' : 'Facture restaurée dans la liste active',
      author: settings.ownerName || 'Direction'
    };

    await onUpdateInvoice({
      ...invoice,
      archived: newArchived,
      history: [...(invoice.history || []), newHistoryEvent]
    });
  };

  const handleQuickClientAdd = async () => {
    if (!quickName.trim()) {
      setErrorBanner('Veuillez renseigner le nom du client.');
      return;
    }
    const newId = `CLI-${Date.now().toString().slice(-4)}`;
    const newClient: Client = {
      id: newId,
      name: quickName.trim(),
      email: quickEmail.trim(),
      phone: quickPhone.trim(),
      address: quickAddress.trim()
    };
    await onAddClient(newClient);
    setSelectedClientId(newId);
    setShowQuickClient(false);
    setQuickName('');
    setQuickEmail('');
    setQuickPhone('');
    setQuickAddress('');
  };

  // WhatsApp Dialog Helper
  const openWhatsAppModal = (invoice: Invoice, mode: 'client_send' | 'admin_alert' | 'payment_receipt' | 'reminder' = 'client_send') => {
    setWhatsAppInvoice(invoice);
    setWhatsAppMode(mode);
    const client = clients.find(c => c.id === invoice.clientId);
    if (mode === 'admin_alert') {
      setRecipientPhone(settings.phone || '0335184875');
    } else {
      setRecipientPhone(client?.phone || '');
    }
  };

  const getWhatsAppUrl = () => {
    if (!whatsAppInvoice) return 'https://api.whatsapp.com/send';
    const phoneToUse = recipientPhone || settings.phone || '0335184875';
    const msg = generateInvoiceWhatsAppMessage(whatsAppInvoice, settings, whatsAppMode);
    return buildWhatsAppLink(phoneToUse, msg);
  };

  const copyWhatsApp = () => {
    if (!whatsAppInvoice) return;
    const msg = generateInvoiceWhatsAppMessage(whatsAppInvoice, settings, whatsAppMode);
    navigator.clipboard.writeText(msg);
    setCopiedSuccess(true);
    setTimeout(() => setCopiedSuccess(false), 2500);
  };

  const getStatusBadge = (status: Invoice['status']) => {
    switch (status) {
      case 'paid':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-3xs font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200/50"><CheckCircle2 className="w-3 h-3" /> Payée</span>;
      case 'pending':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-3xs font-black uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200/50"><Clock className="w-3 h-3" /> En attente</span>;
      case 'overdue':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-3xs font-black uppercase tracking-wider bg-red-50 text-red-800 border border-red-200/50"><AlertCircle className="w-3 h-3" /> En retard</span>;
      case 'cancelled':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-3xs font-black uppercase tracking-wider bg-stone-100 text-stone-600"><Ban className="w-3 h-3" /> Annulée</span>;
      default:
        return null;
    }
  };

  const filteredInvoices = invoices.filter(invoice => {
    const isArchived = Boolean(invoice.archived);
    if (!showArchived && isArchived) return false;
    if (showArchived && !isArchived) return false;

    const matchesSearch = 
      invoice.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.clientName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || invoice.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 text-left" id="invoices-module">
      {feedbackBanner && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs text-emerald-800 font-semibold flex items-center justify-between">
          <span>{feedbackBanner}</span>
          <button type="button" onClick={() => setFeedbackBanner('')} className="text-emerald-700 font-bold cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {errorBanner && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5 text-xs text-rose-800 font-semibold flex items-center justify-between">
          <span>{errorBanner}</span>
          <button type="button" onClick={() => setErrorBanner('')} className="text-rose-700 font-bold cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Print Modal */}
      {activePrintInvoice && (
        <InvoicePrint
          invoice={activePrintInvoice}
          settings={settings}
          client={clients.find(c => c.id === activePrintInvoice.clientId)}
          onClose={() => setActivePrintInvoice(null)}
        />
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-stone-200/60 pb-5">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-stone-950 flex items-center gap-2.5">
            <FileText className="w-6 h-6 text-[#541515]" />
            Facturation & Recettes
          </h1>
          <p className="text-sm text-stone-500 mt-1 font-medium">
            Factures certifiées horodatées, notifications WhatsApp adaptives (Direction & Client) et encaissement Mvola/Espèces.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowArchived(!showArchived)}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
              showArchived 
                ? 'bg-amber-100 text-amber-900 border-amber-300' 
                : 'bg-white text-stone-600 border-stone-300 hover:bg-stone-50'
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            <span>{showArchived ? 'Factures Actives' : 'Archives Historiques'}</span>
          </button>

          {!showAddForm && (
            <button
              onClick={() => setShowAddForm(true)}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-xl text-xs font-bold shadow-md transition shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nouvelle Facture
            </button>
          )}
        </div>
      </div>

      {/* Add Form */}
      {showAddForm ? (
        <div className="bg-white border border-stone-200/60 rounded-2xl p-6 shadow-sm space-y-6 animate-in fade-in duration-200">
          <div className="flex items-center justify-between border-b border-stone-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-stone-900">Édition Facture : {invoiceId}</h2>
              <p className="text-xs text-stone-500">Document comptable légal certifié.</p>
            </div>
            <button
              onClick={() => setShowAddForm(false)}
              className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-xl transition cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSaveInvoice} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-stone-700 uppercase">Client *</label>
                  <button
                    type="button"
                    onClick={() => setShowQuickClient(!showQuickClient)}
                    className="text-3xs text-[#541515] font-black hover:underline cursor-pointer"
                  >
                    + Nouveau Client
                  </button>
                </div>
                {showQuickClient ? (
                  <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl space-y-2">
                    <input
                      type="text"
                      placeholder="Nom / Société *"
                      value={quickName}
                      onChange={e => setQuickName(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs"
                      required
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Téléphone (WhatsApp)"
                        value={quickPhone}
                        onChange={e => setQuickPhone(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs"
                      />
                      <input
                        type="email"
                        placeholder="Email"
                        value={quickEmail}
                        onChange={e => setQuickEmail(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs"
                      />
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleQuickClientAdd}
                        className="px-3 py-1 bg-[#541515] text-white text-3xs font-bold rounded-lg cursor-pointer"
                      >
                        Enregistrer
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowQuickClient(false)}
                        className="px-3 py-1 bg-stone-200 text-stone-600 text-3xs font-bold rounded-lg cursor-pointer"
                      >
                        Annuler
                      </button>
                    </div>
                  </div>
                ) : (
                  <select
                    value={selectedClientId}
                    onChange={e => setSelectedClientId(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium bg-white cursor-pointer"
                    required
                  >
                    <option value="">-- Choisir un client existant --</option>
                    {clients.map(c => (
                      <option key={c.id} value={c.id}>{c.name} {c.phone ? `(${c.phone})` : ''}</option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Date d'émission</label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={e => setIssueDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs bg-white"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Échéance de Paiement</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs bg-white"
                  required
                />
              </div>
            </div>

            {/* Line items */}
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wider">Lignes de Facturation</h3>
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="flex items-center gap-1 text-2xs text-[#541515] font-black cursor-pointer hover:underline"
                >
                  <PlusCircle className="w-4 h-4" /> Ajouter une ligne
                </button>
              </div>

              {items.map((item) => (
                <div key={item.id} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center bg-stone-50 p-3 rounded-xl border border-stone-200/60">
                  <div className="md:col-span-6">
                    <input
                      type="text"
                      value={item.description}
                      onChange={e => handleItemChange(item.id, 'description', e.target.value)}
                      placeholder="Description de la prestation / fourniture..."
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs"
                      required
                    />
                  </div>
                  <div className="md:col-span-3">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="Prix Unitaire (Ar)"
                      value={item.unitPriceHT || ''}
                      onChange={e => handleItemChange(item.id, 'unitPriceHT', parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs font-mono font-bold"
                      required
                    />
                  </div>
                  <div className="md:col-span-2">
                    <input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={e => handleItemChange(item.id, 'quantity', parseInt(e.target.value) || 1)}
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs text-center font-mono font-bold"
                      required
                    />
                  </div>
                  <div className="md:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.id)}
                      disabled={items.length <= 1}
                      className="p-1.5 text-stone-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Total Recap */}
            <div className="bg-stone-50 border border-stone-200/80 rounded-xl p-4 flex flex-col md:flex-row justify-between items-center gap-4">
              <div className="w-full md:w-1/2">
                <textarea
                  rows={2}
                  placeholder="Notes, mentions particulières, références bon de commande..."
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs"
                />
              </div>
              <div className="text-right space-y-1 w-full md:w-auto">
                <div className="text-xs text-stone-500 font-mono">Total HT : {formatAriary(totalHT)}</div>
                <div className="text-base font-mono font-black text-stone-950">
                  Net à Payer : {formatAriary(settings.vatRegime === 'assujetti' ? totalTTC : totalHT)}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <Check className="w-4 h-4" />
                {isSubmitting ? 'Émission...' : 'Émettre & Notifier Facture'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* List View */
        <div className="space-y-4">
          {/* Search & Status Filters */}
          <div className="bg-white border border-stone-200/60 rounded-xl p-3.5 flex flex-col md:flex-row gap-3 items-center justify-between shadow-xs">
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Rechercher facture, client..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 bg-stone-100 p-1 rounded-lg">
              {[
                { id: 'all', label: 'Toutes' },
                { id: 'pending', label: 'En attente' },
                { id: 'paid', label: 'Payées' },
                { id: 'cancelled', label: 'Annulées' }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                    statusFilter === tab.id 
                      ? 'bg-[#541515] text-white shadow-xs' 
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          {filteredInvoices.length === 0 ? (
            <div className="bg-white border border-stone-200/60 rounded-2xl p-12 text-center text-stone-400 space-y-2">
              <FileText className="w-12 h-12 text-stone-200 mx-auto" />
              <p className="font-bold text-stone-900">
                {showArchived ? 'Aucune facture dans les archives' : 'Aucune facture trouvée'}
              </p>
              <p className="text-xs text-stone-500">Émettez une facture ou convertissez un devis accepté.</p>
            </div>
          ) : (
            <div className="bg-white border border-stone-200/70 rounded-xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left text-xs border-collapse min-w-[700px]">
                  <thead className="bg-stone-100/80 text-stone-600 text-[10px] uppercase font-bold border-b border-stone-200">
                  <tr>
                    <th className="px-4 py-3 font-mono">N° Facture</th>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Émission</th>
                    <th className="px-4 py-3">Échéance</th>
                    <th className="px-4 py-3 text-right">Net à Payer (Ar)</th>
                    <th className="px-4 py-3 text-center">Statut</th>
                    <th className="px-4 py-3 text-right">Actions Pro</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-[11px]">
                  {filteredInvoices.map(invoice => {
                    const isOld = isOlderThanYears(invoice.issueDate, 2);
                    return (
                    <tr key={invoice.id} className="hover:bg-stone-50/60 transition">
                      <td className="px-4 py-3 font-mono font-bold text-[#541515]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>{invoice.id}</span>
                          {invoice.archived && (
                            <span className="px-1.5 py-0.2 rounded bg-stone-200 text-stone-700 text-[9px] font-mono font-bold">
                              ARCHIVÉ
                            </span>
                          )}
                          {isOld && (
                            <span 
                              className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[8.5px] font-mono font-bold"
                              title={`Ancienneté: ${getDocumentAgeInfo(invoice.issueDate)}`}
                            >
                              +2 ANS
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-bold text-stone-900">{invoice.clientName}</td>
                      <td className="px-4 py-3 text-stone-600 font-mono text-[10px]">
                        {invoice.issueDate} {invoice.issueTime ? `(${invoice.issueTime.slice(0, 5)})` : ''}
                      </td>
                      <td className="px-4 py-3 text-stone-500 font-mono text-[10px]">{invoice.dueDate}</td>
                      <td className="px-4 py-3 text-right font-mono font-black text-stone-950 text-xs">
                        {formatAriary(settings.vatRegime === 'assujetti' ? invoice.totalTTC : invoice.totalHT)}
                      </td>
                      <td className="px-4 py-3 text-center">{getStatusBadge(invoice.status)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* WhatsApp Adaptive Trigger */}
                          <button
                            onClick={() => openWhatsAppModal(invoice, invoice.status === 'paid' ? 'payment_receipt' : 'client_send')}
                            className="p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg text-[10px] font-bold border border-emerald-200 transition cursor-pointer"
                            title="Envoyer notification WhatsApp"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-emerald-700" />
                          </button>

                          {/* Tracking / History */}
                          <button
                            onClick={() => setHistoryInvoice(invoice)}
                            className="p-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-[10px] font-bold transition cursor-pointer"
                            title="Historique & Suivi horodaté"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>

                          {/* Export PDF */}
                          <button
                            type="button"
                            onClick={() => downloadInvoicePDF(invoice, settings, clients.find(c => c.id === invoice.clientId))}
                            className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center gap-1"
                            title="Télécharger en PDF"
                          >
                            <Download className="w-3 h-3" />
                            <span>PDF</span>
                          </button>

                          {/* Export Word DOCX */}
                          <button
                            type="button"
                            onClick={() => void downloadInvoiceDOCX(invoice, settings, clients.find(c => c.id === invoice.clientId))}
                            className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center gap-1"
                            title="Télécharger en Word (.docx)"
                          >
                            <FileSpreadsheet className="w-3 h-3" />
                            <span>DOCX</span>
                          </button>

                          {/* Print Preview */}
                          <button
                            type="button"
                            onClick={() => setActivePrintInvoice(invoice)}
                            className="p-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-[10px] font-bold transition cursor-pointer"
                            title="Visualiser et Imprimer A4"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {/* Settle Payment */}
                          {invoice.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => setSettlingInvoice(invoice)}
                              className="px-2 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer shadow-xs"
                            >
                              <DollarSign className="w-3 h-3" />
                              Encaisser
                            </button>
                          )}

                          {/* Cancel / Archive */}
                          {invoice.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => setCancelConfirmInvoice(invoice)}
                              className="p-1.5 text-rose-500 hover:text-rose-700 rounded-lg transition cursor-pointer"
                              title="Annuler la facture"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleToggleArchive(invoice)}
                            className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg transition cursor-pointer"
                            title={invoice.archived ? "Désarchiver" : "Archiver"}
                          >
                            {invoice.archived ? <ArchiveRestore className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL: ADAPTIVE WHATSAPP SHARING */}
      {whatsAppInvoice && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-left border border-stone-200">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-base font-black text-stone-900 flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-emerald-600" />
                  Transmission WhatsApp — {whatsAppInvoice.id}
                </h3>
                <p className="text-xs text-stone-500">Client : {whatsAppInvoice.clientName}</p>
              </div>
              <button
                type="button"
                onClick={() => setWhatsAppInvoice(null)}
                className="text-stone-400 hover:text-stone-700 text-xs font-bold cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Tabs */}
            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider">
                Format de message WhatsApp :
              </label>
              <div className="grid grid-cols-2 gap-1.5 bg-stone-100 p-1.5 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setWhatsAppMode('client_send')}
                  className={`py-1.5 px-2 rounded-lg text-[10px] transition cursor-pointer ${
                    whatsAppMode === 'client_send' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  Facture Client
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWhatsAppMode('admin_alert');
                    setRecipientPhone(settings.phone || '0335184875');
                  }}
                  className={`py-1.5 px-2 rounded-lg text-[10px] transition cursor-pointer ${
                    whatsAppMode === 'admin_alert' ? 'bg-stone-900 text-amber-400 shadow-xs' : 'text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  Alerte Direction (Admin)
                </button>
                <button
                  type="button"
                  onClick={() => setWhatsAppMode('payment_receipt')}
                  className={`py-1.5 px-2 rounded-lg text-[10px] transition cursor-pointer ${
                    whatsAppMode === 'payment_receipt' ? 'bg-emerald-700 text-white shadow-xs' : 'text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  Reçu de Paiement Certifié
                </button>
                <button
                  type="button"
                  onClick={() => setWhatsAppMode('reminder')}
                  className={`py-1.5 px-2 rounded-lg text-[10px] transition cursor-pointer ${
                    whatsAppMode === 'reminder' ? 'bg-amber-700 text-white shadow-xs' : 'text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  Rappel d'Échéance
                </button>
              </div>
            </div>

            {/* Recipient Selector */}
            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider">
                Destinataire WhatsApp :
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRecipientPhone(settings.phone || '0335184875')}
                  className="p-2 border border-stone-200 bg-stone-50 hover:bg-stone-100 rounded-lg text-left cursor-pointer"
                >
                  <span className="text-[9px] font-bold text-stone-500 uppercase block">Direction Markov</span>
                  <span className="text-xs font-mono font-bold text-stone-900">{settings.phone || '033 51 848 75'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRecipientPhone(settings.phoneSecondary || '0388543013')}
                  className="p-2 border border-stone-200 bg-stone-50 hover:bg-stone-100 rounded-lg text-left cursor-pointer"
                >
                  <span className="text-[9px] font-bold text-stone-500 uppercase block">Ligne Secondaire</span>
                  <span className="text-xs font-mono font-bold text-stone-900">{settings.phoneSecondary || '038 85 430 13'}</span>
                </button>
              </div>
              <input
                type="text"
                placeholder="Numéro WhatsApp du destinataire (Madagascar)"
                value={recipientPhone}
                onChange={e => setRecipientPhone(e.target.value)}
                className="w-full px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono font-semibold bg-white mt-1"
              />
            </div>

            {/* Message Preview */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-stone-600 uppercase tracking-wider block">
                Aperçu du message formaté :
              </span>
              <div className="bg-stone-900 text-stone-100 p-3.5 rounded-xl font-mono text-[11px] whitespace-pre-wrap leading-relaxed max-h-44 overflow-y-auto border border-stone-800">
                {generateInvoiceWhatsAppMessage(whatsAppInvoice, settings, whatsAppMode)}
              </div>
            </div>

            {/* Actions */}
            <div className="pt-3 border-t border-stone-200 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={copyWhatsApp}
                className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer"
              >
                {copiedSuccess ? <Check className="w-4 h-4 text-emerald-600" /> : <FileText className="w-4 h-4" />}
                <span>{copiedSuccess ? 'Copié !' : 'Copier le texte'}</span>
              </button>

              <a
                href={getWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-2 transition cursor-pointer shadow-md"
              >
                <Send className="w-4 h-4" />
                <span>Ouvrir WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: AUDIT & HISTORY TRACKING */}
      {historyInvoice && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-left border border-stone-200">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-base font-black text-stone-900 flex items-center gap-2">
                  <History className="w-5 h-5 text-[#541515]" />
                  Suivi Horodaté & Historique — {historyInvoice.id}
                </h3>
                <p className="text-xs text-stone-500">Client : {historyInvoice.clientName}</p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryInvoice(null)}
                className="text-stone-400 hover:text-stone-700 text-xs font-bold cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {(!historyInvoice.history || historyInvoice.history.length === 0) ? (
                <div className="p-6 text-center text-stone-400 text-xs">
                  Aucun événement historique enregistré pour cette facture.
                </div>
              ) : (
                historyInvoice.history.slice().reverse().map((ev, idx) => (
                  <div key={idx} className="p-3 bg-stone-50 border border-stone-200/80 rounded-xl space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-stone-900">{ev.action}</span>
                      <span className="font-mono text-[10px] text-stone-500">{ev.date} à {ev.time}</span>
                    </div>
                    <p className="text-[11px] text-stone-600">{ev.note}</p>
                    <div className="text-[10px] text-stone-400 pt-1 border-t border-stone-200/40">
                      Par : <strong>{ev.author}</strong>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t border-stone-200 flex justify-end">
              <button
                type="button"
                onClick={() => setHistoryInvoice(null)}
                className="px-4 py-2 bg-stone-900 text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ENCAISSEMENT PAIEMENT */}
      {settlingInvoice && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-left border border-stone-200">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-base font-black text-stone-900 flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-emerald-600" />
                  Encaisser le Règlement Facture
                </h3>
                <p className="text-xs text-stone-500 font-mono">{settlingInvoice.id} — {settlingInvoice.clientName}</p>
              </div>
              <button
                type="button"
                onClick={() => setSettlingInvoice(null)}
                className="text-stone-400 hover:text-stone-700 text-xs font-bold cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-stone-50 p-4 rounded-xl border border-stone-200 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-stone-500">Montant Net TTC :</span>
                <span className="font-mono font-black text-stone-950 text-sm">{formatAriary(settlingInvoice.totalTTC)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Date d'échéance :</span>
                <span className="font-mono text-stone-700">{settlingInvoice.dueDate}</span>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                Mode de Paiement Reçu :
              </label>
              <select
                value={paymentMethod}
                onChange={e => setPaymentMethod(e.target.value as any)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-bold bg-white cursor-pointer"
              >
                <option value="mvola">Mvola (033 51 848 75)</option>
                <option value="orange_money">Orange Money</option>
                <option value="airtel_money">Airtel Money</option>
                <option value="especes">Espèces Directes à l'Atelier</option>
                <option value="virement">Virement Bancaire (Relevé)</option>
              </select>
            </div>

            <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSettlingInvoice(null)}
                className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleConfirmPayment}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <Check className="w-4 h-4" />
                Valider l'Encaissement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CONFIRMATION ANNULATION FACTURE */}
      {cancelConfirmInvoice && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-left border border-stone-200">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-base font-black text-stone-900 flex items-center gap-2">
                  <Ban className="w-5 h-5 text-red-600" />
                  Confirmer l'Annulation
                </h3>
                <p className="text-xs text-stone-500 font-mono">
                  {cancelConfirmInvoice.id} - {cancelConfirmInvoice.clientName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCancelConfirmInvoice(null)}
                className="text-stone-400 hover:text-stone-700 text-xs font-bold cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-stone-700 leading-relaxed">
              Voulez-vous vraiment annuler cette facture d'un montant de{' '}
              <strong className="font-mono">{formatAriary(cancelConfirmInvoice.totalTTC)}</strong> ?
              Cette opération sera consignée dans l'historique comptable.
            </p>

            <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelConfirmInvoice(null)}
                className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-bold cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="button"
                onClick={() => handleCancelInvoice(cancelConfirmInvoice)}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <Ban className="w-4 h-4" />
                Confirmer l'Annulation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
