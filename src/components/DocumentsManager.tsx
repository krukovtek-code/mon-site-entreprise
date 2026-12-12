import React, { useState } from 'react';
import {
  FileText,
  Upload,
  Download,
  Trash2,
  Search,
  Share2,
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  FileSpreadsheet,
} from 'lucide-react';
import type {
  Client,
  CompanySettings,
  DailyFieldReport,
  DocumentRecord,
  Invoice,
  MissionOrder,
  Quote,
  UserAccount,
} from '../types';
import { api } from '../services/api';
import {
  downloadFieldReportDOCX,
  downloadFieldReportPDF,
  downloadInvoiceDOCX,
  downloadInvoicePDF,
  downloadMissionDOCX,
  downloadMissionPDF,
  downloadQuoteDOCX,
  downloadQuotePDF,
} from '../services/documentGenerator';
import { buildWhatsAppLink } from '../services/whatsappService';

interface DocumentsManagerProps {
  documents: DocumentRecord[];
  currentUser: UserAccount;
  settings: CompanySettings;
  clients: Client[];
  invoices: Invoice[];
  quotes: Quote[];
  missionOrders: MissionOrder[];
  dailyReports: DailyFieldReport[];
  onDocumentUploaded: (doc: DocumentRecord) => void;
  onDocumentDeleted: (id: string) => void;
}

const CATEGORIES: { id: DocumentRecord['category']; label: string }[] = [
  { id: 'facture', label: 'Factures' },
  { id: 'devis', label: 'Devis' },
  { id: 'mission', label: 'Missions' },
  { id: 'rapport', label: 'Rapports' },
  { id: 'contrat', label: 'Contrats' },
  { id: 'technique', label: 'Technique' },
  { id: 'autre', label: 'Autre' },
];

