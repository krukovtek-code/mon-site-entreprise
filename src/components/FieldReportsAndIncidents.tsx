import React, { useState, useEffect, useRef } from 'react';
import { DailyFieldReport, SiteIncidentReport, UserAccount, CompanySettings } from '../types';
import { captureDeviceGPS, GPSResult } from '../utils';
import { 
  buildIncidentAlertWhatsAppMessage, 
  buildWhatsAppLink 
} from '../services/whatsappService';
import { downloadFieldReportPDF, downloadFieldReportDOCX } from '../services/documentGenerator';
import { 
  Camera, 
  MapPin, 
  AlertTriangle, 
  FileText, 
  Plus, 
  CheckCircle2, 
  Image as ImageIcon, 
  Trash2, 
  Search, 
  Clock, 
  ExternalLink,
  ShieldAlert,
  Sliders,
  Send,
  Eye,
  MessageSquare,
  Download,
  FileSpreadsheet,
  X
} from 'lucide-react';

interface FieldReportsAndIncidentsProps {
  dailyReports: DailyFieldReport[];
  incidentReports: SiteIncidentReport[];
  userAccounts: UserAccount[];
  currentUser: UserAccount;
  settings: CompanySettings;
  onAddDailyReport: (report: DailyFieldReport) => Promise<void>;
  onAddIncidentReport: (incident: SiteIncidentReport) => Promise<void>;
  onUpdateIncidentStatus: (incidentId: string, status: 'en_cours' | 'resolu', resolutionNotes?: string) => Promise<void>;
}

