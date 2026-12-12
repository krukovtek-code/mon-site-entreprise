import React, { useState, useEffect } from 'react';
import { Worker, TimePunch, CompanySettings, UserAccount } from '../types';
import { generatePunchHash, captureDeviceGPS, GPSResult } from '../utils';
import { api } from '../services/api';
import CameraQRScannerModal from './CameraQRScannerModal';
import { 
  QrCode, 
  MapPin, 
  Clock, 
  CheckCircle2, 
  ShieldCheck, 
  ExternalLink, 
  Search, 
  Camera, 
  Compass, 
  RefreshCw,
  FileSpreadsheet
} from 'lucide-react';

interface WorkersTimeTrackingProps {
  workers: Worker[];
  timePunches: TimePunch[];
  onAddPunch: (punch: TimePunch) => Promise<void>;
  onAddWorker?: (worker: Worker) => Promise<void>;
  onToggleWorkerActive?: (workerId: string) => Promise<void>;
  settings: CompanySettings;
  currentUser?: UserAccount;
  userAccounts?: UserAccount[];
  isTerminalMode?: boolean;
  onTerminalPunchSuccess?: (punch: TimePunch) => void;
}

export default function WorkersTimeTracking({
  workers,
  timePunches,
  onAddPunch,
  settings,
  currentUser,
  userAccounts = [],
  isTerminalMode = false,
  onTerminalPunchSuccess
}: WorkersTimeTrackingProps) {
  // Access control - ONLY admin can supervise other people's pointages
  const isAdmin = currentUser?.role === 'admin' && !isTerminalMode;
  const [activeView, setActiveView] = useState<'pointage' | 'supervision'>('pointage');

  // Real-time clock
  const [currentTime, setCurrentTime] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // GPS State
  const [currentGPS, setCurrentGPS] = useState<GPSResult | null>(null);
  const [isCapturingGPS, setIsCapturingGPS] = useState(false);

  // Fetch GPS on mount and allow manual refresh
  const refreshGPS = async () => {
    setIsCapturingGPS(true);
    try {
      const loc = await captureDeviceGPS();
      setCurrentGPS(loc);
    } catch (err) {
      console.error(err);
    } finally {
      setIsCapturingGPS(false);
    }
  };

  useEffect(() => {
    refreshGPS();
  }, []);

  // Worker Login / Punch state
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>(() => {
    if (currentUser) {
      const matchingWorker = workers.find(w => w.name.toLowerCase() === currentUser.name.toLowerCase() || w.id === currentUser.id);
      return matchingWorker ? matchingWorker.id : currentUser.id;
    }
    return '';
  });

  const [pinCode, setPinCode] = useState<string>('');
  const [punchType, setPunchType] = useState<'arrivee' | 'depart' | 'chantier'>('arrivee');
  const [siteLocation, setSiteLocation] = useState<string>('Atelier Principal Antsirabe');
  const [customSite, setCustomSite] = useState<string>('');
  const [taskNote, setTaskNote] = useState<string>('');
  const [punchFeedback, setPunchFeedback] = useState<{ success: boolean; message: string; punch?: TimePunch } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // QR Code Scanner Modal / Simulation
  const [showQRScannerModal, setShowQRScannerModal] = useState(false);
  const [scannedQRText, setScannedQRText] = useState('');

  // Filters for supervision view
  const [filterWorker, setFilterWorker] = useState<string>('all');
  const [filterDate, setFilterDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [searchTerm, setSearchTerm] = useState('');

  // Combine workers and userAccounts
  const allPunchableStaff = React.useMemo(() => {
    const staffList: { id: string; name: string; role: string; pinCode?: string; active: boolean; matricule?: string; photoUrl?: string }[] = [];
    
    userAccounts.forEach(u => {
      staffList.push({
        id: u.id,
        name: u.name,
        role: getRoleLabel(u.role),
        pinCode: u.password,
        active: u.active,
        matricule: u.matricule,
        photoUrl: u.photoUrl
      });
    });

    workers.forEach(w => {
      if (!staffList.some(s => s.name.toLowerCase() === w.name.toLowerCase() || s.id === w.id)) {
        staffList.push({
          id: w.id,
          name: w.name,
          role: w.role,
          pinCode: w.pinCode,
          active: w.active,
          matricule: `KT-${w.id.slice(-4)}`
        });
      }
    });

    return staffList;
  }, [userAccounts, workers]);

  function getRoleLabel(role: string): string {
    switch (role) {
      case 'admin': return 'Directeur / Admin';
      case 'secretariat': return 'Secrétariat';
      case 'chef_equipe': return 'Chef d\'Équipe';
      case 'equipe_terrain': return 'Équipe Terrain';
      case 'employe': return 'Employé Atelier';
      case 'stagiaire': return 'Stagiaire';
      default: return role;
    }
  }

  // Execute Punch Logic
  const executePunch = async (staffId: string, method: 'pin_manuel' | 'qr_badge' = 'pin_manuel', forcedPunchType?: 'arrivee' | 'depart' | 'chantier') => {
    setPunchFeedback(null);
    const staff = allPunchableStaff.find(s => s.id === staffId);
    if (!staff) {
      setPunchFeedback({ success: false, message: 'Collaborateur non trouvé dans le registre.' });
      return;
    }

    if (!staff.active) {
      setPunchFeedback({ success: false, message: 'Ce compte utilisateur est actuellement inactif.' });
      return;
    }

    if ((isTerminalMode || !currentUser) && method === 'pin_manuel' && !pinCode.trim()) {
      setPunchFeedback({ success: false, message: 'Veuillez saisir votre mot de passe ou code PIN pour valider le pointage sur la borne.' });
      return;
    }

    setIsSubmitting(true);
    try {
      let gpsLoc = currentGPS;
      if (!gpsLoc) {
        gpsLoc = await captureDeviceGPS();
        setCurrentGPS(gpsLoc);
      }

      const finalSite = siteLocation === 'autre' ? (customSite.trim() || 'Chantier Extérieur') : siteLocation;
      const effectiveType = forcedPunchType || punchType;

      if (isTerminalMode || !currentUser) {
        const res = await api.submitTerminalPunch({
          workerId: staff.id,
          pin: method === 'pin_manuel' ? pinCode.trim() : undefined,
          type: effectiveType,
          siteLocation: finalSite,
          taskNote: taskNote.trim() || undefined,
          gpsLatitude: gpsLoc.latitude,
          gpsLongitude: gpsLoc.longitude,
          gpsAccuracy: gpsLoc.accuracy,
          gpsAddress: gpsLoc.locationLabel,
          scanMethod: method
        });
        onTerminalPunchSuccess?.(res.punch);
        setPunchFeedback({
          success: true,
          message: `Pointage ${effectiveType === 'arrivee' ? "d'Arrivée" : effectiveType === 'depart' ? 'de Départ' : 'de Chantier'} validé sur la borne (${method === 'qr_badge' ? 'Scan QR Badge' : 'Code PIN'}) !`,
          punch: res.punch
        });
      } else {
        const now = new Date();
        const dateStr = now.toISOString().split('T')[0];
        const timeStr = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const isoTimestamp = now.toISOString();
        const immutableHash = generatePunchHash(staff.id, isoTimestamp, finalSite, effectiveType);

        const punch: TimePunch = {
          id: `PCH-${Date.now().toString().slice(-8)}`,
          workerId: staff.id,
          workerName: staff.name,
          type: effectiveType,
          date: dateStr,
          time: timeStr,
          isoTimestamp,
          siteLocation: finalSite,
          taskNote: taskNote.trim() || undefined,
          immutableHash,
          scanMethod: method,
          gpsLatitude: gpsLoc.latitude,
          gpsLongitude: gpsLoc.longitude,
          gpsAccuracy: gpsLoc.accuracy,
          gpsAddress: gpsLoc.locationLabel
        };

        await onAddPunch(punch);

        setPunchFeedback({
          success: true,
          message: `Pointage ${effectiveType === 'arrivee' ? "d'Arrivée" : effectiveType === 'depart' ? 'de Départ' : 'de Chantier'} validé avec succès (${method === 'qr_badge' ? 'Scan QR Badge' : 'Code PIN'}) !`,
          punch
        });
      }

      setPinCode('');
      setTaskNote('');
      setCustomSite('');
    } catch (err) {
      console.error(err);
      setPunchFeedback({
        success: false,
        message: err instanceof Error ? err.message : "Erreur technique lors de l'enregistrement du pointage."
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePunchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executePunch(selectedWorkerId, 'pin_manuel');
  };

  // QR Badge Quick Scan / Selection Handler
  const handleQRBadgeScanned = (staff: typeof allPunchableStaff[0], chosenType: 'arrivee' | 'depart' | 'chantier') => {
    setSelectedWorkerId(staff.id);
    setShowQRScannerModal(false);
    executePunch(staff.id, 'qr_badge', chosenType);
  };

  // Export CSV with GPS
  const handleExportCSV = () => {
    const headers = ['ID Pointage', 'Date', 'Heure', 'Collaborateur', 'Type', 'Lieu/Chantier', 'Méthode', 'Latitude', 'Longitude', 'Observation', 'Sceau Immuable'];
    const rows = timePunches.map(p => [
      p.id,
      p.date,
      p.time,
      `"${p.workerName}"`,
      p.type === 'arrivee' ? 'Arrivée' : p.type === 'depart' ? 'Départ' : 'Chantier',
      `"${p.siteLocation}"`,
      p.scanMethod || 'manual_pin',
      p.gpsLatitude || '',
      p.gpsLongitude || '',
      `"${p.taskNote || ''}"`,
      p.immutableHash
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `krukov_pointages_gps_certifies_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filtered Punches for Supervision View
  const filteredPunches = timePunches.filter(p => {
    const matchesWorker = filterWorker === 'all' || p.workerId === filterWorker || p.workerName.toLowerCase() === filterWorker.toLowerCase();
    const matchesDate = !filterDate || p.date === filterDate;
    const matchesSearch = !searchTerm || 
      p.workerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.siteLocation.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.taskNote && p.taskNote.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesWorker && matchesDate && matchesSearch;
  });

  const selectedWorkerPunches = selectedWorkerId 
    ? timePunches.filter(p => p.workerId === selectedWorkerId || p.workerName === allPunchableStaff.find(s => s.id === selectedWorkerId)?.name).slice(-6).reverse()
    : [];

  return (
    <div className="max-w-6xl mx-auto space-y-4 text-left font-sans text-stone-900" id="workers-pointage-page">
      
      {/* Top Header */}
      <div className="bg-stone-900 text-stone-100 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-stone-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
              POINTAGE QR CODE & GÉOLOCALISATION GPS
            </span>
            <span className="text-[10px] text-stone-400 font-mono">• Horodatage Inaltérable Scellé</span>
          </div>
          
          <h1 className="text-lg font-bold tracking-tight text-white uppercase">
            Feuille de Présence & Pointage Chantiers
          </h1>
          
          <p className="text-xs text-stone-300">
            Enregistrement fiable des arrivées et départs sur site avec validation QR Code et vérification de position GPS.
          </p>
        </div>

        {/* View Switcher - Strictly Admin Only for full team supervision */}
        {isAdmin && (
          <div className="flex items-center gap-1.5 bg-stone-800 border border-stone-700 p-1 rounded-lg">
            <button
              onClick={() => { setActiveView('pointage'); setPunchFeedback(null); }}
              className={`px-3 py-1.5 rounded text-xs font-bold transition cursor-pointer ${
                activeView === 'pointage' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-300 hover:text-white'
              }`}
            >
              Pointer Mon Heure
            </button>
            <button
              onClick={() => setActiveView('supervision')}
              className={`px-3 py-1.5 rounded text-xs font-bold transition cursor-pointer ${
                activeView === 'supervision' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-300 hover:text-white'
              }`}
            >
              Supervision Équipe ({timePunches.length})
            </button>
          </div>
        )}
      </div>

      {/* VIEW 1: WORKER PUNCH CLOCK (POINTAGE) */}
      {activeView === 'pointage' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          
          {/* Left: Punch Clock Form (7 cols) */}
          <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
            
            {/* Live Clock Header & GPS Status */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200 pb-3 bg-stone-50/80 p-3 rounded-lg">
              <div>
                <span className="text-[9px] font-bold uppercase tracking-wider text-stone-500 block">
                  Heure Officielle Madagascar
                </span>
                <p className="text-2xl font-bold font-mono text-stone-950 tracking-tight">
                  {currentTime.toLocaleTimeString('fr-FR')}
                </p>
              </div>
              <div className="sm:text-right space-y-0.5">
                <span className="text-[9px] font-bold uppercase tracking-wider text-stone-500 block">
                  Position GPS Vérifiée
                </span>
                <div className="flex items-center gap-1 sm:justify-end text-xs font-mono font-bold text-emerald-800">
                  <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                  {isCapturingGPS ? (
                    <span className="text-stone-500 animate-pulse text-[10px]">Localisation en cours...</span>
                  ) : currentGPS ? (
                    <span className="text-[11px]">{currentGPS.latitude.toFixed(4)}, {currentGPS.longitude.toFixed(4)} (±{currentGPS.accuracy}m)</span>
                  ) : (
                    <span className="text-stone-400 text-[10px]">GPS non détecté</span>
                  )}
                  <button
                    type="button"
                    onClick={refreshGPS}
                    className="ml-1 text-stone-400 hover:text-stone-700 cursor-pointer"
                    title="Actualiser GPS"
                  >
                    <RefreshCw className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Action: Scan QR Code Button */}
            <div className="bg-stone-950 text-white rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-bold text-white uppercase tracking-wider">
                    Pointage Express par QR Code Badge
                  </span>
                </div>
                <p className="text-[10px] text-stone-300">
                  Pointez instantanément votre arrivée ou départ en scannant le QR code de votre badge professionnel.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowQRScannerModal(true)}
                className="px-3.5 py-2 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs shrink-0 flex items-center justify-center gap-1.5"
              >
                <Camera className="w-3.5 h-3.5" />
                Scanner Mon Badge QR
              </button>
            </div>

            {punchFeedback && (
              <div className={`p-3 rounded-lg border text-xs ${
                punchFeedback.success 
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900' 
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}>
                <p className="font-bold">{punchFeedback.message}</p>
                {punchFeedback.punch && (
                  <div className="mt-1.5 pt-1.5 border-t border-emerald-200/60 font-mono text-[10px] space-y-0.5 text-emerald-800">
                    <p>Horodatage certifié : {punchFeedback.punch.date} à {punchFeedback.punch.time}</p>
                    <p>Lieu : {punchFeedback.punch.siteLocation}</p>
                    {punchFeedback.punch.gpsLatitude && (
                      <p className="flex items-center gap-1">
                        <MapPin className="w-2.5 h-2.5 text-emerald-700" />
                        GPS : {punchFeedback.punch.gpsLatitude.toFixed(5)}, {punchFeedback.punch.gpsLongitude?.toFixed(5)} ({punchFeedback.punch.gpsAddress})
                      </p>
                    )}
                    <p className="text-stone-600">Sceau immuable : <span className="font-bold">{punchFeedback.punch.immutableHash}</span></p>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handlePunchSubmit} className="space-y-4">
              
              {/* Staff Selection & PIN with Strict Confidentiality */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentUser && !isAdmin ? (
                  <div className="bg-stone-50 border border-stone-200 rounded-lg p-2.5 flex items-center gap-2.5">
                    {currentUser.photoUrl ? (
                      <img src={currentUser.photoUrl} alt={currentUser.name} className="w-9 h-9 rounded-lg object-cover border border-[#541515] shrink-0" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-stone-900 text-white font-bold flex items-center justify-center text-xs font-mono shrink-0">
                        {currentUser.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                      </div>
                    )}
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold text-stone-500 uppercase tracking-wider block">Agent Identifié :</span>
                      <p className="text-xs font-bold text-stone-950 truncate">{currentUser.name}</p>
                      <p className="text-[9px] text-[#541515] font-mono font-semibold">{currentUser.matricule} • {getRoleLabel(currentUser.role)}</p>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                      {isAdmin ? 'Sélectionner Collaborateur (Admin) :' : 'Identifiant / Matricule :'}
                    </label>
                    <select
                      value={selectedWorkerId}
                      onChange={e => { setSelectedWorkerId(e.target.value); setPunchFeedback(null); }}
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium focus:outline-none focus:ring-1 focus:ring-[#541515] bg-white cursor-pointer"
                      required
                    >
                      <option value="">-- Sélectionner un collaborateur --</option>
                      {allPunchableStaff.filter(s => s.active).map(s => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.role}) {s.matricule ? `[${s.matricule}]` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Code PIN ou Mot de passe :
                  </label>
                  <input
                    type="password"
                    maxLength={20}
                    value={pinCode}
                    onChange={e => setPinCode(e.target.value)}
                    placeholder={currentUser && !isAdmin ? "Entrez votre PIN pour confirmer" : "Entrez votre PIN personnel"}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-[#541515] bg-white"
                  />
                  <span className="text-[9px] text-stone-400 block mt-0.5">Code individuel confidentiel</span>
                </div>
              </div>

              {/* Punch Type Selector */}
              <div>
                <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Type de Pointage :
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setPunchType('arrivee')}
                    className={`py-2 px-3 rounded-lg border text-xs font-bold transition flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                      punchType === 'arrivee'
                        ? 'bg-emerald-800 text-white border-emerald-900 shadow-xs'
                        : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <span>ARRIVÉE</span>
                    <span className="text-[9px] opacity-80">Prise de poste</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPunchType('depart')}
                    className={`py-2 px-3 rounded-lg border text-xs font-bold transition flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                      punchType === 'depart'
                        ? 'bg-rose-800 text-white border-rose-900 shadow-xs'
                        : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <span>DÉPART</span>
                    <span className="text-[9px] opacity-80">Fin de journée</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPunchType('chantier')}
                    className={`py-2 px-3 rounded-lg border text-xs font-bold transition flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                      punchType === 'chantier'
                        ? 'bg-[#541515] text-white border-[#541515] shadow-xs'
                        : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <span>CHANTIER</span>
                    <span className="text-[9px] opacity-80">Intervention</span>
                  </button>
                </div>
              </div>

              {/* Site / Location */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Lieu d'intervention / Chantier :
                  </label>
                  <select
                    value={siteLocation}
                    onChange={e => setSiteLocation(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium focus:outline-none focus:ring-1 focus:ring-[#541515] bg-white cursor-pointer"
                  >
                    <option value="Atelier Principal Antsirabe">Atelier Principal Antsirabe</option>
                    <option value="Chantier Solaire">Chantier Installation Solaire</option>
                    <option value="Câblage Réseau Cisco">Câblage Réseau & Baie Informatique</option>
                    <option value="Dépannage & Maintenance">Dépannage & Maintenance sur site</option>
                    <option value="autre">Autre lieu / Chantier externe...</option>
                  </select>
                </div>

                {siteLocation === 'autre' ? (
                  <div>
                    <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                      Préciser le lieu :
                    </label>
                    <input
                      type="text"
                      value={customSite}
                      onChange={e => setCustomSite(e.target.value)}
                      placeholder="Ex: Villa Client Vatofotsy"
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-[#541515] bg-white"
                      required
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                      Tâche ou Observation :
                    </label>
                    <input
                      type="text"
                      value={taskNote}
                      onChange={e => setTaskNote(e.target.value)}
                      placeholder="Ex: Câblage armoire DC, tests de continuité"
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-[#541515] bg-white"
                    />
                  </div>
                )}
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-2.5 px-4 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {isSubmitting ? 'Scellement cryptographique & GPS...' : 'VALIDER ET SCELLER MON POINTAGE'}
                </button>
              </div>

              <p className="text-[10px] text-stone-400 text-center leading-tight">
                Garantie d'intégrité : Le pointage enregistre les coordonnées GPS réelles et génère une empreinte SHA-256 inaltérable.
              </p>
            </form>
          </div>

          {/* Right: Personal Activity History (5 cols) */}
          <div className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-4 shadow-xs flex flex-col justify-between space-y-3">
            <div className="space-y-2.5">
              <div className="border-b border-stone-100 pb-2">
                <h3 className="font-bold text-stone-950 text-xs uppercase tracking-wider">
                  Derniers Pointages Scellés
                </h3>
                <p className="text-[10px] text-stone-500">
                  {selectedWorkerId 
                    ? `Historique de ${allPunchableStaff.find(s => s.id === selectedWorkerId)?.name || ''}`
                    : "Sélectionnez votre profil pour voir vos pointages récents."}
                </p>
              </div>

              {selectedWorkerId && selectedWorkerPunches.length > 0 ? (
                <div className="divide-y divide-stone-100 text-xs">
                  {selectedWorkerPunches.map(p => (
                    <div key={p.id} className="py-2 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                          p.type === 'arrivee' 
                            ? 'bg-emerald-100 text-emerald-900' 
                            : p.type === 'depart' 
                            ? 'bg-rose-100 text-rose-900' 
                            : 'bg-stone-200 text-stone-900'
                        }`}>
                          {p.type === 'arrivee' ? 'Arrivée' : p.type === 'depart' ? 'Départ' : 'Chantier'}
                        </span>
                        <span className="font-mono text-stone-600 text-[11px] font-semibold">
                          {p.date} à {p.time}
                        </span>
                      </div>

                      <div className="text-[11px] text-stone-800">
                        <span className="font-medium">{p.siteLocation}</span>
                        {p.taskNote && <p className="text-stone-500 italic text-[10px]">{p.taskNote}</p>}
                      </div>

                      <div className="flex items-center justify-between text-[9px] text-stone-500 font-mono pt-0.5">
                        {p.gpsLatitude ? (
                          <a
                            href={`https://www.google.com/maps?q=${p.gpsLatitude},${p.gpsLongitude}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-emerald-800 font-bold hover:underline flex items-center gap-0.5"
                          >
                            <MapPin className="w-2.5 h-2.5" />
                            GPS : {p.gpsLatitude.toFixed(4)}, {p.gpsLongitude?.toFixed(4)}
                          </a>
                        ) : (
                          <span className="text-stone-400">Atelier Fixe</span>
                        )}
                        <span className="text-emerald-700 font-semibold">{p.scanMethod === 'qr_badge' ? 'QR Scanné' : 'PIN'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center space-y-1 text-stone-400">
                  <p className="text-xs">Aucun pointage récent enregistré.</p>
                  <p className="text-[10px]">Vos prises de poste et départs certifiés s'afficheront ici.</p>
                </div>
              )}
            </div>

            <div className="bg-stone-50 border border-stone-200 rounded-lg p-2.5 text-[10px] text-stone-600 space-y-1">
              <span className="font-bold text-stone-900 block text-[10px] uppercase">Règles de pointage officiel :</span>
              <p>• Pointage requis à la prise de poste et au départ du chantier.</p>
              <p>• La géolocalisation garantit la validité de vos indemnités de déplacement.</p>
            </div>
          </div>

        </div>
      )}

      {/* VIEW 2: SUPERVISION (ADMIN EXCLUSIVE) */}
      {activeView === 'supervision' && isAdmin && (
        <div className="space-y-4">
          
          {/* Controls Bar */}
          <div className="bg-white border border-stone-200 rounded-xl p-3.5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {/* Date Filter */}
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-stone-500 font-bold uppercase text-[10px]">Date :</span>
                <input
                  type="date"
                  value={filterDate}
                  onChange={e => setFilterDate(e.target.value)}
                  className="px-2 py-1 bg-stone-50 border border-stone-200 rounded text-xs font-mono font-medium focus:outline-none"
                />
                {filterDate && (
                  <button
                    onClick={() => setFilterDate('')}
                    className="text-[10px] text-stone-400 hover:text-stone-700 underline cursor-pointer"
                  >
                    Toutes
                  </button>
                )}
              </div>

              {/* Staff Filter */}
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-stone-500 font-bold uppercase text-[10px]">Collaborateur :</span>
                <select
                  value={filterWorker}
                  onChange={e => setFilterWorker(e.target.value)}
                  className="px-2 py-1 bg-stone-50 border border-stone-200 rounded text-xs font-medium focus:outline-none cursor-pointer"
                >
                  <option value="all">Tout le personnel</option>
                  {allPunchableStaff.map(s => (
                    <option key={s.id} value={s.id}>{s.name} ({s.role})</option>
                  ))}
                </select>
              </div>

              {/* Search */}
              <input
                type="text"
                placeholder="Rechercher chantier / note..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="px-2.5 py-1 bg-stone-50 border border-stone-200 rounded text-xs focus:outline-none max-w-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleExportCSV}
                className="px-3 py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Exporter Pointages & GPS (CSV)
              </button>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white border border-stone-200 rounded-xl p-3 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 block">Effectif Total</span>
              <p className="text-base font-bold font-mono text-stone-900 mt-0.5">
                {allPunchableStaff.filter(s => s.active).length} collaborateurs actifs
              </p>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-3 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 block">Pointages Enregistrés</span>
              <p className="text-base font-bold font-mono text-stone-900 mt-0.5">
                {timePunches.length} pointages certifiés
              </p>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-3 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 block">Vérification GPS</span>
              <p className="text-xs font-semibold text-emerald-800 mt-0.5">
                Géolocalisation Satellite Active
              </p>
            </div>
          </div>

          {/* Punches Table */}
          <div className="bg-white border border-stone-200 rounded-xl shadow-xs overflow-hidden">
            <div className="p-3 border-b border-stone-200 flex justify-between items-center bg-stone-50">
              <h3 className="font-bold text-stone-900 text-xs uppercase tracking-wider">
                Tableau Général des Pointages Certifiés ({filteredPunches.length})
              </h3>
              <span className="text-[10px] text-stone-500 font-mono">
                Horodatage officiel Krukov Tek
              </span>
            </div>

            {filteredPunches.length === 0 ? (
              <div className="p-8 text-center text-stone-400 space-y-1">
                <p className="text-xs font-semibold">Aucun pointage trouvé pour ces filtres.</p>
                <p className="text-[10px]">Modifiez la date ou le collaborateur sélectionné.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-stone-100 text-stone-700 text-[10px] uppercase font-bold border-b border-stone-200">
                      <th className="px-3 py-2 font-mono">Réf</th>
                      <th className="px-3 py-2">Date & Heure</th>
                      <th className="px-3 py-2">Collaborateur</th>
                      <th className="px-3 py-2 text-center">Type</th>
                      <th className="px-3 py-2">Lieu / Chantier</th>
                      <th className="px-3 py-2">Position GPS</th>
                      <th className="px-3 py-2 text-center">Méthode</th>
                      <th className="px-3 py-2 text-right font-mono">Sceau Immuable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 text-[11px]">
                    {filteredPunches.map(punch => (
                      <tr key={punch.id} className="hover:bg-stone-50/80 transition text-stone-900">
                        <td className="px-3 py-2.5 font-mono text-stone-500 text-[10px]">
                          {punch.id}
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          <span className="font-semibold text-stone-900">{punch.date}</span>
                          <span className="text-stone-500 ml-1">à {punch.time}</span>
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-stone-900">
                          {punch.workerName}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase inline-block ${
                            punch.type === 'arrivee' 
                              ? 'bg-emerald-100 text-emerald-900' 
                              : punch.type === 'depart' 
                              ? 'bg-rose-100 text-rose-900' 
                              : 'bg-stone-200 text-stone-900'
                          }`}>
                            {punch.type === 'arrivee' ? 'Arrivée' : punch.type === 'depart' ? 'Départ' : 'Chantier'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-medium text-stone-800">
                          {punch.siteLocation}
                          {punch.taskNote && <p className="text-[10px] text-stone-500 italic">{punch.taskNote}</p>}
                        </td>
                        <td className="px-3 py-2.5">
                          {punch.gpsLatitude ? (
                            <a
                              href={`https://www.google.com/maps?q=${punch.gpsLatitude},${punch.gpsLongitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-emerald-800 hover:text-emerald-950 font-bold flex items-center gap-1 font-mono text-[10px] hover:underline"
                              title="Ouvrir la position dans Google Maps"
                            >
                              <MapPin className="w-2.5 h-2.5 text-emerald-700" />
                              {punch.gpsLatitude.toFixed(4)}, {punch.gpsLongitude?.toFixed(4)}
                              <ExternalLink className="w-2 h-2" />
                            </a>
                          ) : (
                            <span className="text-stone-400 font-mono text-[10px]">Non localisé</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className="px-1.5 py-0.5 bg-stone-100 rounded text-[9px] font-mono font-bold text-stone-700">
                            {punch.scanMethod === 'qr_badge' ? 'QR Code' : 'Code PIN'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[9px] text-stone-400">
                          <span className="bg-stone-100 px-1.5 py-0.5 rounded border border-stone-200/60" title={`Sceau : ${punch.immutableHash}`}>
                            {punch.immutableHash.substring(0, 14)}...
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      )}

      {/* MODAL: LIVE CAMERA & QR SCANNER */}
      <CameraQRScannerModal
        isOpen={showQRScannerModal}
        onClose={() => setShowQRScannerModal(false)}
        staffList={currentUser && !isAdmin
          ? allPunchableStaff.filter(s => s.id === currentUser.id || s.name.toLowerCase() === currentUser.name.toLowerCase())
          : allPunchableStaff.filter(s => s.active)
        }
        currentGPS={currentGPS}
        defaultPunchType={punchType}
        onScanSuccess={(staff, chosenType) => {
          handleQRBadgeScanned(staff, chosenType);
        }}
      />

    </div>
  );
}
