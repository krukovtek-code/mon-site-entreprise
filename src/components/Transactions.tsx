import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Transaction } from '../types';
import { formatAriary } from '../utils';

interface TransactionsProps {
  transactions: Transaction[];
  onAddTransaction: (transaction: Transaction) => Promise<void>;
  onDeleteTransaction: (id: string) => Promise<void>;
  capital: number;
  onSaveCapital: (val: number) => void;
}

export default function Transactions({ 
  transactions, 
  onAddTransaction, 
  onDeleteTransaction,
  capital,
  onSaveCapital
}: TransactionsProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'recette' | 'depense' | 'besoin'>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [methodFilter, setMethodFilter] = useState<string>('all');
  const [showCapitalEdit, setShowCapitalEdit] = useState(false);
  const [tempCapital, setTempCapital] = useState(capital.toString());

  // Form State
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [type, setType] = useState<'recette' | 'depense'>('recette');
  const [category, setCategory] = useState('service');
  const [description, setDescription] = useState('');
  const [receiptRef, setReceiptRef] = useState('');
  const [amountHT, setAmountHT] = useState<number | ''>('');
  const [paymentMethod, setPaymentMethod] = useState<'mvola' | 'orange_money' | 'airtel_money' | 'virement' | 'carte' | 'especes' | 'cheque' | 'autre'>('mvola');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const resetForm = () => {
    setDate(new Date().toISOString().split('T')[0]);
    setType('recette');
    setCategory('service');
    setDescription('');
    setReceiptRef('');
    setAmountHT('');
    setPaymentMethod('mvola');
    setErrorBanner('');
    setShowAddForm(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner('');
    const parsedAmount = typeof amountHT === 'number' ? amountHT : parseFloat(amountHT) || 0;
    if (parsedAmount <= 0) {
      setErrorBanner('Veuillez saisir un montant supérieur à 0.');
      return;
    }

    setIsSubmitting(true);
    try {
      const tx: Transaction = {
        id: `TX-${Date.now().toString().slice(-6)}`,
        date,
        type,
        category,
        description: description.trim(),
        amountHT: parsedAmount,
        amountTTC: parsedAmount,
        vatAmount: 0,
        paymentMethod,
        receiptRef: receiptRef.trim() || undefined
      };

      await onAddTransaction(tx);
      resetForm();
    } catch (err) {
      console.error(err);
      setErrorBanner("Erreur lors de l'enregistrement de l'écriture comptable.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setErrorBanner('');
    try {
      await onDeleteTransaction(id);
      setConfirmDeleteId(null);
    } catch (err) {
      console.error(err);
      setErrorBanner("Erreur lors de la suppression de l'opération.");
    }
  };

  const handleSaveCapitalClick = () => {
    const val = parseFloat(tempCapital) || 0;
    onSaveCapital(val);
    setShowCapitalEdit(false);
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['ID Ecriture', 'Date', 'Type', 'Categorie', 'Libelle', 'Piece/Ref', 'Mode Reglement', 'Montant Ar'];
    const rows = filteredTransactions.map(t => [
      t.id,
      t.date,
      t.type === 'recette' ? 'Recette (+)' : 'Depense (-)',
      `"${getCategoryLabel(t.category)}"`,
      `"${t.description.replace(/"/g, '""')}"`,
      `"${t.receiptRef || t.invoiceId || ''}"`,
      t.paymentMethod,
      t.type === 'recette' ? t.amountHT : -t.amountHT
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `krukov_grand_livre_comptable_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Categories labels
  const getCategoryLabel = (cat: string) => {
    switch (cat) {
      case 'service': return 'Prestations Réseaux & Ingénierie';
      case 'vente': return 'Vente Matériel & Composants';
      case 'besoin': return 'Investissement Outillage & Équipement';
      case 'achat_materiel': return 'Achats Consommables & Câbles';
      case 'frais_fonctionnement': return 'Frais d\'Atelier & Déplacements';
      case 'impot': return 'Impôts & Taxes Synthétiques';
      case 'salaire': return 'Rémunérations & Indemnités Techniciens';
      case 'autre': return 'Autre opération financière';
      default: return cat;
    }
  };

  const getMethodLabel = (method: string) => {
    switch (method) {
      case 'mvola': return 'Mvola';
      case 'orange_money': return 'Orange Money';
      case 'airtel_money': return 'Airtel Money';
      case 'virement': return 'Virement Bancaire';
      case 'especes': return 'Espèces / Caisse';
      case 'carte': return 'Carte Bancaire';
      case 'cheque': return 'Chèque';
      default: return method;
    }
  };

  // Filters logic
  const filteredTransactions = transactions.filter(tx => {
    const matchesSearch = tx.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          tx.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (tx.receiptRef && tx.receiptRef.toLowerCase().includes(searchTerm.toLowerCase())) ||
                          (tx.invoiceId && tx.invoiceId.toLowerCase().includes(searchTerm.toLowerCase()));
    
    let matchesType = true;
    if (typeFilter === 'recette') {
      matchesType = tx.type === 'recette';
    } else if (typeFilter === 'depense') {
      matchesType = tx.type === 'depense' && tx.category !== 'besoin' && tx.category !== 'achat_materiel';
    } else if (typeFilter === 'besoin') {
      matchesType = tx.type === 'depense' && (tx.category === 'besoin' || tx.category === 'achat_materiel');
    }

    let matchesMonth = true;
    if (monthFilter !== 'all') {
      matchesMonth = tx.date.substring(0, 7) === monthFilter;
    }

    let matchesMethod = true;
    if (methodFilter !== 'all') {
      matchesMethod = tx.paymentMethod === methodFilter;
    }

    return matchesSearch && matchesType && matchesMonth && matchesMethod;
  });

  // Financial Calculations
  const totalIncomes = transactions.filter(t => t.type === 'recette').reduce((acc, c) => acc + c.amountHT, 0);
  const totalOperatingExpenses = transactions.filter(t => t.type === 'depense' && t.category !== 'besoin' && t.category !== 'achat_materiel').reduce((acc, c) => acc + c.amountHT, 0);
  const totalEquipmentInvestments = transactions.filter(t => t.type === 'depense' && (t.category === 'besoin' || t.category === 'achat_materiel')).reduce((acc, c) => acc + c.amountHT, 0);
  const totalAllExpenses = totalOperatingExpenses + totalEquipmentInvestments;
  const netEarnings = totalIncomes - totalAllExpenses;
  const currentTotalCapital = capital + netEarnings;
  const marginPercent = totalIncomes > 0 ? Math.round((netEarnings / totalIncomes) * 100) : 0;

  // Breakdown by payment methods
  const methodsBreakdown: { [key: string]: number } = {
    mvola: 0,
    orange_money: 0,
    airtel_money: 0,
    especes: 0,
    virement: 0,
  };
  transactions.forEach(t => {
    const m = t.paymentMethod;
    if (methodsBreakdown[m] !== undefined) {
      methodsBreakdown[m] += (t.type === 'recette' ? t.amountHT : -t.amountHT);
    }
  });

  // Unique list of months
  const uniqueMonths = Array.from(new Set(transactions.map(t => t.date.substring(0, 7)))).sort().reverse();

  return (
    <div className="max-w-6xl mx-auto space-y-4 text-left font-sans text-stone-900" id="transactions-page">
      
      {/* Top Header */}
      <div className="bg-stone-900 text-stone-100 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-stone-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
              TRÉSORERIE & GRAND LIVRE COMPTABLE
            </span>
            <span className="text-[10px] text-stone-400 font-mono">• Comptabilité en Partie Double & Caisse</span>
          </div>
          
          <h1 className="text-lg font-bold tracking-tight text-white uppercase">
            Journal Financier & Flux de Caisse
          </h1>
          
          <p className="text-xs text-stone-300">
            Krukov Tek Antsirabe — Suivi certifié des encaissements, achats de composants, outillages et trésorerie disponible.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!showAddForm && (
            <button
              onClick={() => setShowAddForm(true)}
              className="px-3.5 py-2 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs"
            >
              + Saisir une Écriture
            </button>
          )}
          <button
            onClick={handleExportCSV}
            className="px-3 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg text-xs font-semibold transition cursor-pointer border border-stone-700"
          >
            Export Grand Livre
          </button>
        </div>
      </div>

      {errorBanner && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs font-semibold flex items-center justify-between">
          <span>{errorBanner}</span>
          <button type="button" onClick={() => setErrorBanner('')} className="p-1 text-rose-600 hover:text-rose-900 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main KPI Grid (4 Columns) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        
        {/* KPI 1: Solde Trésorerie Actuelle */}
        <div className="bg-white border border-stone-200 rounded-lg p-3.5 shadow-xs flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Trésorerie Globale</span>
            <span className="text-[10px] font-mono font-bold text-stone-400">Solde Réel</span>
          </div>
          <div>
            <p className="text-lg font-bold font-mono text-stone-950">
              {formatAriary(currentTotalCapital)}
            </p>
            <div className="flex items-center justify-between text-[10px] text-stone-500 mt-1">
              <span>Capital initial :</span>
              {showCapitalEdit ? (
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={tempCapital}
                    onChange={e => setTempCapital(e.target.value)}
                    className="w-20 px-1 py-0.5 border border-stone-300 rounded font-mono text-[10px]"
                  />
                  <button onClick={handleSaveCapitalClick} className="px-1.5 py-0.5 bg-[#541515] text-white text-[9px] font-bold rounded cursor-pointer">OK</button>
                  <button type="button" onClick={() => setShowCapitalEdit(false)} className="text-[9px] text-stone-500 hover:text-stone-800 cursor-pointer" aria-label="Annuler">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button onClick={() => setShowCapitalEdit(true)} className="font-mono font-semibold text-stone-800 hover:underline">
                  {formatAriary(capital)} (Modifier)
                </button>
              )}
            </div>
          </div>
          <div className="pt-1.5 border-t border-stone-100 flex items-center justify-between text-[10px]">
            <span className="text-stone-400">Résultat net cumulé</span>
            <span className={`font-mono font-bold ${netEarnings >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
              {netEarnings >= 0 ? '+' : ''}{formatAriary(netEarnings)}
            </span>
          </div>
        </div>

        {/* KPI 2: Recettes / Chiffre d'Affaires */}
        <div className="bg-white border border-stone-200 rounded-lg p-3.5 shadow-xs flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Recettes Réglées</span>
            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded uppercase">Entrées</span>
          </div>
          <div>
            <p className="text-lg font-bold font-mono text-emerald-800">
              +{formatAriary(totalIncomes)}
            </p>
            <p className="text-[10px] text-stone-500 mt-0.5">
              {transactions.filter(t => t.type === 'recette').length} encaissement(s) au grand livre
            </p>
          </div>
          <div className="pt-1.5 border-t border-stone-100 flex items-center justify-between text-[10px]">
            <span className="text-stone-400">Prestations & Ventes</span>
            <span className="font-mono font-bold text-emerald-700">100% encaissé</span>
          </div>
        </div>

        {/* KPI 3: Charges & Achats Matériel */}
        <div className="bg-white border border-stone-200 rounded-lg p-3.5 shadow-xs flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Charges & Matériel</span>
            <span className="text-[10px] font-bold text-rose-800 bg-rose-50 px-1.5 py-0.5 rounded uppercase">Sorties</span>
          </div>
          <div>
            <p className="text-lg font-bold font-mono text-rose-800">
              -{formatAriary(totalAllExpenses)}
            </p>
            <p className="text-[10px] text-stone-500 mt-0.5">
              Dont {formatAriary(totalEquipmentInvestments)} en outillages
            </p>
          </div>
          <div className="pt-1.5 border-t border-stone-100 flex items-center justify-between text-[10px]">
            <span className="text-stone-400">Ratio de charge</span>
            <span className="font-mono font-bold text-rose-700">
              {totalIncomes > 0 ? Math.round((totalAllExpenses / totalIncomes) * 100) : 0}% du CA
            </span>
          </div>
        </div>

        {/* KPI 4: Marge & Rentabilité */}
        <div className="bg-white border border-stone-200 rounded-lg p-3.5 shadow-xs flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Rentabilité Nette</span>
            <span className="text-[10px] font-mono font-bold text-stone-500">Taux : {marginPercent}%</span>
          </div>
          <div>
            <p className="text-lg font-bold font-mono text-stone-900">
              {formatAriary(netEarnings)}
            </p>
            <p className="text-[10px] text-stone-500 mt-0.5">
              Bénéfice net d'exploitation après charges
            </p>
          </div>
          <div className="pt-1.5 border-t border-stone-100 flex items-center justify-between text-[10px]">
            <span className="text-stone-400">Statut d'exploitation</span>
            <span className={`font-mono font-bold ${netEarnings >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
              {netEarnings >= 0 ? 'Excédentaire' : 'Déficitaire'}
            </span>
          </div>
        </div>

      </div>

      {/* Form: Nouvelle Écriture Comptable */}
      {showAddForm && (
        <div className="bg-white border border-stone-200 rounded-lg p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex justify-between items-center border-b border-stone-200 pb-3">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-stone-950">
                Saisie d'une Nouvelle Écriture de Caisse / Banque
              </h2>
              <p className="text-[10px] text-stone-500">
                Enregistrement au livre-journal de Krukov Tek Antsirabe.
              </p>
            </div>
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-stone-500 hover:text-stone-800 cursor-pointer flex items-center gap-1"
            >
              <span>Annuler</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Date de l'opération :
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs font-mono font-medium focus:outline-none focus:ring-1 focus:ring-[#541515]"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Sens du Flux :
                </label>
                <select
                  value={type}
                  onChange={e => {
                    const newType = e.target.value as 'recette' | 'depense';
                    setType(newType);
                    setCategory(newType === 'recette' ? 'service' : 'achat_materiel');
                  }}
                  className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[#541515] cursor-pointer"
                >
                  <option value="recette">RECETTE (+) Encaissement client / Vente</option>
                  <option value="depense">DÉPENSE (-) Achat matériel / Charge / Outillage</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Catégorie Comptable :
                </label>
                {type === 'recette' ? (
                  <select
                    value={category}
                    onChange={e => setCategory(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs font-medium focus:outline-none focus:ring-1 focus:ring-[#541515] cursor-pointer"
                  >
                    <option value="service">Prestations Réseaux & Ingénierie Électronique</option>
                    <option value="vente">Vente Matériel & Composants</option>
                    <option value="autre">Autre Recette Financière</option>
                  </select>
                ) : (
                  <select
                    value={category}
                    onChange={e => setCategory(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs font-medium focus:outline-none focus:ring-1 focus:ring-[#541515] cursor-pointer"
                  >
                    <option value="achat_materiel">Achats Câbles, Connectique & Composants</option>
                    <option value="besoin">Investissement Outillage & Appareillages de mesure</option>
                    <option value="frais_fonctionnement">Frais d'Atelier, Carburant & Déplacements</option>
                    <option value="salaire">Indemnités & Rémunérations Techniciens</option>
                    <option value="impot">Impôt Synthétique & Taxes professionnelles</option>
                    <option value="autre">Autre Dépense d'Exploitation</option>
                  </select>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Libellé / Désignation de l'écriture :
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Ex : Achat pince à sertir RJ45 + 100 connecteurs Cat6..."
                  className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-[#541515]"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  N° Pièce / Réf. Facture / Reçu :
                </label>
                <input
                  type="text"
                  value={receiptRef}
                  onChange={e => setReceiptRef(e.target.value)}
                  placeholder="Ex: RECU-8849 ou F2026-001"
                  className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#541515]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Montant Net (Ariary - Ar) :
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  value={amountHT}
                  onChange={e => setAmountHT(e.target.value === '' ? '' : parseFloat(e.target.value) || 0)}
                  placeholder="Ex : 150000"
                  className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-[#541515]"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Compte / Moyen de Règlement :
                </label>
                <select
                  value={paymentMethod}
                  onChange={e => setPaymentMethod(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[#541515] cursor-pointer"
                >
                  <option value="mvola">Mvola (Mobile Money)</option>
                  <option value="orange_money">Orange Money</option>
                  <option value="airtel_money">Airtel Money</option>
                  <option value="especes">Caisse Espèces (Cash)</option>
                  <option value="virement">Virement Bancaire (BMOI / BNI / BFV)</option>
                  <option value="carte">Carte Bancaire</option>
                  <option value="cheque">Chèque Bancaire</option>
                  <option value="autre">Autre mode de règlement</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-1.5 border border-stone-200 hover:bg-stone-50 text-stone-600 rounded text-xs font-bold transition cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded text-xs font-bold transition cursor-pointer shadow-xs disabled:opacity-50"
              >
                {isSubmitting ? 'Enregistrement...' : 'Enregistrer au Grand Livre'}
              </button>
            </div>

          </form>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-stone-200 rounded-lg p-3 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        
        {/* Search */}
        <div className="flex-1 max-w-sm">
          <input
            type="text"
            placeholder="Rechercher libellé, pièce, catégorie..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs focus:outline-none"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          
          {/* Type filter */}
          <div className="flex border border-stone-200 rounded overflow-hidden text-[10px] font-bold uppercase">
            <button
              onClick={() => setTypeFilter('all')}
              className={`px-2.5 py-1 transition cursor-pointer ${typeFilter === 'all' ? 'bg-stone-900 text-white' : 'bg-white text-stone-600 hover:bg-stone-50'}`}
            >
              Tous ({transactions.length})
            </button>
            <button
              onClick={() => setTypeFilter('recette')}
              className={`px-2.5 py-1 border-l border-r border-stone-200 transition cursor-pointer ${typeFilter === 'recette' ? 'bg-emerald-800 text-white' : 'bg-white text-stone-600 hover:bg-stone-50'}`}
            >
              Recettes
            </button>
            <button
              onClick={() => setTypeFilter('besoin')}
              className={`px-2.5 py-1 border-r border-stone-200 transition cursor-pointer ${typeFilter === 'besoin' ? 'bg-stone-800 text-white' : 'bg-white text-stone-600 hover:bg-stone-50'}`}
            >
              Outillage
            </button>
            <button
              onClick={() => setTypeFilter('depense')}
              className={`px-2.5 py-1 transition cursor-pointer ${typeFilter === 'depense' ? 'bg-rose-800 text-white' : 'bg-white text-stone-600 hover:bg-stone-50'}`}
            >
              Dépenses
            </button>
          </div>

          {/* Method Filter */}
          <select
            value={methodFilter}
            onChange={e => setMethodFilter(e.target.value)}
            className="px-2 py-1 bg-stone-50 border border-stone-200 rounded text-[11px] font-medium focus:outline-none cursor-pointer"
          >
            <option value="all">Tous les modes</option>
            <option value="mvola">Mvola</option>
            <option value="orange_money">Orange Money</option>
            <option value="airtel_money">Airtel Money</option>
            <option value="especes">Espèces / Caisse</option>
            <option value="virement">Virement Bancaire</option>
            <option value="carte">Carte</option>
            <option value="cheque">Chèque</option>
          </select>

          {/* Month Filter */}
          <select
            value={monthFilter}
            onChange={e => setMonthFilter(e.target.value)}
            className="px-2 py-1 bg-stone-50 border border-stone-200 rounded text-[11px] font-medium focus:outline-none cursor-pointer"
          >
            <option value="all">Tous les mois</option>
            {uniqueMonths.map(month => {
              const [y, m] = month.split('-');
              const dateObj = new Date(parseInt(y), parseInt(m) - 1, 1);
              const label = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(dateObj);
              return <option key={month} value={month}>{label}</option>;
            })}
          </select>

        </div>
      </div>

      {/* Main Ledger Table */}
      <div className="bg-white border border-stone-200 rounded-lg shadow-xs overflow-hidden">
        <div className="p-3 border-b border-stone-200 flex justify-between items-center bg-stone-50">
          <h3 className="font-bold text-stone-900 text-xs uppercase tracking-wider">
            Grand Livre des Écritures ({filteredTransactions.length})
          </h3>
          <span className="text-[10px] text-stone-500 font-mono">
            Devise : Ariary (Ar)
          </span>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="p-8 text-center text-stone-400 space-y-1">
            <p className="text-xs font-semibold">Aucune écriture comptable correspondant à vos critères.</p>
            <p className="text-[10px]">Cliquez sur "+ Saisir une Écriture" pour ajouter un mouvement financier.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stone-100 text-stone-700 text-[10px] uppercase font-bold border-b border-stone-200">
                  <th className="px-3 py-2 font-mono">Réf</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2 text-center">Type</th>
                  <th className="px-3 py-2">Libellé de l'Opération</th>
                  <th className="px-3 py-2">Catégorie</th>
                  <th className="px-3 py-2">Règlement</th>
                  <th className="px-3 py-2 text-right">Montant (Ar)</th>
                  <th className="px-3 py-2 text-right w-16">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 text-[11px]">
                {filteredTransactions.map(tx => {
                  const isRecette = tx.type === 'recette';
                  const isNeed = tx.type === 'depense' && (tx.category === 'besoin' || tx.category === 'achat_materiel');
                  
                  return (
                    <tr key={tx.id} className="hover:bg-stone-50/80 transition text-stone-900">
                      <td className="px-3 py-2.5 font-mono text-stone-500 text-[10px]">
                        {tx.id}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-stone-600">
                        {tx.date}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase inline-block ${
                          isRecette 
                            ? 'bg-emerald-100 text-emerald-900' 
                            : isNeed 
                            ? 'bg-stone-200 text-stone-900' 
                            : 'bg-rose-100 text-rose-900'
                        }`}>
                          {isRecette ? 'Recette' : isNeed ? 'Outillage' : 'Dépense'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-medium text-stone-900">
                        <div>
                          <span>{tx.description}</span>
                          {(tx.receiptRef || tx.invoiceId) && (
                            <span className="ml-2 inline-block text-[9px] font-mono font-semibold text-stone-500 bg-stone-100 px-1 py-0.2 rounded border border-stone-200/50">
                              Pièce : {tx.receiptRef || tx.invoiceId}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-stone-600">
                        {getCategoryLabel(tx.category)}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-stone-700 capitalize text-[10px]">
                        {getMethodLabel(tx.paymentMethod)}
                      </td>
                      <td className={`px-3 py-2.5 text-right font-mono font-bold text-xs ${
                        isRecette ? 'text-emerald-700' : 'text-rose-700'
                      }`}>
                        {isRecette ? '+' : '-'}{formatAriary(tx.amountHT)}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {confirmDeleteId === tx.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(tx.id)}
                              className="px-2 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1.5 py-0.5 bg-stone-100 text-stone-700 rounded text-[10px] font-semibold cursor-pointer"
                            >
                              Non
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(tx.id)}
                            className="px-2 py-1 text-stone-400 hover:text-rose-700 hover:bg-rose-50 rounded text-[10px] font-semibold transition cursor-pointer"
                            title="Supprimer cette ligne"
                          >
                            Suppr.
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