export default function FieldReportsAndIncidents({
  dailyReports,
  incidentReports,
  userAccounts,
  currentUser,
  settings,
  onAddDailyReport,
  onAddIncidentReport,
  onUpdateIncidentStatus
}: FieldReportsAndIncidentsProps) {
  const isSupervisor = currentUser.role === 'admin' || currentUser.role === 'chef_equipe';
  const [activeTab, setActiveTab] = useState<'daily_reports' | 'incidents'>(
    incidentReports.some(i => i.status === 'signale') && isSupervisor ? 'incidents' : 'daily_reports'
  );

  // Form states: New Daily Report
  const [showNewReportModal, setShowNewReportModal] = useState(false);
  const [reportSiteName, setReportSiteName] = useState('');
  const [reportClientName, setReportClientName] = useState('');
  const [reportWorkDone, setReportWorkDone] = useState('');
  const [reportProgress, setReportProgress] = useState<number>(75);
  const [reportMaterials, setReportMaterials] = useState('');
  const [reportPhotos, setReportPhotos] = useState<string[]>([]);
  const [reportGPS, setReportGPS] = useState<GPSResult | null>(null);
  const [isCapturingGPS, setIsCapturingGPS] = useState(false);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  // Form states: New Incident Alert
  const [showNewIncidentModal, setShowNewIncidentModal] = useState(false);
  const [incidentTitle, setIncidentTitle] = useState('');
  const [incidentSite, setIncidentSite] = useState('');
  const [incidentSeverity, setIncidentSeverity] = useState<'critique' | 'urgent' | 'normal'>('urgent');
  const [incidentDesc, setIncidentDesc] = useState('');
  const [incidentPhoto, setIncidentPhoto] = useState<string>('');
  const [incidentGPS, setIncidentGPS] = useState<GPSResult | null>(null);
  const [isSubmittingIncident, setIsSubmittingIncident] = useState(false);

  // Resolution modal state
  const [resolvingIncident, setResolvingIncident] = useState<SiteIncidentReport | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');

  // Selected Photo Viewer Modal
  const [selectedPhotoPreview, setSelectedPhotoPreview] = useState<string | null>(null);

  // Filtering states
  const [searchFilter, setSearchFilter] = useState('');
  const [workerFilter, setWorkerFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');

  // Auto capture GPS on modal open
  useEffect(() => {
    if (showNewReportModal && !reportGPS) {
      setIsCapturingGPS(true);
      captureDeviceGPS().then(loc => {
        setReportGPS(loc);
        setIsCapturingGPS(false);
      });
    }
  }, [showNewReportModal]);

  useEffect(() => {
    if (showNewIncidentModal && !incidentGPS) {
      setIsCapturingGPS(true);
      captureDeviceGPS().then(loc => {
        setIncidentGPS(loc);
        setIsCapturingGPS(false);
      });
    }
  }, [showNewIncidentModal]);

  // Handle Photo File Upload
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'report' | 'incident') => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          if (target === 'report') {
            setReportPhotos(prev => [...prev, reader.result as string]);
          } else {
            setIncidentPhoto(reader.result as string);
          }
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const [statusNotice, setStatusNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');

  // Submit Daily Report
  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice('');
    if (!reportSiteName.trim() || !reportWorkDone.trim()) {
      setErrorNotice('Veuillez spécifier le chantier et détailler les travaux effectués.');
      return;
    }

    setIsSubmittingReport(true);
    try {
      const now = new Date();
      const newReport: DailyFieldReport = {
        id: `RPT-${Date.now().toString().slice(-6)}`,
        workerId: currentUser.id,
        workerName: currentUser.name,
        workerRole: currentUser.role,
        date: now.toISOString().split('T')[0],
        time: now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        siteName: reportSiteName.trim(),
        clientName: reportClientName.trim() || undefined,
        workDoneText: reportWorkDone.trim(),
        progressPercent: reportProgress,
        photos: reportPhotos,
        materialsUsed: reportMaterials.trim() || undefined,
        gpsCoordinates: reportGPS ? {
          latitude: reportGPS.latitude,
          longitude: reportGPS.longitude,
          accuracy: reportGPS.accuracy
        } : undefined,
        createdAt: now.toISOString()
      };

      await onAddDailyReport(newReport);
      setShowNewReportModal(false);
      
      setReportSiteName('');
      setReportClientName('');
      setReportWorkDone('');
      setReportMaterials('');
      setReportPhotos([]);
      setReportGPS(null);
      setStatusNotice('Rapport journalier de chantier envoyé et archivé avec succès.');
    } catch (err) {
      console.error(err);
      setErrorNotice("Erreur lors de l'envoi du rapport.");
    } finally {
      setIsSubmittingReport(false);
    }
  };

  // Submit Site Incident Alert
  const handleSubmitIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice('');
    if (!incidentTitle.trim() || !incidentSite.trim() || !incidentDesc.trim()) {
      setErrorNotice('Veuillez renseigner le titre du problème, le chantier et la description.');
      return;
    }

    setIsSubmittingIncident(true);
    try {
      const now = new Date();
      const newIncident: SiteIncidentReport = {
        id: `INC-${Date.now().toString().slice(-6)}`,
        workerId: currentUser.id,
        workerName: currentUser.name,
        workerRole: currentUser.role,
        date: now.toISOString().split('T')[0],
        time: now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        siteName: incidentSite.trim(),
        severity: incidentSeverity,
        title: incidentTitle.trim(),
        description: incidentDesc.trim(),
        photoUrl: incidentPhoto || undefined,
        gpsCoordinates: incidentGPS ? {
          latitude: incidentGPS.latitude,
          longitude: incidentGPS.longitude
        } : undefined,
        status: 'signale'
      };

      await onAddIncidentReport(newIncident);
      setShowNewIncidentModal(false);
      
      setIncidentTitle('');
      setIncidentSite('');
      setIncidentDesc('');
      setIncidentPhoto('');
      setIncidentGPS(null);
      setStatusNotice('Alerte de problème sur site transmise immédiatement à la Direction.');
    } catch (err) {
      console.error(err);
      setErrorNotice("Erreur lors de la transmission de l'incident.");
    } finally {
      setIsSubmittingIncident(false);
    }
  };

  // Handle Incident Resolution
  const handleResolveIncidentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvingIncident) return;

    try {
      await onUpdateIncidentStatus(resolvingIncident.id, 'resolu', resolutionNotes.trim());
      setResolvingIncident(null);
      setResolutionNotes('');
      setStatusNotice('Problème marqué comme résolu.');
    } catch (err) {
      console.error(err);
      setErrorNotice('Erreur lors de la clôture.');
    }
  };

  // Filtered Reports
  const filteredDailyReports = dailyReports.filter(r => {
    const matchesSearch = !searchFilter || 
      r.siteName.toLowerCase().includes(searchFilter.toLowerCase()) ||
      r.workDoneText.toLowerCase().includes(searchFilter.toLowerCase()) ||
      (r.clientName && r.clientName.toLowerCase().includes(searchFilter.toLowerCase()));
    const matchesWorker = workerFilter === 'all' || r.workerId === workerFilter;
    const matchesDate = !dateFilter || r.date === dateFilter;

    // Non-supervisors only see their own reports if restricted
    const isOwnerOrSupervisor = isSupervisor || r.workerId === currentUser.id;

    return matchesSearch && matchesWorker && matchesDate && isOwnerOrSupervisor;
  });

  // Filtered Incidents
  const filteredIncidents = incidentReports.filter(inc => {
    const isOwnerOrSupervisor = isSupervisor || inc.workerId === currentUser.id;
    return isOwnerOrSupervisor;
  });

  const activeCriticalIncidents = incidentReports.filter(i => i.status === 'signale' && (i.severity === 'critique' || i.severity === 'urgent'));

  return (
    <div className="max-w-6xl mx-auto space-y-4 text-left font-sans text-stone-900" id="field-reports-page">
      
      {/* Top Header */}
      <div className="bg-stone-900 text-stone-100 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-stone-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
              ACTIVITÉS CHANTIER & SIGNALEMENTS
            </span>
            <span className="text-[10px] text-stone-400 font-mono">• Géolocalisation GPS & Photos</span>
          </div>
          
          <h1 className="text-lg font-bold tracking-tight text-white uppercase">
            Rapports Journaliers & Alertes Terrain
          </h1>
          
          <p className="text-xs text-stone-300">
            {isSupervisor 
              ? "Supervision des comptes-rendus d'avancement, galeries photos chantiers et gestion des alertes d'intervention."
              : "Envoi quotidien de vos comptes-rendus de travaux avec photos justificatives, position GPS et signalement des problèmes."}
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowNewReportModal(true)}
            className="px-3 py-2 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Nouveau Rapport Chantier
          </button>

          <button
            onClick={() => setShowNewIncidentModal(true)}
            className="px-3 py-2 bg-rose-800 hover:bg-rose-900 text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs flex items-center gap-1.5"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />
            Signaler Problème / Incident
          </button>
        </div>
      </div>

      {/* Critical Incident Alert Banner if any pending */}
      {activeCriticalIncidents.length > 0 && isSupervisor && (
        <div className="bg-rose-50 border-2 border-rose-300 rounded-xl p-3.5 text-xs text-rose-950 flex items-start gap-3 shadow-xs">
          <ShieldAlert className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold uppercase tracking-wider text-[11px] text-rose-900">
                ALERTE CRITIQUE SUR SITE ({activeCriticalIncidents.length} signalement(s) en attente)
              </span>
              <button
                onClick={() => setActiveTab('incidents')}
                className="text-[10px] font-bold text-rose-900 underline cursor-pointer hover:text-rose-700"
              >
                Voir et Traiter les Incidents →
              </button>
            </div>
            <p className="text-[11px] text-rose-800">
              Dernier incident : <strong>{activeCriticalIncidents[0].title}</strong> sur le site <strong>{activeCriticalIncidents[0].siteName}</strong> par {activeCriticalIncidents[0].workerName}.
            </p>
          </div>
        </div>
      )}

      {/* Navigation Subtabs */}
      <div className="flex items-center justify-between border-b border-stone-200 pb-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('daily_reports')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'daily_reports'
                ? 'bg-[#541515] text-white shadow-xs'
                : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Rapports Journaliers ({filteredDailyReports.length})
          </button>

          <button
            onClick={() => setActiveTab('incidents')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'incidents'
                ? 'bg-rose-800 text-white shadow-xs'
                : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Alertes & Incidents ({filteredIncidents.length})
          </button>
        </div>

        {/* Supervision filter toolbar */}
        {activeTab === 'daily_reports' && isSupervisor && (
          <div className="hidden sm:flex items-center gap-2 text-xs">
            <div className="flex items-center gap-1 bg-white border border-stone-200 rounded-lg px-2 py-1">
              <Search className="w-3 h-3 text-stone-400" />
              <input
                type="text"
                placeholder="Rechercher chantier / tâche..."
                value={searchFilter}
                onChange={e => setSearchFilter(e.target.value)}
                className="text-xs bg-transparent focus:outline-none w-36"
              />
            </div>

            <select
              value={workerFilter}
              onChange={e => setWorkerFilter(e.target.value)}
              className="bg-white border border-stone-200 rounded-lg px-2 py-1 text-xs cursor-pointer font-medium"
            >
              <option value="all">Tout le personnel</option>
              {userAccounts.map(u => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* TAB 1: DAILY FIELD REPORTS GALLERY & LIST */}
      {activeTab === 'daily_reports' && (
        <div className="space-y-4">
          
          {filteredDailyReports.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-stone-400 space-y-2">
              <FileText className="w-8 h-8 mx-auto text-stone-300" />
              <p className="text-xs font-bold text-stone-600">Aucun rapport journalier pour le moment.</p>
              <p className="text-[10px] max-w-sm mx-auto">
                Les techniciens sur le terrain peuvent soumettre leur compte-rendu quotidien avec photos et coordonnées GPS en cliquant sur "Nouveau Rapport Chantier".
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredDailyReports.map(report => (
                <div key={report.id} className="bg-white border border-stone-200 rounded-xl p-4 shadow-xs space-y-3 flex flex-col justify-between hover:border-stone-400 transition">
                  
                  {/* Card Header */}
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2 border-b border-stone-100 pb-2">
                      <div>
                        <span className="text-[9px] font-bold uppercase tracking-wider text-stone-500 block font-mono">
                          {report.id} • {report.date} à {report.time}
                        </span>
                        <h3 className="font-bold text-stone-950 text-sm">{report.siteName}</h3>
                        {report.clientName && (
                          <p className="text-[10px] text-stone-500 font-medium">Client : {report.clientName}</p>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-[9px] font-bold uppercase block text-stone-500">Avancement</span>
                        <span className="text-xs font-mono font-bold px-2 py-0.5 bg-emerald-50 text-emerald-900 border border-emerald-200 rounded">
                          {report.progressPercent}%
                        </span>
                      </div>
                    </div>

                    {/* Worker badge */}
                    <div className="flex items-center gap-1.5 text-xs">
                      <div className="w-5 h-5 rounded-full bg-stone-900 text-white flex items-center justify-center font-bold text-[9px] font-mono">
                        {report.workerName.split(' ').map(n => n[0]).slice(0, 2).join('')}
                      </div>
                      <span className="font-bold text-stone-800 text-[11px]">{report.workerName}</span>
                      <span className="text-[9px] text-stone-400 font-mono">({report.workerRole})</span>
                    </div>

                    {/* Work Done text */}
                    <div className="bg-stone-50 border border-stone-200/70 rounded-lg p-2.5 text-xs text-stone-800 whitespace-pre-wrap leading-relaxed">
                      {report.workDoneText}
                    </div>

                    {/* Materials used if any */}
                    {report.materialsUsed && (
                      <p className="text-[10px] text-stone-600 italic">
                        <span className="font-semibold text-stone-800">Matériel utilisé :</span> {report.materialsUsed}
                      </p>
                    )}

                    {/* Photos Gallery */}
                    {report.photos && report.photos.length > 0 && (
                      <div className="space-y-1 pt-1">
                        <span className="text-[9px] font-bold uppercase text-stone-500 flex items-center gap-1">
                          <Camera className="w-3 h-3 text-stone-400" />
                          Photos prises sur site ({report.photos.length}) :
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {report.photos.map((imgUrl, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setSelectedPhotoPreview(imgUrl)}
                              className="w-16 h-16 rounded-lg overflow-hidden border border-stone-300 hover:opacity-80 transition cursor-pointer shrink-0 relative group"
                            >
                              <img src={imgUrl} alt={`Photo chantier ${idx + 1}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[9px] font-bold">
                                Agrandir
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* GPS & Export Footer */}
                  <div className="pt-2 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2 text-[10px] text-stone-500 font-mono">
                    {report.gpsCoordinates ? (
                      <a
                        href={`https://www.google.com/maps?q=${report.gpsCoordinates.latitude},${report.gpsCoordinates.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 text-emerald-800 hover:text-emerald-950 font-bold hover:underline"
                        title="Ouvrir dans Google Maps"
                      >
                        <MapPin className="w-3 h-3 text-emerald-700" />
                        <span>GPS : {report.gpsCoordinates.latitude.toFixed(4)}, {report.gpsCoordinates.longitude.toFixed(4)}</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ) : (
                      <span className="text-stone-400">Position GPS non capturée</span>
                    )}

                    <div className="flex items-center gap-1.5 font-sans">
                      <button
                        type="button"
                        onClick={() => downloadFieldReportPDF(report, settings)}
                        className="px-2 py-0.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void downloadFieldReportDOCX(report, settings)}
                        className="px-2 py-0.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <FileSpreadsheet className="w-3 h-3" />
                        <span>DOCX</span>
                      </button>
                    </div>
                  </div>

                </div>
              ))}
            </div>
          )}

        </div>
      )}

      {/* TAB 2: SITE INCIDENT ALERTS */}
      {activeTab === 'incidents' && (
        <div className="space-y-4">
          
          {filteredIncidents.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-stone-400 space-y-2">
              <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-600" />
              <p className="text-xs font-bold text-stone-800">Aucun problème ou incident signalé.</p>
              <p className="text-[10px] max-w-sm mx-auto">
                Tout fonctionne normalement sur l'ensemble des sites et chantiers.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredIncidents.map(inc => (
                <div 
                  key={inc.id} 
                  className={`bg-white border rounded-xl p-4 shadow-xs space-y-3 transition ${
                    inc.status === 'signale' ? 'border-rose-300 bg-rose-50/20' : 'border-stone-200'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b border-stone-100 pb-2.5">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase font-mono ${
                          inc.severity === 'critique' 
                            ? 'bg-rose-800 text-white' 
                            : inc.severity === 'urgent' 
                            ? 'bg-amber-600 text-white' 
                            : 'bg-stone-700 text-white'
                        }`}>
                          Gravité : {inc.severity}
                        </span>

                        <span className="text-[10px] font-mono text-stone-500 font-bold">
                          {inc.id} • {inc.date} à {inc.time}
                        </span>
                      </div>

                      <h3 className="font-bold text-stone-950 text-sm mt-1">{inc.title}</h3>
                      <p className="text-xs font-semibold text-[#541515]">Lieu : {inc.siteName}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-2.5 py-1 rounded text-xs font-bold uppercase ${
                        inc.status === 'signale'
                          ? 'bg-rose-100 text-rose-900 border border-rose-300'
                          : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                      }`}>
                        {inc.status === 'signale' ? 'En Attente / Non Résolu' : 'Résolu'}
                      </span>

                      {(() => {
                        const msg = buildIncidentAlertWhatsAppMessage(inc, settings.companyName);
                        const waHref = buildWhatsAppLink(settings.phone || '0335184875', msg);
                        return (
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold transition cursor-pointer flex items-center gap-1 shadow-xs"
                            title="Diffuser l'alerte d'incident sur WhatsApp"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>Alerter WhatsApp</span>
                          </a>
                        );
                      })()}

                      {isSupervisor && inc.status === 'signale' && (
                        <button
                          onClick={() => { setResolvingIncident(inc); setResolutionNotes(''); }}
                          className="px-3 py-1 bg-stone-900 hover:bg-black text-white rounded text-xs font-bold transition cursor-pointer"
                        >
                          Marquer Résolu
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Incident Description */}
                  <div className="text-xs text-stone-800 whitespace-pre-wrap bg-white p-3 rounded-lg border border-stone-200/70 leading-relaxed">
                    {inc.description}
                  </div>

                  {/* Incident Photo if present */}
                  {inc.photoUrl && (
                    <div className="space-y-1">
                      <span className="text-[9px] font-bold uppercase text-stone-500 block">Photo du problème :</span>
                      <button
                        type="button"
                        onClick={() => setSelectedPhotoPreview(inc.photoUrl || null)}
                        className="w-24 h-24 rounded-lg overflow-hidden border border-stone-300 hover:opacity-80 transition cursor-pointer"
                      >
                        <img src={inc.photoUrl} alt="Photo incident" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      </button>
                    </div>
                  )}

                  {/* Resolution info if resolved */}
                  {inc.status === 'resolu' && inc.resolutionNotes && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 text-xs text-emerald-950 space-y-0.5">
                      <span className="font-bold text-[10px] uppercase text-emerald-900 block">Rapport de Résolution :</span>
                      <p>{inc.resolutionNotes}</p>
                      {inc.resolvedBy && <p className="text-[9px] text-emerald-800 font-mono mt-1">Traité par : {inc.resolvedBy}</p>}
                    </div>
                  )}

                  {/* Signaled by & GPS */}
                  <div className="pt-2 border-t border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] text-stone-500 font-mono">
                    <span>Signalé par : <strong>{inc.workerName}</strong> ({inc.workerRole})</span>
                    
                    {inc.gpsCoordinates && (
                      <a
                        href={`https://www.google.com/maps?q=${inc.gpsCoordinates.latitude},${inc.gpsCoordinates.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 text-rose-800 hover:text-rose-950 font-bold hover:underline"
                      >
                        <MapPin className="w-3 h-3 text-rose-700" />
                        <span>GPS Incident : {inc.gpsCoordinates.latitude.toFixed(5)}, {inc.gpsCoordinates.longitude.toFixed(5)}</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>

                </div>
              ))}
            </div>
          )}

        </div>
      )}

      {/* MODAL 1: NEW DAILY FIELD REPORT */}
      {showNewReportModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl p-5 max-w-xl w-full space-y-4 shadow-2xl text-left border border-stone-200 my-8">
            
            <div className="flex justify-between items-center border-b border-stone-200 pb-2.5">
              <div>
                <h3 className="font-bold text-stone-950 text-xs uppercase tracking-wider">
                  Nouveau Rapport Journalier de Chantier
                </h3>
                <p className="text-[10px] text-stone-500">Transmis par : {currentUser.name} ({currentUser.role})</p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewReportModal(false)}
                className="text-stone-400 hover:text-stone-700 text-xs font-bold cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {statusNotice && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-xs text-emerald-800 font-semibold">
                {statusNotice}
              </div>
            )}
            {errorNotice && (
              <div className="bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 text-xs text-rose-800 font-semibold">
                {errorNotice}
              </div>
            )}

            <form onSubmit={handleSubmitReport} className="space-y-3 text-xs">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Nom du Chantier / Lieu d'intervention :
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Chantier Solaire Vatofotsy"
                    value={reportSiteName}
                    onChange={e => setReportSiteName(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Client (si applicable) :
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Société Madacom"
                    value={reportClientName}
                    onChange={e => setReportClientName(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Compte-rendu détaillé des travaux effectués aujourd'hui :
                </label>
                <textarea
                  rows={4}
                  placeholder="Ex: Pose et alignement des 12 panneaux solaires, câblage des coffrets de protection DC/AC, raccordement de la baie de brassage Cisco et tests de continuité des câbles..."
                  value={reportWorkDone}
                  onChange={e => setReportWorkDone(e.target.value)}
                  className="w-full px-2.5 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs leading-relaxed"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Taux d'avancement des travaux : {reportProgress}%
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={reportProgress}
                    onChange={e => setReportProgress(Number(e.target.value))}
                    className="w-full accent-[#541515] cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Matériel ou Consommables Utilisés :
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 50m câble 6mm2, 8 connecteurs MC4"
                    value={reportMaterials}
                    onChange={e => setReportMaterials(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              {/* Photos upload / capture */}
              <div className="space-y-2 pt-1 border-t border-stone-100">
                <div className="flex items-center justify-between">
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider">
                    Photos prises sur le chantier :
                  </label>
                  <label className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded border border-stone-200 text-[10px] font-bold cursor-pointer transition flex items-center gap-1">
                    <Camera className="w-3 h-3 text-[#541515]" />
                    Ajouter / Prendre Photo
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={e => handlePhotoUpload(e, 'report')}
                      className="hidden"
                    />
                  </label>
                </div>

                {reportPhotos.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {reportPhotos.map((photo, idx) => (
                      <div key={idx} className="relative w-16 h-16 rounded-lg overflow-hidden border border-stone-300">
                        <img src={photo} alt={`Upload ${idx}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        <button
                          type="button"
                          onClick={() => setReportPhotos(reportPhotos.filter((_, i) => i !== idx))}
                          className="absolute top-0.5 right-0.5 bg-rose-600 text-white rounded-full p-0.5 hover:bg-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[10px] text-stone-400 italic">Aucune photo jointe. Prenez une photo avec votre smartphone ou joignez un fichier.</p>
                )}
              </div>

              {/* GPS Information */}
              <div className="bg-stone-50 border border-stone-200 rounded-lg p-2.5 flex items-center justify-between text-[10px] font-mono">
                <div className="flex items-center gap-1.5 text-stone-700">
                  <MapPin className="w-3.5 h-3.5 text-[#541515]" />
                  {isCapturingGPS ? (
                    <span>Acquisition des coordonnées GPS...</span>
                  ) : reportGPS ? (
                    <span>{reportGPS.locationLabel}</span>
                  ) : (
                    <span>GPS non initialisé</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsCapturingGPS(true);
                    captureDeviceGPS().then(loc => {
                      setReportGPS(loc);
                      setIsCapturingGPS(false);
                    });
                  }}
                  className="text-[#541515] underline font-bold cursor-pointer hover:text-stone-900"
                >
                  Actualiser GPS
                </button>
              </div>

              {/* Submit buttons */}
              <div className="flex justify-end gap-2 pt-2 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setShowNewReportModal(false)}
                  className="px-3 py-1.5 border border-stone-200 rounded-lg text-xs text-stone-600 hover:bg-stone-50 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReport}
                  className="px-4 py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  {isSubmittingReport ? 'Envoi...' : 'Transmettre le Rapport'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* MODAL 2: NEW INCIDENT REPORT */}
      {showNewIncidentModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl p-5 max-w-xl w-full space-y-4 shadow-2xl text-left border border-stone-200 my-8">
            
            <div className="flex justify-between items-center border-b border-rose-200 pb-2.5">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-700" />
                <div>
                  <h3 className="font-bold text-rose-950 text-xs uppercase tracking-wider">
                    Signaler un Problème / Incident Urgent sur Site
                  </h3>
                  <p className="text-[10px] text-stone-500">Alerte directe Direction & Chef d'équipe</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNewIncidentModal(false)}
                className="text-stone-400 hover:text-stone-700 text-xs font-bold cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorNotice && (
              <div className="bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 text-xs text-rose-800 font-semibold">
                {errorNotice}
              </div>
            )}

            <form onSubmit={handleSubmitIncident} className="space-y-3 text-xs">
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Nature du Problème :
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Panne onduleur, accès refusé, câble sectionné"
                    value={incidentTitle}
                    onChange={e => setIncidentTitle(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-semibold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Niveau d'Urgence :
                  </label>
                  <select
                    value={incidentSeverity}
                    onChange={e => setIncidentSeverity(e.target.value as any)}
                    className="w-full px-2 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-bold cursor-pointer"
                  >
                    <option value="critique">CRITIQUE (Bloquant)</option>
                    <option value="urgent">URGENT</option>
                    <option value="normal">NORMAL</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Chantier / Lieu exact :
                </label>
                <input
                  type="text"
                  placeholder="Ex: Usine Madacom - Salle Serveurs"
                  value={incidentSite}
                  onChange={e => setIncidentSite(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Description détaillée de l'incident :
                </label>
                <textarea
                  rows={4}
                  placeholder="Détaillez le dysfonctionnement, le danger potentiel, les pièces manquantes ou l'assistance nécessaire..."
                  value={incidentDesc}
                  onChange={e => setIncidentDesc(e.target.value)}
                  className="w-full px-2.5 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs leading-relaxed"
                  required
                />
              </div>

              {/* Photo upload */}
              <div className="space-y-1.5 pt-1 border-t border-stone-100">
                <div className="flex items-center justify-between">
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider">
                    Photo justificative de l'incident :
                  </label>
                  <label className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-900 rounded border border-rose-200 text-[10px] font-bold cursor-pointer transition flex items-center gap-1">
                    <Camera className="w-3 h-3 text-rose-700" />
                    Prendre Photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={e => handlePhotoUpload(e, 'incident')}
                      className="hidden"
                    />
                  </label>
                </div>

                {incidentPhoto && (
                  <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-rose-300">
                    <img src={incidentPhoto} alt="Incident Upload" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    <button
                      type="button"
                      onClick={() => setIncidentPhoto('')}
                      className="absolute top-0.5 right-0.5 bg-rose-600 text-white rounded-full p-0.5 hover:bg-rose-700 cursor-pointer"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* GPS tag */}
              <div className="bg-rose-50 border border-rose-200 rounded-lg p-2 flex items-center justify-between text-[10px] font-mono text-rose-900">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-rose-700" />
                  <span>{incidentGPS ? incidentGPS.locationLabel : 'Acquisition GPS en cours...'}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setShowNewIncidentModal(false)}
                  className="px-3 py-1.5 border border-stone-200 rounded-lg text-xs text-stone-600 hover:bg-stone-50 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingIncident}
                  className="px-4 py-1.5 bg-rose-800 hover:bg-rose-900 text-white rounded-lg text-xs font-bold cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {isSubmittingIncident ? 'Signalement...' : 'Envoyer Alerte Immédiate'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* MODAL 3: RESOLUTION MODAL */}
      {resolvingIncident && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl p-5 max-w-lg w-full space-y-4 shadow-2xl text-left border border-stone-200 my-8">
            <div className="border-b border-stone-200 pb-2">
              <h3 className="font-bold text-stone-950 text-xs uppercase tracking-wider">
                Clôture & Résolution d'Incident
              </h3>
              <p className="text-[10px] text-stone-500">Incident : {resolvingIncident.title} ({resolvingIncident.siteName})</p>
            </div>

            <form onSubmit={handleResolveIncidentSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Mesures correctives apportées / Solution :
                </label>
                <textarea
                  rows={4}
                  placeholder="Ex: Remplacement du disjoncteur défectueux effectué, tests sous charge validés..."
                  value={resolutionNotes}
                  onChange={e => setResolutionNotes(e.target.value)}
                  className="w-full px-2.5 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setResolvingIncident(null)}
                  className="px-3 py-1.5 border border-stone-200 rounded-lg text-xs text-stone-600 hover:bg-stone-50 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold cursor-pointer shadow-xs"
                >
                  Confirmer la Résolution
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: FULL PHOTO PREVIEW MODAL */}
      {selectedPhotoPreview && (
        <div 
          className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-4 cursor-pointer"
          onClick={() => setSelectedPhotoPreview(null)}
        >
          <div className="max-w-3xl max-h-[85vh] bg-stone-900 p-2 rounded-xl border border-stone-700 relative" onClick={e => e.stopPropagation()}>
            <img 
              src={selectedPhotoPreview} 
              alt="Aperçu agrandi" 
              className="max-h-[75vh] w-auto mx-auto object-contain rounded-lg"
              referrerPolicy="no-referrer"
            />
            <div className="flex justify-between items-center pt-2 px-2 text-white text-xs font-bold">
              <span>Photo de terrain certifiée Krukov Tek</span>
              <button
                type="button"
                onClick={() => setSelectedPhotoPreview(null)}
                className="px-3 py-1 bg-stone-800 hover:bg-stone-700 rounded text-xs text-white"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