export default function DocumentsManager({
  documents,
  currentUser,
  settings,
  clients,
  invoices,
  quotes,
  missionOrders,
  dailyReports,
  onDocumentUploaded,
  onDocumentDeleted,
}: DocumentsManagerProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | DocumentRecord['category']>('all');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState<DocumentRecord['category']>('autre');
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const isAdminOrSecretariat = currentUser.role === 'admin' || currentUser.role === 'secretariat';

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);

    if (file.size > 15 * 1024 * 1024) {
      setFeedback({ type: 'error', text: 'Taille maximale autorisée : 15 Mo par fichier.' });
      return;
    }

    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const result = reader.result as string;
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        const res = await api.uploadDocument({
          title: uploadTitle.trim() || file.name,
          category: uploadCategory,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          contentBase64: base64,
        });
        onDocumentUploaded(res.document);
        setUploadTitle('');
        setFeedback({ type: 'success', text: `Document "${res.document.title}" enregistré sur le serveur.` });
      } catch (err) {
        setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Erreur lors du téléversement.' });
      } finally {
        setUploading(false);
        e.target.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownload = async (doc: DocumentRecord) => {
    setFeedback(null);
    try {
      await api.downloadDocumentBlob(doc);
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Erreur de téléchargement.' });
    }
  };

  const handleDelete = async (id: string) => {
    setFeedback(null);
    try {
      await api.deleteDocument(id);
      onDocumentDeleted(id);
      setConfirmDeleteId(null);
      setFeedback({ type: 'success', text: 'Document supprimé.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Suppression impossible.' });
    }
  };

  const filteredDocs = documents.filter((d) => {
    const matchCategory = categoryFilter === 'all' || d.category === categoryFilter;
    const matchSearch =
      !search.trim() ||
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      d.fileName.toLowerCase().includes(search.toLowerCase()) ||
      d.uploadedBy.toLowerCase().includes(search.toLowerCase());
    return matchCategory && matchSearch;
  });

  const shareUrlForDoc = (doc: DocumentRecord) => {
    const directUrl = `${window.location.origin}/api/documents/${encodeURIComponent(doc.id)}/download`;
    return buildWhatsAppLink(
      '',
      `Document ${settings.companyName} : ${doc.title} (${doc.fileName}) - ${directUrl}`
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 text-left font-sans text-stone-900">
      <div className="bg-stone-900 text-white rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-stone-800">
        <div className="space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
            GESTION DOCUMENTAIRE & EXPORTS OFFICE
          </span>
          <h1 className="text-lg font-bold tracking-tight text-white uppercase">
            Centre de Documents, PDF & Word (.docx)
          </h1>
          <p className="text-xs text-stone-300">
            Stockage centralisé des fichiers, partage WhatsApp et génération directe de documents PDF et Microsoft Word.
          </p>
        </div>
        <div className="text-xs font-mono text-stone-300 bg-stone-800 px-3 py-2 rounded-lg">
          {documents.length} fichier(s) archivés
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          {feedback.type === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Upload Box */}
      <div className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-stone-800 flex items-center gap-2">
          <Upload className="w-4 h-4 text-[#541515]" />
          Importer un document (PDF, Word, Excel, Image, Archive - max 15 Mo)
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-[10px] font-bold text-stone-600 uppercase mb-1">Titre du document</label>
            <input
              type="text"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="Ex: Contrat installation solaire Antsirabe"
              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-stone-600 uppercase mb-1">Catégorie</label>
            <select
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value as DocumentRecord['category'])}
              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs cursor-pointer"
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="w-full px-4 py-2 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2">
              <Upload className="w-4 h-4" />
              <span>{uploading ? 'Envoi en cours...' : 'Sélectionner et Téléverser'}</span>
              <input
                type="file"
                disabled={uploading}
                onChange={handleFileUpload}
                accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg,.zip"
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Stored Files Repository */}
      <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
        <div className="p-3.5 border-b border-stone-200 bg-stone-50 flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-[#541515]" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-900">
              Fichiers Stockés ({filteredDocs.length})
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-stone-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un fichier..."
                className="pl-8 pr-3 py-1 bg-white border border-stone-200 rounded-lg text-xs"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | DocumentRecord['category'])}
              className="px-2.5 py-1 bg-white border border-stone-200 rounded-lg text-xs cursor-pointer"
            >
              <option value="all">Toutes catégories</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredDocs.length === 0 ? (
          <div className="p-8 text-center text-xs text-stone-400">
            Aucun document stocké ne correspond à votre recherche.
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {filteredDocs.map((doc) => {
              const canDelete = isAdminOrSecretariat || doc.uploadedById === currentUser.id;
              return (
                <div
                  key={doc.id}
                  className="p-3.5 hover:bg-stone-50 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-stone-100 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4 text-[#541515]" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-stone-900 truncate">{doc.title}</span>
                        <span className="px-1.5 py-0.5 bg-stone-100 text-stone-600 rounded text-[10px] font-mono uppercase">
                          {doc.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-500 font-mono truncate">
                        {doc.fileName} - {formatSize(doc.fileSize)} - Par {doc.uploadedBy} ({doc.createdAt.slice(0, 10)})
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDownload(doc)}
                      className="px-2.5 py-1.5 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Télécharger</span>
                    </button>

                    <a
                      href={shareUrlForDoc(doc)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold flex items-center gap-1"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>

                    {canDelete && (
                      confirmDeleteId === doc.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(doc.id)}
                            className="px-2 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold cursor-pointer"
                          >
                            Confirmer
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 bg-stone-200 text-stone-700 rounded-lg text-xs font-bold cursor-pointer"
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(doc.id)}
                          className="p-1.5 text-stone-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Direct PDF & DOCX Generation Hub */}
      <div className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-stone-100 pb-2">
          <FileSpreadsheet className="w-4 h-4 text-[#541515]" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-stone-900">
            Exportation Directe PDF & Microsoft Word (.docx) des Documents Métier
          </h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          {/* Invoices */}
          <div className="border border-stone-200 rounded-xl p-3 space-y-2">
            <h4 className="font-bold text-stone-800 uppercase text-[11px]">Factures Récentes ({invoices.length})</h4>
            {invoices.slice(0, 5).map((inv) => {
              const client = clients.find((c) => c.id === inv.clientId);
              return (
                <div key={inv.id} className="flex items-center justify-between gap-2 py-1 border-b border-stone-100 last:border-0">
                  <span className="truncate font-mono">
                    {inv.id} - {inv.clientName}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadInvoicePDF(inv, settings, client)}
                      className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-900 rounded font-bold cursor-pointer"
                    >
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadInvoiceDOCX(inv, settings, client)}
                      className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-900 rounded font-bold cursor-pointer"
                    >
                      Word
                    </button>
                  </div>
                </div>
              );
            })}
            {invoices.length === 0 && <p className="text-stone-400">Aucune facture disponible.</p>}
          </div>

          {/* Quotes */}
          <div className="border border-stone-200 rounded-xl p-3 space-y-2">
            <h4 className="font-bold text-stone-800 uppercase text-[11px]">Devis Récents ({quotes.length})</h4>
            {quotes.slice(0, 5).map((q) => {
              const client = clients.find((c) => c.id === q.clientId);
              return (
                <div key={q.id} className="flex items-center justify-between gap-2 py-1 border-b border-stone-100 last:border-0">
                  <span className="truncate font-mono">
                    {q.id} - {q.clientName}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadQuotePDF(q, settings, client)}
                      className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-900 rounded font-bold cursor-pointer"
                    >
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadQuoteDOCX(q, settings, client)}
                      className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-900 rounded font-bold cursor-pointer"
                    >
                      Word
                    </button>
                  </div>
                </div>
              );
            })}
            {quotes.length === 0 && <p className="text-stone-400">Aucun devis disponible.</p>}
          </div>

          {/* Missions */}
          <div className="border border-stone-200 rounded-xl p-3 space-y-2">
            <h4 className="font-bold text-stone-800 uppercase text-[11px]">Ordres de Mission ({missionOrders.length})</h4>
            {missionOrders.slice(0, 5).map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2 py-1 border-b border-stone-100 last:border-0">
                <span className="truncate font-mono">
                  {m.reference} - {m.clientName}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => downloadMissionPDF(m, settings)}
                    className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-900 rounded font-bold cursor-pointer"
                  >
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadMissionDOCX(m, settings)}
                    className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-900 rounded font-bold cursor-pointer"
                  >
                    Word
                  </button>
                </div>
              </div>
            ))}
            {missionOrders.length === 0 && <p className="text-stone-400">Aucun ordre de mission.</p>}
          </div>

          {/* Field Reports */}
          <div className="border border-stone-200 rounded-xl p-3 space-y-2">
            <h4 className="font-bold text-stone-800 uppercase text-[11px]">Rapports de Chantier ({dailyReports.length})</h4>
            {dailyReports.slice(0, 5).map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-2 py-1 border-b border-stone-100 last:border-0">
                <span className="truncate font-mono">
                  {r.date} - {r.siteName}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => downloadFieldReportPDF(r, settings)}
                    className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-900 rounded font-bold cursor-pointer"
                  >
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadFieldReportDOCX(r, settings)}
                    className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-900 rounded font-bold cursor-pointer"
                  >
                    Word
                  </button>
                </div>
              </div>
            ))}
            {dailyReports.length === 0 && <p className="text-stone-400">Aucun rapport chantier.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
