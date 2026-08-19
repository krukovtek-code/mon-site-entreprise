import React, { useState } from 'react';
import { CompanyNeed, UserAccount, CompanySettings } from '../types';
import { 
  ShoppingBag, 
  Plus, 
  Filter, 
  Search, 
  CheckCircle2, 
  Clock, 
  XCircle, 
  AlertTriangle, 
  Send, 
  MessageSquare, 
  DollarSign, 
  FileText, 
  Tag, 
  Building, 
  User, 
  Calendar, 
  Check, 
  Sparkles,
  ArrowUpRight,
  ShieldCheck
} from 'lucide-react';
import { formatAriary, formatWhatsAppPhone, generateNeedWhatsAppMessage, formatDateTimeFR } from '../utils';

interface CompanyNeedsProps {
  needs: CompanyNeed[];
  currentUser: UserAccount;
  settings: CompanySettings;
  onAddNeed: (need: CompanyNeed) => Promise<void>;
  onUpdateNeedStatus: (
    needId: string, 
    newStatus: CompanyNeed['status'], 
    extra?: { actualAmount?: number; paymentMethod?: CompanyNeed['paymentMethod']; adminNotes?: string }
  ) => Promise<void>;
}

export default function CompanyNeeds({
  needs,
  currentUser,
  settings,
  onAddNeed,
  onUpdateNeedStatus
}: CompanyNeedsProps) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  
  // WhatsApp Share State
  const [activeWhatsAppNeed, setActiveWhatsAppNeed] = useState<CompanyNeed | null>(null);
  const [customPhone, setCustomPhone] = useState<string>(settings.phone || '0335184875');
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  // Approval Modal State
  const [approvingNeed, setApprovingNeed] = useState<CompanyNeed | null>(null);
  const [approvalActualAmount, setApprovalActualAmount] = useState<number>(0);
  const [approvalPaymentMethod, setApprovalPaymentMethod] = useState<CompanyNeed['paymentMethod']>('caisse_atelier');
  const [approvalAdminNotes, setApprovalAdminNotes] = useState('');

  // Form State
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CompanyNeed['category']>('materiel_chantier');
  const [estimatedAmount, setEstimatedAmount] = useState<number>(10000);
  const [urgency, setUrgency] = useState<CompanyNeed['urgency']>('normale');
  const [siteOrProject, setSiteOrProject] = useState('');
  const [justification, setJustification] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isAdmin = currentUser.role === 'admin';

  const resetForm = () => {
    setTitle('');
    setCategory('materiel_chantier');
    setEstimatedAmount(10000);
    setUrgency('normale');
    setSiteOrProject('');
    setJustification('');
    setShowAddModal(false);
  };

  const handleCreateNeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || estimatedAmount <= 0) {
      alert('Veuillez spécifier l\'objet du besoin et un montant estimé valide.');
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date();
      const dateStr = now.toISOString().split('T')[0];
      const timeStr = now.toTimeString().split(' ')[0];
      const count = needs.length + 1;
      const needId = `BES-${now.getFullYear()}-${count.toString().padStart(3, '0')}`;

      const newNeed: CompanyNeed = {
        id: needId,
        title: title.trim(),
        category,
        estimatedAmount: Number(estimatedAmount),
        urgency,
        requestedBy: currentUser.name,
        requestedById: currentUser.id,
        requestedRole: currentUser.role,
        requestedDate: dateStr,
        requestedTime: timeStr,
        siteOrProject: siteOrProject.trim() || 'Atelier Central Antsirabe',
        justification: justification.trim() || 'Fourniture indispensable pour l\'exploitation et travaux de l\'entreprise.',
        status: 'en_attente'
      };

      await onAddNeed(newNeed);
      resetForm();

      // Propose direct WhatsApp alert to Direction
      setActiveWhatsAppNeed(newNeed);
    } catch (err) {
      console.error(err);
      alert('Erreur lors de l\'enregistrement du besoin.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmApproval = async (status: 'approuve' | 'achete_regle') => {
    if (!approvingNeed) return;
    try {
      await onUpdateNeedStatus(approvingNeed.id, status, {
        actualAmount: approvalActualAmount > 0 ? approvalActualAmount : approvingNeed.estimatedAmount,
        paymentMethod: approvalPaymentMethod,
        adminNotes: approvalAdminNotes
      });
      setApprovingNeed(null);
    } catch (err) {
      console.error(err);
      alert('Erreur lors de la validation du besoin.');
    }
  };

  // Quick WhatsApp Launcher
  const sendWhatsAppNotification = (need: CompanyNeed, targetPhone?: string) => {
    const phoneToUse = targetPhone || customPhone || settings.phone || '0335184875';
    const cleanPhone = formatWhatsAppPhone(phoneToUse);
    const msg = generateNeedWhatsAppMessage(need);
    const encoded = encodeURIComponent(msg);
    const url = `https://wa.me/${cleanPhone}?text=${encoded}`;
    window.open(url, '_blank');
  };

  const copyWhatsAppText = (need: CompanyNeed) => {
    const msg = generateNeedWhatsAppMessage(need);
    navigator.clipboard.writeText(msg);
    setCopiedSuccess(true);
    setTimeout(() => setCopiedSuccess(false), 2500);
  };

  // Categories helper
  const getCategoryLabel = (cat: CompanyNeed['category']) => {
    switch (cat) {
      case 'materiel_chantier': return 'Matériel & Câblage Chantier';
      case 'outillage': return 'Outillage & Équipement';
      case 'carburant_deplacement': return 'Carburant & Transport';
      case 'fournitures_bureau': return 'Fournitures Bureau / Facturation';
      case 'maintenance_reparation': return 'Entretien & Réparation';
      case 'consommable_atelier': return 'Consommables Atelier';
      default: return 'Autre besoin';
    }
  };

  // Filter list
  const filteredNeeds = needs.filter(n => {
    const matchesSearch = 
      n.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
      n.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      n.requestedBy.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (n.siteOrProject && n.siteOrProject.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesStatus = statusFilter === 'all' || n.status === statusFilter;
    const matchesCategory = categoryFilter === 'all' || n.category === categoryFilter;
    return matchesSearch && matchesStatus && matchesCategory;
  });

  // Calculate totals
  const totalPending = needs.filter(n => n.status === 'en_attente').reduce((sum, n) => sum + n.estimatedAmount, 0);
  const totalApproved = needs.filter(n => n.status === 'approuve' || n.status === 'achete_regle').reduce((sum, n) => sum + (n.actualAmount || n.estimatedAmount), 0);
  const countPending = needs.filter(n => n.status === 'en_attente').length;

  return (
    <div className="space-y-6 text-left" id="company-needs-page">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-stone-200/60 pb-5">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-stone-950 flex items-center gap-2.5">
            <ShoppingBag className="w-6 h-6 text-[#541515]" />
            Besoins d'Entreprise & Achats
          </h1>
          <p className="text-sm text-stone-500 mt-1 font-medium">
            Registre complet des demandes de matériels, outillages, fournitures atelier, carburant et petits achats quotidiens.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center justify-center gap-2 px-5 py-2.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-xl text-xs font-bold shadow-md transition shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Déclarer un Besoin / Achat
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white border border-stone-200/70 p-4 rounded-xl shadow-xs">
          <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block">Demandes en Attente</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-black text-amber-900">{countPending} demande(s)</span>
            <span className="text-xs font-mono font-bold text-amber-800">{formatAriary(totalPending)}</span>
          </div>
        </div>
        <div className="bg-white border border-stone-200/70 p-4 rounded-xl shadow-xs">
          <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">Engagé & Acheté</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-black text-emerald-950">{formatAriary(totalApproved)}</span>
            <span className="text-[10px] font-bold text-emerald-600 uppercase">Validé</span>
          </div>
        </div>
        <div className="bg-stone-900 text-white border border-stone-800 p-4 rounded-xl shadow-xs">
          <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block flex items-center gap-1">
            <MessageSquare className="w-3 h-3" />
            Alerte WhatsApp Direction
          </span>
          <p className="text-xs text-stone-300 mt-1">
            Chaque collaborateur peut alerter la Direction instantanément sur le <strong>033 51 848 75</strong> / <strong>038 85 430 13</strong>.
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-stone-200/60 rounded-xl p-4 flex flex-col md:flex-row gap-3 items-center justify-between shadow-xs">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Rechercher titre, demandeur, chantier..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-[#541515] bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Status Tabs */}
          <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-lg text-xs font-bold">
            {[
              { id: 'all', label: 'Tous' },
              { id: 'en_attente', label: 'En attente' },
              { id: 'approuve', label: 'Approuvés' },
              { id: 'achete_regle', label: 'Achetés' },
              { id: 'rejete', label: 'Rejetés' }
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

          {/* Category Dropdown */}
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium text-stone-700 focus:outline-none bg-white cursor-pointer"
          >
            <option value="all">Toutes Catégories</option>
            <option value="materiel_chantier">Matériel Chantier</option>
            <option value="outillage">Outillage</option>
            <option value="carburant_deplacement">Carburant / Transport</option>
            <option value="fournitures_bureau">Fournitures Bureau</option>
            <option value="maintenance_reparation">Maintenance</option>
            <option value="consommable_atelier">Consommables Atelier</option>
            <option value="autre">Autre</option>
          </select>
        </div>
      </div>

      {/* Needs List */}
      {filteredNeeds.length === 0 ? (
        <div className="bg-white border border-stone-200/60 rounded-2xl p-12 text-center text-stone-400 space-y-2">
          <ShoppingBag className="w-12 h-12 text-stone-200 mx-auto" />
          <p className="font-bold text-stone-900">Aucun besoin d'entreprise répertorié</p>
          <p className="text-xs text-stone-500">Déclarez le moindre achat nécessaire (matériels, fournitures, outillages ou carburant) pour le faire valider par la Direction.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredNeeds.map(need => {
            const isPending = need.status === 'en_attente';
            const isApproved = need.status === 'approuve';
            const isPurchased = need.status === 'achete_regle';
            const isRejected = need.status === 'rejete';

            return (
              <div 
                key={need.id}
                className={`bg-white border rounded-xl p-4 flex flex-col justify-between shadow-xs transition hover:shadow-md ${
                  isPending 
                    ? 'border-amber-200 bg-amber-50/10' 
                    : isPurchased 
                      ? 'border-emerald-200 bg-emerald-50/10' 
                      : isRejected
                        ? 'border-red-200 bg-red-50/10 opacity-70'
                        : 'border-blue-200'
                }`}
              >
                <div className="space-y-2.5">
                  {/* Top Bar with Badge & Urgency */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-xs text-[#541515] bg-[#541515]/5 px-2 py-0.5 rounded">
                      {need.id}
                    </span>
                    <div className="flex items-center gap-1">
                      {need.urgency === 'immediate' && (
                        <span className="px-2 py-0.5 bg-red-100 text-red-800 rounded-full text-[10px] font-black uppercase tracking-wider">
                          🔥 Immédiat
                        </span>
                      )}
                      {need.urgency === 'urgente' && (
                        <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full text-[10px] font-black uppercase tracking-wider">
                          ⚡ Urgent
                        </span>
                      )}
                      
                      {isPending && (
                        <span className="px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-full text-[10px] font-bold">
                          En attente
                        </span>
                      )}
                      {isApproved && (
                        <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-[10px] font-bold">
                          Approuvé
                        </span>
                      )}
                      {isPurchased && (
                        <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full text-[10px] font-bold">
                          Acheté & Réglé
                        </span>
                      )}
                      {isRejected && (
                        <span className="px-2 py-0.5 bg-red-50 text-red-800 border border-red-200 rounded-full text-[10px] font-bold">
                          Refusé
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Title & Category */}
                  <div>
                    <h3 className="text-sm font-black text-stone-950 leading-snug">{need.title}</h3>
                    <p className="text-[11px] font-semibold text-[#541515] mt-0.5 flex items-center gap-1">
                      <Tag className="w-3 h-3" />
                      {getCategoryLabel(need.category)}
                    </p>
                  </div>

                  {/* Justification & Site */}
                  <div className="bg-stone-50 border border-stone-200/60 rounded-lg p-2 text-xs text-stone-700 space-y-1">
                    <p className="text-[11px] text-stone-600 italic">"{need.justification}"</p>
                    <div className="flex items-center gap-1 text-[10px] font-bold text-stone-500 pt-0.5 border-t border-stone-200/40">
                      <Building className="w-3 h-3" />
                      <span>{need.siteOrProject || 'Atelier Principal'}</span>
                    </div>
                  </div>

                  {/* Demandeur & Date */}
                  <div className="flex items-center justify-between text-[11px] text-stone-500 font-medium">
                    <span className="flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-stone-400" />
                      <strong className="text-stone-800">{need.requestedBy}</strong>
                    </span>
                    <span className="flex items-center gap-1 text-stone-400 font-mono text-[10px]">
                      <Calendar className="w-3 h-3" />
                      {need.requestedDate} à {need.requestedTime.slice(0, 5)}
                    </span>
                  </div>

                  {/* Price info */}
                  <div className="border-t border-stone-100 pt-2 flex items-baseline justify-between">
                    <div>
                      <span className="text-[10px] text-stone-400 uppercase font-bold block">Montant Estimé</span>
                      <span className="font-mono font-black text-sm text-stone-900">
                        {formatAriary(need.estimatedAmount)}
                      </span>
                    </div>
                    {need.actualAmount && need.actualAmount > 0 && (
                      <div className="text-right">
                        <span className="text-[10px] text-emerald-600 uppercase font-bold block">Montant Réel Payé</span>
                        <span className="font-mono font-black text-sm text-emerald-700">
                          {formatAriary(need.actualAmount)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Actions */}
                <div className="pt-3 mt-3 border-t border-stone-100 flex items-center justify-between gap-1.5">
                  <button
                    onClick={() => setActiveWhatsAppNeed(need)}
                    className="p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer border border-emerald-200/60"
                    title="Alerter la Direction sur WhatsApp"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                    <span>WhatsApp</span>
                  </button>

                  {isAdmin && isPending && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setApprovingNeed(need);
                          setApprovalActualAmount(need.estimatedAmount);
                          setApprovalAdminNotes('');
                        }}
                        className="px-2.5 py-1.5 bg-stone-900 hover:bg-black text-white rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3 h-3 text-amber-400" />
                        <span>Valider</span>
                      </button>
                      <button
                        onClick={() => onUpdateNeedStatus(need.id, 'rejete')}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg text-[11px] font-bold transition cursor-pointer"
                        title="Rejeter la demande"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {isAdmin && isApproved && (
                    <button
                      onClick={() => {
                        setApprovingNeed(need);
                        setApprovalActualAmount(need.estimatedAmount);
                        setApprovalAdminNotes('Achat réalisé et justifié');
                      }}
                      className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
                    >
                      <DollarSign className="w-3 h-3" />
                      <span>Marquer Réglé</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: ADD NEW NEED FORM */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl animate-in fade-in duration-150 text-left max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-base font-black text-stone-900 flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-[#541515]" />
                  Déclarer un Besoin / Demande d'Achat
                </h3>
                <p className="text-xs text-stone-500">Pour tout matériel, fourniture atelier, outillage ou carburant chantier.</p>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNeed} className="space-y-3.5">
              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Intitulé du Besoin / Objet de la dépense *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex : Achat 50m Câble RJ45 Cat6 blindé, Carburant groupe électrogène..."
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-[#541515] bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Catégorie
                  </label>
                  <select
                    value={category}
                    onChange={e => setCategory(e.target.value as any)}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium bg-white cursor-pointer"
                  >
                    <option value="materiel_chantier">Matériel Chantier & Câblage</option>
                    <option value="outillage">Outillage & Équipement</option>
                    <option value="carburant_deplacement">Carburant & Transport</option>
                    <option value="fournitures_bureau">Fournitures Bureau / Papiers</option>
                    <option value="maintenance_reparation">Maintenance & Pièces</option>
                    <option value="consommable_atelier">Consommables Atelier (Étain, etc.)</option>
                    <option value="autre">Autre Besoin</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Montant Estimé (en Ariary) *
                  </label>
                  <input
                    type="number"
                    min="100"
                    step="500"
                    required
                    value={estimatedAmount}
                    onChange={e => setEstimatedAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono font-bold bg-white"
                  />
                  <span className="text-[10px] text-stone-400 font-mono mt-0.5 block">{formatAriary(estimatedAmount)}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Degré d'Urgence
                  </label>
                  <select
                    value={urgency}
                    onChange={e => setUrgency(e.target.value as any)}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium bg-white cursor-pointer"
                  >
                    <option value="normale">📌 Normale (Prochain réapprovisionnement)</option>
                    <option value="urgente">⚡ Urgente (Dans la journée)</option>
                    <option value="immediate">🔥 Immédiate (Chantier bloqué)</option>
                    <option value="faible">🌱 Faible (Planification future)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Chantier / Atelier Concerné
                  </label>
                  <input
                    type="text"
                    placeholder="Ex : Atelier Antsirabe, Site Solaire Betafo..."
                    value={siteOrProject}
                    onChange={e => setSiteOrProject(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Justification / Détails techniques
                </label>
                <textarea
                  rows={3}
                  placeholder="Expliquez pourquoi cet achat est nécessaire pour l'équipe ou le client..."
                  value={justification}
                  onChange={e => setJustification(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium bg-white"
                />
              </div>

              <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  {isSubmitting ? 'Enregistrement...' : 'Soumettre le Besoin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADMIN APPROVAL & PAYMENT SETTLEMENT */}
      {approvingNeed && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-left">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-base font-black text-stone-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  Validation & Règlement Dépense
                </h3>
                <p className="text-xs text-stone-500 font-mono">{approvingNeed.id} — {approvingNeed.title}</p>
              </div>
              <button
                onClick={() => setApprovingNeed(null)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="bg-stone-50 p-3 rounded-xl border border-stone-200 text-xs space-y-1">
                <p><strong>Demandeur :</strong> {approvingNeed.requestedBy}</p>
                <p><strong>Montant estimé initial :</strong> <span className="font-mono font-bold">{formatAriary(approvingNeed.estimatedAmount)}</span></p>
                <p><strong>Lieu :</strong> {approvingNeed.siteOrProject || 'Atelier'}</p>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Montant Réel Final Payé (Ariary)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={approvalActualAmount}
                  onChange={e => setApprovalActualAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-mono font-bold bg-white"
                />
                <span className="text-[10px] text-stone-400 font-mono block mt-0.5">{formatAriary(approvalActualAmount)}</span>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Source de Paiement / Caisse
                </label>
                <select
                  value={approvalPaymentMethod}
                  onChange={e => setApprovalPaymentMethod(e.target.value as any)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium bg-white cursor-pointer"
                >
                  <option value="caisse_atelier">Caisse Menue Dépense Atelier (Petty Cash)</option>
                  <option value="mvola">Mvola Entreprise (033 51 848 75)</option>
                  <option value="orange_money">Orange Money (032)</option>
                  <option value="airtel_money">Airtel Money (033)</option>
                  <option value="especes">Espèces Directes</option>
                  <option value="virement">Virement Bancaire</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Notes Administrateur / Réf. Facture / Reçu
                </label>
                <input
                  type="text"
                  placeholder="Ex : Reçu quincaillerie N°458, Ticket essence..."
                  value={approvalAdminNotes}
                  onChange={e => setApprovalAdminNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium bg-white"
                />
              </div>

              <div className="pt-3 border-t border-stone-200 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleConfirmApproval('approuve')}
                  className="px-3 py-2 bg-blue-50 text-blue-800 hover:bg-blue-100 rounded-lg text-xs font-bold cursor-pointer border border-blue-200"
                >
                  Approuver (En attente achat)
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmApproval('achete_regle')}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer shadow-xs"
                >
                  <Check className="w-4 h-4" />
                  Acheté & Décaissé
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: WHATSAPP ALERT & SEND */}
      {activeWhatsAppNeed && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-left">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-base font-black text-stone-900 flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-emerald-600" />
                  Notifier la Direction sur WhatsApp
                </h3>
                <p className="text-xs text-stone-500">Alerte instantanée transmise au Directeur Général ou Chef d'équipe.</p>
              </div>
              <button
                onClick={() => setActiveWhatsAppNeed(null)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Contact Selectors */}
            <div className="space-y-2">
              <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider">
                Destinataire WhatsApp :
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCustomPhone('0335184875')}
                  className={`p-2 rounded-lg border text-left cursor-pointer transition ${
                    customPhone.includes('335184875') 
                      ? 'border-[#541515] bg-[#541515]/5 font-bold text-[#541515]' 
                      : 'border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700'
                  }`}
                >
                  <span className="text-[10px] text-stone-500 block uppercase">Direction (Markov)</span>
                  <span className="text-xs font-mono font-bold">033 51 848 75</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCustomPhone('0388543013')}
                  className={`p-2 rounded-lg border text-left cursor-pointer transition ${
                    customPhone.includes('388543013') 
                      ? 'border-[#541515] bg-[#541515]/5 font-bold text-[#541515]' 
                      : 'border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700'
                  }`}
                >
                  <span className="text-[10px] text-stone-500 block uppercase">Ligne Secondaire</span>
                  <span className="text-xs font-mono font-bold">038 85 430 13</span>
                </button>
              </div>

              <div>
                <input
                  type="text"
                  placeholder="Ou entrez un autre numéro (ex: 034...)"
                  value={customPhone}
                  onChange={e => setCustomPhone(e.target.value)}
                  className="w-full px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono bg-white mt-1"
                />
              </div>
            </div>

            {/* Message Preview */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold text-stone-600 uppercase tracking-wider block">
                Aperçu du message formaté :
              </span>
              <div className="bg-stone-900 text-stone-100 p-3.5 rounded-xl font-mono text-[11px] whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto border border-stone-800">
                {generateNeedWhatsAppMessage(activeWhatsAppNeed)}
              </div>
            </div>

            {/* Actions */}
            <div className="pt-2 border-t border-stone-200 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => copyWhatsAppText(activeWhatsAppNeed)}
                className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                {copiedSuccess ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>Copié !</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" />
                    <span>Copier le texte</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => sendWhatsAppNotification(activeWhatsAppNeed, customPhone)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-2 transition cursor-pointer shadow-md"
              >
                <Send className="w-4 h-4" />
                <span>Ouvrir WhatsApp</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
