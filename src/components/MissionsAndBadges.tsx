import React, { useState, useMemo } from 'react';
import { MissionOrder, UserAccount, CompanySettings } from '../types';
import { formatAriary, generateQRCodeSVGString } from '../utils';
import BadgeCard from './BadgeCard';
import DigitalSignatureModal from './DigitalSignatureModal';
import { 
  buildMissionOrderWhatsAppMessage, 
  buildWhatsAppLink 
} from '../services/whatsappService';
import { downloadMissionPDF, downloadMissionDOCX } from '../services/documentGenerator';
import { 
  QrCode, 
  Phone, 
  Heart, 
  AlertTriangle, 
  ShieldCheck, 
  Printer, 
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  List,
  Filter,
  Search,
  Plus,
  Clock,
  MapPin,
  User,
  Users,
  Car,
  DollarSign,
  Eye,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  FileText,
  Briefcase,
  Layers,
  LayoutGrid,
  PenTool,
  MessageSquare,
  Download,
  FileSpreadsheet,
  X
} from 'lucide-react';

interface MissionsAndBadgesProps {
  missionOrders: MissionOrder[];
  userAccounts: UserAccount[];
  settings: CompanySettings;
  currentUser: UserAccount;
  onAddMissionOrder: (order: MissionOrder) => Promise<void>;
  onUpdateMissionOrderStatus: (orderId: string, status: 'en_cours' | 'cloture' | 'annule') => Promise<void>;
  onUpdateUserAccount?: (user: UserAccount) => Promise<void>;
}

const MONTH_NAMES_FR = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
];

const WEEKDAY_NAMES_FR = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

export default function MissionsAndBadges({
  missionOrders,
  userAccounts,
  settings,
  currentUser,
  onAddMissionOrder,
  onUpdateMissionOrderStatus,
  onUpdateUserAccount
}: MissionsAndBadgesProps) {
  const [activeSubTab, setActiveSubTab] = useState<'missions' | 'calendar' | 'badges'>('missions');
  const [showNewMissionModal, setShowNewMissionModal] = useState(false);
  const [activePrintMission, setActivePrintMission] = useState<MissionOrder | null>(null);
  const [activePrintBadgeUser, setActivePrintBadgeUser] = useState<UserAccount | null>(null);
  const [signatureUser, setSignatureUser] = useState<UserAccount | null>(null);
  const [badgeFormat, setBadgeFormat] = useState<'horizontal' | 'vertical' | 'duplex'>('horizontal');
  const [isPrintingAllBadges, setIsPrintingAllBadges] = useState(false);
  const [selectedMissionDetail, setSelectedMissionDetail] = useState<MissionOrder | null>(null);

  // Calendar Specific State
  const [calendarDate, setCalendarDate] = useState(() => new Date());
  const [selectedDayDateStr, setSelectedDayDateStr] = useState<string | null>(() => new Date().toISOString().split('T')[0]);
  const [calendarStatusFilter, setCalendarStatusFilter] = useState<'all' | 'en_cours' | 'cloture' | 'annule'>('all');
  const [calendarTechFilter, setCalendarTechFilter] = useState<string>('all');
  const [calendarSearchQuery, setCalendarSearchQuery] = useState<string>('');

  // New Mission Form State
  const [reference, setReference] = useState(() => {
    const year = new Date().getFullYear();
    const count = missionOrders.length + 1;
    return `ODM-${year}-${count.toString().padStart(3, '0')}`;
  });
  const [clientName, setClientName] = useState('');
  const [clientContact, setClientContact] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().split('T')[0];
  });
  const [objectOfMission, setObjectOfMission] = useState('');
  const [leadTechnicianId, setLeadTechnicianId] = useState('');
  const [selectedWorkerIds, setSelectedWorkerIds] = useState<string[]>([]);
  const [transportMode, setTransportMode] = useState('Véhicule de service Krukov Tek');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [allocatedExpenses, setAllocatedExpenses] = useState<number | ''>('');
  const [equipmentList, setEquipmentList] = useState('Valise de mesure réseau, Pince à sertir, Multimètre numérique, Échelles, Équipements de sécurité (EPI)');
  const [specialInstructions, setSpecialInstructions] = useState('Respect strict des consignes de sécurité électrique et du port des EPI sur le site client.');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canCreateMission = currentUser.role === 'admin' || currentUser.role === 'secretariat';

  const handleOpenCreateModalForDate = (dateStr?: string) => {
    const defaultStart = dateStr || new Date().toISOString().split('T')[0];
    const d = new Date(defaultStart);
    d.setDate(d.getDate() + 2);
    const defaultEnd = d.toISOString().split('T')[0];
    
    setStartDate(defaultStart);
    setEndDate(defaultEnd);
    const year = new Date().getFullYear();
    const count = missionOrders.length + 1;
    setReference(`ODM-${year}-${count.toString().padStart(3, '0')}`);
    setShowNewMissionModal(true);
  };

  const handleToggleWorker = (workerId: string) => {
    if (selectedWorkerIds.includes(workerId)) {
      setSelectedWorkerIds(selectedWorkerIds.filter(id => id !== workerId));
    } else {
      setSelectedWorkerIds([...selectedWorkerIds, workerId]);
    }
  };

  const [missionBannerError, setMissionBannerError] = useState('');

  const handleSaveMission = async (e: React.FormEvent) => {
    e.preventDefault();
    setMissionBannerError('');
    if (!clientName.trim() || !objectOfMission.trim() || !destination.trim() || !leadTechnicianId) {
      setMissionBannerError('Veuillez renseigner le client, la destination, le chef de mission et l\'objet.');
      return;
    }

    const leadTech = userAccounts.find(u => u.id === leadTechnicianId);
    const assignedUsers = userAccounts.filter(u => selectedWorkerIds.includes(u.id));

    setIsSubmitting(true);
    try {
      const newOrder: MissionOrder = {
        id: reference,
        reference,
        issueDate: new Date().toISOString().split('T')[0],
        startDate,
        endDate,
        destination: destination.trim(),
        clientName: clientName.trim(),
        clientContact: clientContact.trim() || undefined,
        clientAddress: clientAddress.trim() || undefined,
        objectOfMission: objectOfMission.trim(),
        leadTechnicianId,
        leadTechnicianName: leadTech?.name || 'Chef de Mission',
        assignedWorkerIds: selectedWorkerIds,
        assignedWorkerNames: assignedUsers.map(u => `${u.name} (${getRoleLabel(u.role)})`),
        transportMode,
        vehiclePlate: vehiclePlate.trim() || undefined,
        allocatedExpenses: typeof allocatedExpenses === 'number' ? allocatedExpenses : parseFloat(allocatedExpenses) || 0,
        equipmentList: equipmentList.trim() || undefined,
        specialInstructions: specialInstructions.trim() || undefined,
        signedBy: `${settings.ownerName || 'TSINJO Anderson'} — Directeur Général`,
        status: 'en_cours'
      };

      await onAddMissionOrder(newOrder);
      setShowNewMissionModal(false);
      
      // Auto open printable order
      setActivePrintMission(newOrder);
    } catch (err) {
      console.error(err);
      setMissionBannerError('Erreur lors de la création de l\'ordre de mission.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveUserSignature = async (updatedUser: UserAccount) => {
    if (onUpdateUserAccount) {
      await onUpdateUserAccount(updatedUser);
    }
    if (activePrintBadgeUser && activePrintBadgeUser.id === updatedUser.id) {
      setActivePrintBadgeUser(updatedUser);
    }
  };

  function getRoleLabel(role: string): string {
    switch (role) {
      case 'admin': return 'Directeur / Administrateur';
      case 'secretariat': return 'Secrétariat & Administratif';
      case 'chef_equipe': return 'Chef d\'Équipe Technique';
      case 'equipe_terrain': return 'Technicien Équipe Terrain';
      case 'employe': return 'Technicien Atelier';
      case 'stagiaire': return 'Stagiaire Technique';
      default: return role;
    }
  }

  // Generate Scannable QR Payload for Worker Badge
  const getBadgeQRPayload = (user: UserAccount) => {
    return JSON.stringify({
      krukov_badge: true,
      id: user.id,
      name: user.name,
      matricule: user.matricule,
      role: user.role,
      pin: user.password
    });
  };

  // Calendar Calculation Helpers
  const currentCalYear = calendarDate.getFullYear();
  const currentCalMonth = calendarDate.getMonth(); // 0 - 11
  const calMonthPrefix = `${currentCalYear}-${(currentCalMonth + 1).toString().padStart(2, '0')}`;
  const todayStr = new Date().toISOString().split('T')[0];

  const handlePrevMonth = () => {
    setCalendarDate(new Date(currentCalYear, currentCalMonth - 1, 1));
  };

  const handleNextMonth = () => {
    setCalendarDate(new Date(currentCalYear, currentCalMonth + 1, 1));
  };

  const handleTodayMonth = () => {
    const today = new Date();
    setCalendarDate(today);
    setSelectedDayDateStr(today.toISOString().split('T')[0]);
  };

  // Filtered mission orders for calendar
  const filteredMissionsForCalendar = useMemo(() => {
    return missionOrders.filter(order => {
      // Status filter
      if (calendarStatusFilter !== 'all' && order.status !== calendarStatusFilter) {
        return false;
      }
      // Tech filter
      if (calendarTechFilter !== 'all') {
        const isLead = order.leadTechnicianId === calendarTechFilter;
        const isAssigned = order.assignedWorkerIds?.includes(calendarTechFilter);
        if (!isLead && !isAssigned) return false;
      }
      // Search query
      if (calendarSearchQuery.trim()) {
        const q = calendarSearchQuery.toLowerCase();
        const matchesClient = order.clientName?.toLowerCase().includes(q);
        const matchesRef = order.reference?.toLowerCase().includes(q);
        const matchesDest = order.destination?.toLowerCase().includes(q);
        const matchesTech = order.leadTechnicianName?.toLowerCase().includes(q);
        const matchesObj = order.objectOfMission?.toLowerCase().includes(q);
        if (!matchesClient && !matchesRef && !matchesDest && !matchesTech && !matchesObj) {
          return false;
        }
      }
      return true;
    });
  }, [missionOrders, calendarStatusFilter, calendarTechFilter, calendarSearchQuery]);

  // Calendar Month Statistics
  const monthStats = useMemo(() => {
    let activeInMonth = 0;
    let startsInMonth = 0;
    let endsInMonth = 0;
    const mobilizedTechSet = new Set<string>();

    const monthStartStr = `${calMonthPrefix}-01`;
    const lastDayOfMonth = new Date(currentCalYear, currentCalMonth + 1, 0).getDate();
    const monthEndStr = `${calMonthPrefix}-${lastDayOfMonth.toString().padStart(2, '0')}`;

    missionOrders.forEach(m => {
      // Overlaps with current month
      const overlaps = (m.startDate <= monthEndStr && m.endDate >= monthStartStr);
      if (overlaps) {
        activeInMonth++;
        if (m.leadTechnicianId) mobilizedTechSet.add(m.leadTechnicianId);
        m.assignedWorkerIds?.forEach(id => mobilizedTechSet.add(id));
      }
      if (m.startDate.startsWith(calMonthPrefix)) {
        startsInMonth++;
      }
      if (m.endDate.startsWith(calMonthPrefix)) {
        endsInMonth++;
      }
    });

    return {
      activeInMonth,
      startsInMonth,
      endsInMonth,
      techCount: mobilizedTechSet.size
    };
  }, [missionOrders, calMonthPrefix, currentCalYear, currentCalMonth]);

  // Generate Days Grid for the Month
  const calendarGridDays = useMemo(() => {
    const firstDayOfMonth = new Date(currentCalYear, currentCalMonth, 1);
    // Day of week: 0 for Sun, 1 for Mon. In France/Madagascar, week starts Monday: (getDay() + 6) % 7
    const firstDayWeekday = (firstDayOfMonth.getDay() + 6) % 7; // 0=Mon, 6=Sun
    const totalDaysInMonth = new Date(currentCalYear, currentCalMonth + 1, 0).getDate();
    const totalDaysInPrevMonth = new Date(currentCalYear, currentCalMonth, 0).getDate();

    const days: Array<{
      dateStr: string;
      dayNumber: number;
      isCurrentMonth: boolean;
      isToday: boolean;
      isWeekend: boolean;
      missions: MissionOrder[];
    }> = [];

    // Leading padding days from previous month
    for (let i = firstDayWeekday - 1; i >= 0; i--) {
      const dayNum = totalDaysInPrevMonth - i;
      const prevDate = new Date(currentCalYear, currentCalMonth - 1, dayNum);
      const dateStr = prevDate.toISOString().split('T')[0];
      const weekday = (prevDate.getDay() + 6) % 7;
      const dayMissions = filteredMissionsForCalendar.filter(m => m.startDate <= dateStr && dateStr <= m.endDate);

      days.push({
        dateStr,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        isWeekend: weekday === 5 || weekday === 6,
        missions: dayMissions
      });
    }

    // Days in current month
    for (let d = 1; d <= totalDaysInMonth; d++) {
      const thisDate = new Date(currentCalYear, currentCalMonth, d);
      const dateStr = `${currentCalYear}-${(currentCalMonth + 1).toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`;
      const weekday = (thisDate.getDay() + 6) % 7;
      const dayMissions = filteredMissionsForCalendar.filter(m => m.startDate <= dateStr && dateStr <= m.endDate);

      days.push({
        dateStr,
        dayNumber: d,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
        isWeekend: weekday === 5 || weekday === 6,
        missions: dayMissions
      });
    }

    // Trailing padding days for next month to complete standard 35 or 42 grid
    const totalGridCells = days.length <= 35 ? 35 : 42;
    const remainingDays = totalGridCells - days.length;
    for (let nextDay = 1; nextDay <= remainingDays; nextDay++) {
      const nextDate = new Date(currentCalYear, currentCalMonth + 1, nextDay);
      const dateStr = nextDate.toISOString().split('T')[0];
      const weekday = (nextDate.getDay() + 6) % 7;
      const dayMissions = filteredMissionsForCalendar.filter(m => m.startDate <= dateStr && dateStr <= m.endDate);

      days.push({
        dateStr,
        dayNumber: nextDay,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        isWeekend: weekday === 5 || weekday === 6,
        missions: dayMissions
      });
    }

    return days;
  }, [currentCalYear, currentCalMonth, filteredMissionsForCalendar, todayStr]);

  // Selected Day Missions
  const selectedDayMissions = useMemo(() => {
    if (!selectedDayDateStr) return [];
    return missionOrders.filter(m => m.startDate <= selectedDayDateStr && selectedDayDateStr <= m.endDate);
  }, [missionOrders, selectedDayDateStr]);

  // Format human date
  const formatFrenchDate = (dateStr?: string) => {
    if (!dateStr) return '';
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = parseInt(parts[2], 10);
        return `${d} ${MONTH_NAMES_FR[m]} ${y}`;
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  };

  // PRINT VIEW: OFFICIAL MISSION ORDER (A4)
  if (activePrintMission) {
    return (
      <div className="bg-stone-100 min-h-screen py-6 px-2 sm:px-4 text-stone-900 font-sans print:p-0 print:bg-white text-left">
        <div className="max-w-4xl mx-auto mb-4 flex justify-between items-center print:hidden bg-white p-3 rounded-lg border border-stone-300 shadow-sm">
          <button
            onClick={() => setActivePrintMission(null)}
            className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Retour aux Ordres de Mission
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadMissionPDF(activePrintMission, settings)}
              className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>

            <button
              type="button"
              onClick={() => void downloadMissionDOCX(activePrintMission, settings)}
              className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Word (.docx)</span>
            </button>

            {(() => {
              const leadTech = userAccounts.find(u => u.id === activePrintMission.leadTechnicianId || u.name === activePrintMission.leadTechnicianName);
              const msg = buildMissionOrderWhatsAppMessage(activePrintMission, settings.companyName);
              const waHref = buildWhatsAppLink(leadTech?.phone || '', msg);
              return (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold transition cursor-pointer shadow-xs flex items-center gap-1.5"
                  title="Envoyer l'Ordre de Mission au Chef d'Équipe par WhatsApp"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Transmettre par WhatsApp</span>
                </a>
              );
            })()}

            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded text-xs font-bold transition cursor-pointer shadow-xs flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimer l'Ordre de Mission (A4)
            </button>
          </div>
        </div>

        {/* A4 Sheet Container */}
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
                Tél : {settings.phone || '033 51 848 75'} • Email : {settings.email || 'tsinjomarkov0310@gmail.com'}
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
                {activePrintMission.reference}
              </p>
              <p className="text-[10px] text-stone-600 font-mono">
                Date d'émission : {activePrintMission.issueDate}
              </p>
            </div>
          </div>

          {/* Title Banner */}
          <div className="bg-stone-900 text-white text-center py-2.5 px-4 rounded">
            <h2 className="text-sm font-bold uppercase tracking-widest font-mono">
              LETTRE D'ORDRE DE MISSION & D'INTERVENTION
            </h2>
            <p className="text-[10px] text-stone-300">
              Autorisation officielle de déplacement technique et d'intervention sur site
            </p>
          </div>

          {/* Mission Details Grid */}
          <div className="grid grid-cols-2 gap-4 border border-stone-300 p-4 rounded bg-stone-50/50">
            <div className="space-y-1.5">
              <div>
                <span className="text-[9px] font-bold text-stone-500 uppercase block">Client / Donneur d'Ordre :</span>
                <p className="text-xs font-bold text-stone-950">{activePrintMission.clientName}</p>
                {activePrintMission.clientAddress && <p className="text-[10px] text-stone-600">{activePrintMission.clientAddress}</p>}
                {activePrintMission.clientContact && <p className="text-[10px] font-mono text-stone-600">Contact : {activePrintMission.clientContact}</p>}
              </div>

              <div className="pt-2">
                <span className="text-[9px] font-bold text-stone-500 uppercase block">Lieu / Destination exacte :</span>
                <p className="text-xs font-semibold text-stone-900">{activePrintMission.destination}</p>
              </div>
            </div>

            <div className="space-y-1.5 border-l border-stone-200 pl-4">
              <div>
                <span className="text-[9px] font-bold text-stone-500 uppercase block">Période de la Mission :</span>
                <p className="text-xs font-mono font-bold text-stone-900">
                  Du {activePrintMission.startDate} au {activePrintMission.endDate}
                </p>
              </div>

              <div className="pt-1">
                <span className="text-[9px] font-bold text-stone-500 uppercase block">Moyen de Transport :</span>
                <p className="text-[11px] font-medium text-stone-800">
                  {activePrintMission.transportMode} {activePrintMission.vehiclePlate ? `(Immat: ${activePrintMission.vehiclePlate})` : ''}
                </p>
              </div>

              {activePrintMission.allocatedExpenses && activePrintMission.allocatedExpenses > 0 ? (
                <div className="pt-1">
                  <span className="text-[9px] font-bold text-stone-500 uppercase block">Frais de mission alloués :</span>
                  <p className="text-[11px] font-mono font-bold text-[#541515]">
                    {formatAriary(activePrintMission.allocatedExpenses)}
                  </p>
                </div>
              ) : null}
            </div>
          </div>

          {/* Mission Object */}
          <div className="space-y-1 border border-stone-300 p-3.5 rounded bg-white">
            <span className="text-[9px] font-bold text-stone-700 uppercase tracking-wider block">
              1. OBJET ET NATURE DES TRAVAUX D'INGÉNIERIE :
            </span>
            <p className="text-xs text-stone-900 font-medium whitespace-pre-wrap leading-relaxed">
              {activePrintMission.objectOfMission}
            </p>
          </div>

          {/* Assigned Personnel */}
          <div className="space-y-2 border border-stone-300 p-3.5 rounded bg-white">
            <span className="text-[9px] font-bold text-stone-700 uppercase tracking-wider block">
              2. ÉQUIPE TECHNIQUE AUTORISÉE SUR LE SITE :
            </span>
            
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2 bg-stone-100 rounded border border-stone-200">
                <span className="text-[9px] font-bold uppercase text-stone-500 block">Chef de Mission / Responsable technique :</span>
                <p className="font-bold text-stone-950 mt-0.5">{activePrintMission.leadTechnicianName}</p>
              </div>

              <div className="p-2 bg-stone-50 rounded border border-stone-200">
                <span className="text-[9px] font-bold uppercase text-stone-500 block">Membres de l'Équipe / Techniciens / Stagiaires :</span>
                {activePrintMission.assignedWorkerNames && activePrintMission.assignedWorkerNames.length > 0 ? (
                  <ul className="list-disc list-inside mt-0.5 space-y-0.5 text-stone-800 text-[11px]">
                    {activePrintMission.assignedWorkerNames.map((name, idx) => (
                      <li key={idx}>{name}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-stone-500 text-[10px] italic">Intervention solo sous la conduite du chef de mission.</p>
                )}
              </div>
            </div>
          </div>

          {/* Equipment & Safety instructions */}
          {activePrintMission.equipmentList && (
            <div className="space-y-1 border border-stone-300 p-3 rounded bg-white">
              <span className="text-[9px] font-bold text-stone-700 uppercase tracking-wider block">
                3. MATÉRIEL ET OUTILLAGE DE PRÉCISION EMPORTÉS :
              </span>
              <p className="text-[11px] text-stone-700 font-mono">
                {activePrintMission.equipmentList}
              </p>
            </div>
          )}

          {activePrintMission.specialInstructions && (
            <div className="space-y-1 border border-stone-300 p-3 rounded bg-stone-50">
              <span className="text-[9px] font-bold text-stone-700 uppercase tracking-wider block">
                4. CONSIGNES DE SÉCURITÉ & PROTOCOLE D'INTERVENTION :
              </span>
              <p className="text-[10px] text-stone-700 italic">
                {activePrintMission.specialInstructions}
              </p>
            </div>
          )}

          {/* Signatures & Certification stamps */}
          <div className="pt-6 border-t-2 border-stone-300 grid grid-cols-2 gap-8 text-center text-xs">
            <div className="space-y-12">
              <span className="font-bold text-stone-800 uppercase text-[10px] block">
                Le Chef de Mission / Technicien
              </span>
              <p className="text-stone-400 text-[10px] italic">(Signature & Date de prise en charge)</p>
            </div>

            <div className="space-y-12 border-l border-stone-200 pl-4">
              <div>
                <span className="font-bold text-stone-900 uppercase text-[10px] block">
                  La Direction Générale — Krukov Tek
                </span>
                <span className="text-[10px] font-semibold text-stone-700 block">{activePrintMission.signedBy}</span>
              </div>
              <div className="border border-dashed border-stone-400 p-2 rounded text-[9px] text-stone-500 font-mono">
                [ Cachet & Signature de l'Entreprise ]
              </div>
            </div>
          </div>

          {/* Soft Muted A4 Footer (Company info & legal articles) */}
          <div className="border-t border-stone-200/80 bg-stone-50/70 backdrop-blur-[1px] rounded p-3 text-center text-[8px] text-stone-400/90 space-y-1 break-inside-avoid">
            <p className="font-bold text-stone-500">
              {(settings.companyName || 'KRUKOV TEK ANTSIRABE').toUpperCase()} — {settings.address || 'Antsirabe'} | Tél : {settings.phone || '033 51 848 75'} | {settings.email || 'krukovtek@gmail.com'}
            </p>
            <p className="font-mono text-stone-400">
              NIF : {settings.nif || '401 86 122 96'} | STAT : {settings.stat || '63122 12 2024 0 01200'} | Fait à Antsirabe, le {activePrintMission.issueDate}
            </p>
            <div className="border-t border-stone-200/60 pt-1 text-[7px] text-stone-400/80 space-y-0.5 italic">
              <p>Art. 1 (Mandat & Responsabilité - Loi n° 2003-036 / TGO Art. 123) : Les techniciens désignés agissent sous mandat officiel pour les prestations indiquées dans le présent ordre de mission.</p>
              <p>Art. 2 (Confidentialité & Juridiction) : Tout manquement aux consignes de sécurité ou litige relève des règlements internes et, à défaut d'accord amiable, du Tribunal d'Antsirabe.</p>
            </div>
          </div>

        </div>
      </div>
    );
  }

  // PRINT VIEW: PROFESSIONAL BADGE (FORMAT CARTE PRO ISO COMPACT AVEC QR CODE & INFOS SANTÉ)
  if (activePrintBadgeUser || isPrintingAllBadges) {
    const targetUsers = isPrintingAllBadges ? userAccounts.filter(u => u.active) : (activePrintBadgeUser ? [activePrintBadgeUser] : []);

    return (
      <div className="bg-stone-100 min-h-screen py-6 px-2 sm:px-4 text-stone-900 font-sans print:p-0 print:bg-white text-left">
        
        {/* Print Controls Top Bar */}
        <div className="max-w-3xl mx-auto mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden bg-white p-3.5 rounded-xl border border-stone-300 shadow-sm">
          <button
            onClick={() => {
              setActivePrintBadgeUser(null);
              setIsPrintingAllBadges(false);
            }}
            className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 self-start"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Retour à la gestion
          </button>

          {/* Format Switcher */}
          <div className="flex flex-wrap items-center gap-1.5 bg-stone-100 p-1 rounded-lg border border-stone-200 text-xs">
            <span className="text-[10px] font-bold text-stone-500 uppercase px-1">Format :</span>
            <button
              type="button"
              onClick={() => setBadgeFormat('horizontal')}
              className={`px-2.5 py-1 rounded text-xs font-bold transition cursor-pointer ${
                badgeFormat === 'horizontal' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-700 hover:bg-stone-200'
              }`}
            >
              Carte PVC (85.6 × 54 mm)
            </button>
            <button
              type="button"
              onClick={() => setBadgeFormat('vertical')}
              className={`px-2.5 py-1 rounded text-xs font-bold transition cursor-pointer ${
                badgeFormat === 'vertical' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-700 hover:bg-stone-200'
              }`}
            >
              Tour de Cou (54 × 85.6 mm)
            </button>
            <button
              type="button"
              onClick={() => setBadgeFormat('duplex')}
              className={`px-2.5 py-1 rounded text-xs font-bold transition cursor-pointer ${
                badgeFormat === 'duplex' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-700 hover:bg-stone-200'
              }`}
            >
              Recto / Verso
            </button>
          </div>

          <div className="flex items-center gap-2">
            {activePrintBadgeUser && (
              <button
                type="button"
                onClick={() => setSignatureUser(activePrintBadgeUser)}
                className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
                title="Apposer la signature de l'agent"
              >
                <PenTool className="w-3.5 h-3.5 text-blue-700" />
                <span>{activePrintBadgeUser.signatureDataUrl ? 'Modifier la Signature' : 'Signer Numériquement'}</span>
              </button>
            )}

            <button
              onClick={() => window.print()}
              className="px-4 py-2 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs flex items-center justify-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              Imprimer {isPrintingAllBadges ? `la Planche (${targetUsers.length} Badges)` : 'le Badge'}
            </button>
          </div>
        </div>

        {/* Print Content Container */}
        <div className="max-w-4xl mx-auto flex flex-col items-center justify-center p-4">
          
          <div className="print:hidden text-center mb-4 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 font-mono">
              Dimension Normalisée ISO CR-80 • Prêt pour Plastification ou Porte-Badge
            </span>
            <p className="text-xs text-stone-600">
              {isPrintingAllBadges 
                ? `Impression groupée de ${targetUsers.length} badges pour le personnel actif.`
                : `Badge certifié pour ${activePrintBadgeUser?.name}.`}
            </p>
          </div>

          {/* Grid of badges */}
          <div className="flex flex-wrap items-center justify-center gap-6 print:gap-4 print:p-0">
            {targetUsers.map(user => (
              <div key={user.id} className="flex flex-wrap items-center justify-center gap-4 print:break-inside-avoid">
                {/* Recto */}
                <BadgeCard
                  user={user}
                  settings={settings}
                  format={badgeFormat === 'duplex' ? 'horizontal' : badgeFormat}
                />

                {/* Optional Verso */}
                {badgeFormat === 'duplex' && (
                  <BadgeCard
                    user={user}
                    settings={settings}
                    format="horizontal"
                    showBack={true}
                  />
                )}
              </div>
            ))}
          </div>

        </div>

      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-4 text-left font-sans text-stone-900" id="missions-and-badges-page">
      
      {/* Header */}
      <div className="bg-stone-900 text-stone-100 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-stone-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
              LOGISTIQUE & INTERVENTIONS EXTÉRIEURES
            </span>
            <span className="text-[10px] text-stone-400 font-mono">• Conforme Règlementation Madagascar</span>
          </div>
          
          <h1 className="text-lg font-bold tracking-tight text-white uppercase">
            Ordres de Mission & Badges Professionnels
          </h1>
          
          <p className="text-xs text-stone-300">
            Émission des lettres d'autorisation d'intervention, déploiement d'équipe terrain et impression des badges QR Code avec coordonnées d'urgence et groupe sanguin.
          </p>
        </div>

        {/* Subtab Switcher */}
        <div className="flex flex-wrap items-center gap-1.5 bg-stone-800 border border-stone-700 p-1 rounded-lg">
          <button
            onClick={() => setActiveSubTab('missions')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'missions' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-300 hover:text-white'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Ordres de Mission ({missionOrders.length})</span>
          </button>

          <button
            onClick={() => setActiveSubTab('calendar')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'calendar' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-300 hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Planning & Calendrier</span>
          </button>

          <button
            onClick={() => setActiveSubTab('badges')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'badges' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-300 hover:text-white'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Badges Agents ({userAccounts.length})</span>
          </button>
        </div>
      </div>

      {/* SUBTAB 1: ORDRES DE MISSION (VUE LISTE) */}
      {activeSubTab === 'missions' && (
        <div className="space-y-4">
          
          {/* Action bar */}
          <div className="bg-white border border-stone-200 rounded-lg p-3.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h3 className="font-bold text-stone-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <List className="w-3.5 h-3.5 text-[#541515]" />
                Registre des Lettres d'Ordre de Mission (Vue Tableau)
              </h3>
              <p className="text-[10px] text-stone-500">
                Chaque intervention hors atelier doit être couverte par un ordre de mission officiel signé.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveSubTab('calendar')}
                className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-xs font-semibold transition cursor-pointer border border-stone-200 flex items-center gap-1.5"
                title="Passer en vue calendrier mensuel"
              >
                <Calendar className="w-3.5 h-3.5 text-stone-600" />
                <span>Basculer vers Calendrier</span>
              </button>

              {canCreateMission && (
                <button
                  onClick={() => handleOpenCreateModalForDate()}
                  className="px-3.5 py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Créer un Ordre de Mission</span>
                </button>
              )}
            </div>
          </div>

          {/* Mission Orders List */}
          {missionOrders.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-lg p-8 text-center text-stone-400 space-y-2">
              <CalendarDays className="w-8 h-8 mx-auto text-stone-300" />
              <p className="text-xs font-semibold">Aucun ordre de mission enregistré.</p>
              <p className="text-[10px]">Cliquez sur "+ Créer un Ordre de Mission" pour planifier une intervention technique.</p>
            </div>
          ) : (
            <div className="bg-white border border-stone-200 rounded-lg shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-stone-100 text-stone-700 text-[10px] uppercase font-bold border-b border-stone-200">
                      <th className="px-3 py-2.5 font-mono">Référence</th>
                      <th className="px-3 py-2.5">Date & Période</th>
                      <th className="px-3 py-2.5">Client & Destination</th>
                      <th className="px-3 py-2.5">Chef de Mission</th>
                      <th className="px-3 py-2.5">Objet de l'intervention</th>
                      <th className="px-3 py-2.5 text-center">Statut</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 text-[11px] text-stone-900">
                    {missionOrders.map(order => (
                      <tr key={order.id} className="hover:bg-stone-50/80 transition">
                        <td className="px-3 py-2.5 font-mono font-bold text-[#541515]">
                          {order.reference}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[10px] text-stone-600">
                          <div className="text-emerald-800 font-semibold">Du {order.startDate}</div>
                          <div className="text-sky-800 font-semibold">Au {order.endDate}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-bold text-stone-900">{order.clientName}</p>
                          <p className="text-[10px] text-stone-500 font-medium flex items-center gap-1">
                            <MapPin className="w-2.5 h-2.5 text-stone-400 shrink-0" />
                            {order.destination}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-stone-800">
                          <div className="flex items-center gap-1">
                            <User className="w-2.5 h-2.5 text-stone-400 shrink-0" />
                            <span>{order.leadTechnicianName}</span>
                          </div>
                          {order.assignedWorkerNames && order.assignedWorkerNames.length > 0 && (
                            <p className="text-[9px] text-stone-500 font-normal mt-0.5">
                              + {order.assignedWorkerNames.length} équipier(s)
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-stone-700 max-w-xs truncate" title={order.objectOfMission}>
                          {order.objectOfMission}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase inline-block ${
                            order.status === 'en_cours' 
                              ? 'bg-emerald-100 text-emerald-900' 
                              : order.status === 'cloture' 
                              ? 'bg-stone-200 text-stone-700' 
                              : 'bg-rose-100 text-rose-900'
                          }`}>
                            {order.status === 'en_cours' ? 'En cours' : order.status === 'cloture' ? 'Clôturée' : 'Annulée'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => setSelectedMissionDetail(order)}
                              className="px-2 py-1 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded text-[10px] font-semibold transition cursor-pointer border border-stone-200"
                              title="Voir les détails complets"
                            >
                              Détails
                            </button>
                            <button
                              onClick={() => setActivePrintMission(order)}
                              className="px-2 py-1 bg-[#541515]/10 hover:bg-[#541515]/20 text-[#541515] rounded text-[10px] font-bold transition cursor-pointer border border-[#541515]/30 flex items-center gap-1"
                            >
                              <Printer className="w-3 h-3" />
                              <span>A4</span>
                            </button>
                            {canCreateMission && order.status === 'en_cours' && (
                              <button
                                onClick={() => onUpdateMissionOrderStatus(order.id, 'cloture')}
                                className="px-2 py-1 bg-stone-800 hover:bg-stone-900 text-white rounded text-[10px] font-bold transition cursor-pointer"
                                title="Marquer comme clôturée"
                              >
                                Clôturer
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>
      )}

      {/* SUBTAB 2: PLANNING & CALENDRIER MENSUEL DES MISSIONS */}
      {activeSubTab === 'calendar' && (
        <div className="space-y-4">
          
          {/* Calendar Toolbar & Month Navigator */}
          <div className="bg-white border border-stone-200 rounded-xl p-3.5 sm:p-4 shadow-xs space-y-3">
            
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-stone-100">
              {/* Month Navigation Title */}
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="p-2 bg-[#541515]/10 rounded-lg text-[#541515]">
                  <CalendarDays className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base sm:text-lg font-black text-stone-950 uppercase tracking-tight">
                      {MONTH_NAMES_FR[currentCalMonth]} {currentCalYear}
                    </h2>
                    <span className="text-[10px] font-mono px-2 py-0.5 bg-stone-100 text-stone-700 rounded-full font-bold border border-stone-200">
                      {monthStats.activeInMonth} mission(s) active(s)
                    </span>
                  </div>
                  <p className="text-[10px] text-stone-500">
                    Visualisation chronologique des dates de début (départs), d'interventions en cours et de fin (retours).
                  </p>
                </div>
              </div>

              {/* Navigation Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center bg-stone-100 p-0.5 rounded-lg border border-stone-200">
                  <button
                    onClick={handlePrevMonth}
                    className="p-1.5 hover:bg-white text-stone-700 rounded transition cursor-pointer"
                    title="Mois précédent"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleTodayMonth}
                    className="px-2.5 py-1 text-[11px] font-bold text-stone-800 hover:bg-white rounded transition cursor-pointer"
                  >
                    Aujourd'hui
                  </button>
                  <button
                    onClick={handleNextMonth}
                    className="p-1.5 hover:bg-white text-stone-700 rounded transition cursor-pointer"
                    title="Mois suivant"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Quick Month / Year Selector */}
                <select
                  value={currentCalMonth}
                  onChange={(e) => setCalendarDate(new Date(currentCalYear, parseInt(e.target.value, 10), 1))}
                  className="px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-semibold text-stone-800 cursor-pointer"
                >
                  {MONTH_NAMES_FR.map((name, idx) => (
                    <option key={idx} value={idx}>{name}</option>
                  ))}
                </select>

                <select
                  value={currentCalYear}
                  onChange={(e) => setCalendarDate(new Date(parseInt(e.target.value, 10), currentCalMonth, 1))}
                  className="px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-semibold text-stone-800 cursor-pointer font-mono"
                >
                  {[2024, 2025, 2026, 2027, 2028, 2029].map((yr) => (
                    <option key={yr} value={yr}>{yr}</option>
                  ))}
                </select>

                <button
                  onClick={() => setActiveSubTab('missions')}
                  className="px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-semibold transition cursor-pointer border border-stone-200 flex items-center gap-1"
                  title="Voir en tableau"
                >
                  <List className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Vue Liste</span>
                </button>

                {canCreateMission && (
                  <button
                    onClick={() => handleOpenCreateModalForDate(selectedDayDateStr || undefined)}
                    className="px-3 py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Nouvelle Mission</span>
                  </button>
                )}
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              
              {/* Search */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Rechercher client, site, réf, tech..."
                  value={calendarSearchQuery}
                  onChange={e => setCalendarSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                />
              </div>

              {/* Status Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold text-stone-500 uppercase shrink-0">Statut :</span>
                <select
                  value={calendarStatusFilter}
                  onChange={e => setCalendarStatusFilter(e.target.value as any)}
                  className="w-full px-2 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs cursor-pointer"
                >
                  <option value="all">Tous les statuts</option>
                  <option value="en_cours">En cours uniquement</option>
                  <option value="cloture">Clôturées uniquement</option>
                  <option value="annule">Annulées uniquement</option>
                </select>
              </div>

              {/* Technician Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold text-stone-500 uppercase shrink-0">Agent :</span>
                <select
                  value={calendarTechFilter}
                  onChange={e => setCalendarTechFilter(e.target.value)}
                  className="w-full px-2 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs cursor-pointer"
                >
                  <option value="all">Tous les techniciens / chefs</option>
                  {userAccounts.map(u => (
                    <option key={u.id} value={u.id}>{u.name} ({getRoleLabel(u.role)})</option>
                  ))}
                </select>
              </div>

            </div>

          </div>

          {/* Monthly KPI Metrics Banner */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-white border border-stone-200 rounded-xl p-3 shadow-xs space-y-0.5">
              <span className="text-[9px] font-bold uppercase tracking-wider text-stone-500 block">
                Missions Actives ce mois
              </span>
              <p className="text-lg font-black text-stone-950 font-mono">
                {monthStats.activeInMonth}
              </p>
              <span className="text-[9px] text-stone-500">Présentes sur {MONTH_NAMES_FR[currentCalMonth]}</span>
            </div>

            <div className="bg-white border border-emerald-200 bg-emerald-50/20 rounded-xl p-3 shadow-xs space-y-0.5">
              <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-800 block">
                Départs / Lancements
              </span>
              <p className="text-lg font-black text-emerald-900 font-mono">
                {monthStats.startsInMonth}
              </p>
              <span className="text-[9px] text-emerald-700">Débutant en {MONTH_NAMES_FR[currentCalMonth]}</span>
            </div>

            <div className="bg-white border border-sky-200 bg-sky-50/20 rounded-xl p-3 shadow-xs space-y-0.5">
              <span className="text-[9px] font-bold uppercase tracking-wider text-sky-800 block">
                Retours / Clôtures
              </span>
              <p className="text-lg font-black text-sky-900 font-mono">
                {monthStats.endsInMonth}
              </p>
              <span className="text-[9px] text-sky-700">S'achevant en {MONTH_NAMES_FR[currentCalMonth]}</span>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-3 shadow-xs space-y-0.5">
              <span className="text-[9px] font-bold uppercase tracking-wider text-stone-500 block">
                Personnel Mobilisé
              </span>
              <p className="text-lg font-black text-[#541515] font-mono">
                {monthStats.techCount}
              </p>
              <span className="text-[9px] text-stone-500">Techniciens & Responsables</span>
            </div>
          </div>

          {/* Calendar Grid Container */}
          <div className="bg-white border border-stone-200 rounded-xl shadow-xs overflow-hidden">
            
            {/* Weekday Header */}
            <div className="grid grid-cols-7 bg-stone-900 text-white text-[11px] font-bold uppercase tracking-wider text-center border-b border-stone-800">
              {WEEKDAY_NAMES_FR.map((wd, i) => (
                <div key={wd} className={`py-2.5 ${i >= 5 ? 'text-amber-300 bg-stone-950/40' : ''}`}>
                  {wd}
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 divide-x divide-y divide-stone-200 bg-stone-100">
              {calendarGridDays.map((day, idx) => {
                const isSelected = selectedDayDateStr === day.dateStr;

                return (
                  <div
                    key={`${day.dateStr}-${idx}`}
                    onClick={() => setSelectedDayDateStr(day.dateStr)}
                    className={`min-h-[115px] sm:min-h-[125px] p-1.5 sm:p-2 transition flex flex-col justify-between cursor-pointer text-left relative ${
                      day.isCurrentMonth ? 'bg-white' : 'bg-stone-50/70 text-stone-400'
                    } ${day.isWeekend && day.isCurrentMonth ? 'bg-stone-50/40' : ''} ${
                      isSelected ? 'ring-2 ring-inset ring-[#541515] z-10 bg-amber-50/30' : 'hover:bg-amber-50/20'
                    }`}
                  >
                    {/* Top Day Header */}
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-bold font-mono inline-flex items-center justify-center w-6 h-6 rounded-full ${
                          day.isToday
                            ? 'bg-[#541515] text-white shadow-xs'
                            : isSelected
                            ? 'bg-amber-200 text-stone-900 font-black'
                            : day.isCurrentMonth
                            ? 'text-stone-900'
                            : 'text-stone-400'
                        }`}
                      >
                        {day.dayNumber}
                      </span>

                      {day.missions.length > 0 && (
                        <span className="text-[9px] font-mono px-1.5 py-0.2 bg-stone-100 border border-stone-200 text-stone-700 rounded font-semibold">
                          {day.missions.length}
                        </span>
                      )}
                    </div>

                    {/* Missions Bars/Pills on this day */}
                    <div className="mt-1 space-y-1 overflow-hidden flex-1">
                      {day.missions.slice(0, 3).map((order) => {
                        const isStart = order.startDate === day.dateStr;
                        const isEnd = order.endDate === day.dateStr;
                        const isSingleDay = isStart && isEnd;

                        // Color theme based on status and start/end marker
                        let bgClass = 'bg-stone-100 text-stone-800 border-stone-300';
                        if (order.status === 'en_cours') {
                          if (isStart) {
                            bgClass = 'bg-emerald-600 text-white font-bold border-emerald-700 shadow-2xs';
                          } else if (isEnd) {
                            bgClass = 'bg-sky-600 text-white font-bold border-sky-700 shadow-2xs';
                          } else {
                            bgClass = 'bg-emerald-50 text-emerald-900 border-emerald-200';
                          }
                        } else if (order.status === 'cloture') {
                          bgClass = 'bg-stone-100 text-stone-600 border-stone-200';
                        } else if (order.status === 'annule') {
                          bgClass = 'bg-rose-50 text-rose-900 border-rose-200 line-through';
                        }

                        return (
                          <div
                            key={order.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDayDateStr(day.dateStr);
                              setSelectedMissionDetail(order);
                            }}
                            className={`px-1.5 py-0.5 rounded text-[9.5px] border truncate transition cursor-pointer hover:opacity-90 flex items-center gap-1 ${bgClass}`}
                            title={`${order.reference} : ${order.clientName} (${order.destination}) - Du ${order.startDate} au ${order.endDate} - Chef: ${order.leadTechnicianName}`}
                          >
                            {isSingleDay ? (
                              <span className="shrink-0 text-[8px] font-bold">[1J]</span>
                            ) : isStart ? (
                              <span className="shrink-0 text-[8px] font-bold">[DEBUT]</span>
                            ) : isEnd ? (
                              <span className="shrink-0 text-[8px] font-bold">[FIN]</span>
                            ) : (
                              <span className="shrink-0 text-[8px]">•</span>
                            )}
                            <span className="font-mono font-semibold shrink-0">{order.reference.split('-').slice(1).join('-')}</span>
                            <span className="truncate">{order.clientName}</span>
                          </div>
                        );
                      })}

                      {day.missions.length > 3 && (
                        <div className="text-[8.5px] font-bold text-stone-500 font-mono text-center pt-0.5">
                          + {day.missions.length - 3} autre(s)
                        </div>
                      )}
                    </div>

                    {/* Bottom Indicator for Empty day hover */}
                    {day.missions.length === 0 && day.isCurrentMonth && canCreateMission && (
                      <div className="opacity-0 hover:opacity-100 transition text-[8.5px] text-stone-400 text-center">
                        + Planifier
                      </div>
                    )}

                  </div>
                );
              })}
            </div>

            {/* Calendar Legend Bar */}
            <div className="p-3 bg-stone-50 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3 text-[10px] text-stone-600">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-bold text-stone-700 uppercase">Légende :</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 text-white font-bold">
                  [DEBUT] : Date de départ
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-600 text-white font-bold">
                  [FIN] : Date de retour prévue
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200">
                  • Intervention en cours
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-100 text-stone-600 border border-stone-200">
                  Mission clôturée
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-900 border border-rose-200">
                  Annulée
                </span>
              </div>

              <div className="text-[10px] text-stone-500 font-medium">
                Cliquez sur un jour pour afficher ou planifier les missions de cette date.
              </div>
            </div>

          </div>

          {/* Selected Day Missions Drawer / Panel */}
          {selectedDayDateStr && (
            <div className="bg-white border-2 border-stone-300 rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-200 pb-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                      JOURNÉE SÉLECTIONNÉE
                    </span>
                    <h3 className="text-sm sm:text-base font-black text-stone-950 uppercase">
                      {formatFrenchDate(selectedDayDateStr)}
                    </h3>
                  </div>
                  <p className="text-[10px] text-stone-500 font-mono">
                    {selectedDayMissions.length} mission(s) active(s) planifiée(s) pour cette date.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {canCreateMission && (
                    <button
                      onClick={() => handleOpenCreateModalForDate(selectedDayDateStr)}
                      className="px-3 py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Planifier une mission pour le {selectedDayDateStr}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Day Missions Cards */}
              {selectedDayMissions.length === 0 ? (
                <div className="p-6 bg-stone-50 border border-stone-200 rounded-lg text-center text-stone-400 space-y-1.5">
                  <Clock className="w-6 h-6 mx-auto text-stone-300" />
                  <p className="text-xs font-semibold text-stone-600">Aucune mission d'intervention sur site pour cette date.</p>
                  <p className="text-[10px]">Toutes les équipes sont disponibles ou à l'atelier principal.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {selectedDayMissions.map((order) => {
                    const isStart = order.startDate === selectedDayDateStr;
                    const isEnd = order.endDate === selectedDayDateStr;

                    return (
                      <div
                        key={order.id}
                        className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 space-y-2.5 flex flex-col justify-between hover:border-stone-400 transition"
                      >
                        <div className="space-y-1.5">
                          
                          {/* Card Top: Reference + Status + Timing Tags */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-xs text-[#541515]">
                                {order.reference}
                              </span>
                              {isStart && (
                                <span className="px-1.5 py-0.2 bg-emerald-600 text-white rounded text-[9px] font-bold">
                                  DÉPART AUJOURD'HUI
                                </span>
                              )}
                              {isEnd && (
                                <span className="px-1.5 py-0.2 bg-sky-600 text-white rounded text-[9px] font-bold">
                                  RETOUR AUJOURD'HUI
                                </span>
                              )}
                            </div>

                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                              order.status === 'en_cours' 
                                ? 'bg-emerald-100 text-emerald-900' 
                                : order.status === 'cloture' 
                                ? 'bg-stone-200 text-stone-700' 
                                : 'bg-rose-100 text-rose-900'
                            }`}>
                              {order.status === 'en_cours' ? 'En cours' : order.status === 'cloture' ? 'Clôturée' : 'Annulée'}
                            </span>
                          </div>

                          {/* Client & Destination */}
                          <div>
                            <h4 className="font-bold text-xs text-stone-950">{order.clientName}</h4>
                            <p className="text-[10px] text-stone-600 flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3 text-[#541515] shrink-0" />
                              <span className="font-medium">{order.destination}</span>
                            </p>
                          </div>

                          {/* Object summary */}
                          <div className="p-2 bg-white rounded border border-stone-200 text-[10.5px] text-stone-800 line-clamp-2">
                            {order.objectOfMission}
                          </div>

                          {/* Details Grid */}
                          <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-stone-600 bg-white/60 p-2 rounded border border-stone-200/80">
                            <div>
                              <span className="text-stone-400 block text-[8.5px]">PÉRIODE :</span>
                              <span className="font-semibold text-stone-900">Du {order.startDate}</span>
                              <span className="font-semibold text-stone-900 block">Au {order.endDate}</span>
                            </div>
                            <div>
                              <span className="text-stone-400 block text-[8.5px]">CHEF DE MISSION :</span>
                              <span className="font-semibold text-stone-900">{order.leadTechnicianName}</span>
                              {order.assignedWorkerNames && order.assignedWorkerNames.length > 0 && (
                                <span className="text-[9px] text-stone-500 block">+{order.assignedWorkerNames.length} technicien(s)</span>
                              )}
                            </div>
                          </div>

                          {/* Expenses & Transport */}
                          {(order.transportMode || order.allocatedExpenses) && (
                            <div className="flex items-center justify-between text-[9.5px] text-stone-600 pt-1">
                              <span className="flex items-center gap-1">
                                <Car className="w-3 h-3 text-stone-400" />
                                {order.transportMode} {order.vehiclePlate ? `(${order.vehiclePlate})` : ''}
                              </span>
                              {order.allocatedExpenses && order.allocatedExpenses > 0 ? (
                                <span className="font-bold text-[#541515] font-mono">
                                  Frais : {formatAriary(order.allocatedExpenses)}
                                </span>
                              ) : null}
                            </div>
                          )}

                        </div>

                        {/* Action buttons */}
                        <div className="pt-2 border-t border-stone-200 flex items-center justify-between gap-2">
                          <button
                            onClick={() => setSelectedMissionDetail(order)}
                            className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded text-[10.5px] font-semibold transition cursor-pointer border border-stone-200 flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3 text-stone-500" />
                            <span>Voir Fiche</span>
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => setActivePrintMission(order)}
                              className="px-3 py-1 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded text-[10.5px] font-bold transition cursor-pointer shadow-xs flex items-center gap-1"
                            >
                              <Printer className="w-3 h-3" />
                              <span>Imprimer A4</span>
                            </button>
                            {canCreateMission && order.status === 'en_cours' && (
                              <button
                                onClick={() => onUpdateMissionOrderStatus(order.id, 'cloture')}
                                className="px-2 py-1 bg-stone-800 hover:bg-stone-900 text-white rounded text-[10.5px] font-bold transition cursor-pointer"
                                title="Clôturer cette mission"
                              >
                                Clôturer
                              </button>
                            )}
                          </div>
                        </div>

                      </div>
                    );
                  })}
                </div>
              )}

            </div>
          )}

        </div>
      )}

      {/* POPUP MODAL: MISSION QUICK DETAIL */}
      {selectedMissionDetail && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl p-5 max-w-xl w-full space-y-4 shadow-2xl text-left border border-stone-300 my-8">
            
            <div className="flex justify-between items-start border-b border-stone-200 pb-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-sm text-[#541515]">
                    {selectedMissionDetail.reference}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                    selectedMissionDetail.status === 'en_cours' 
                      ? 'bg-emerald-100 text-emerald-900' 
                      : selectedMissionDetail.status === 'cloture' 
                      ? 'bg-stone-200 text-stone-700' 
                      : 'bg-rose-100 text-rose-900'
                  }`}>
                    {selectedMissionDetail.status === 'en_cours' ? 'En cours' : selectedMissionDetail.status === 'cloture' ? 'Clôturée' : 'Annulée'}
                  </span>
                </div>
                <h3 className="font-bold text-stone-950 text-sm">{selectedMissionDetail.clientName}</h3>
                <p className="text-[10px] text-stone-500 font-mono">Date d'émission : {selectedMissionDetail.issueDate}</p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedMissionDetail(null)}
                className="p-1 text-stone-400 hover:text-stone-800 rounded transition cursor-pointer text-sm font-bold"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-stone-800">
              
              {/* Dates & Location */}
              <div className="grid grid-cols-2 gap-3 bg-stone-50 p-3 rounded-lg border border-stone-200 font-mono text-[11px]">
                <div>
                  <span className="text-[9px] font-bold text-stone-400 block uppercase">Période d'intervention :</span>
                  <p className="font-bold text-emerald-800">Du {selectedMissionDetail.startDate}</p>
                  <p className="font-bold text-sky-800">Au {selectedMissionDetail.endDate}</p>
                </div>
                <div>
                  <span className="text-[9px] font-bold text-stone-400 block uppercase">Destination / Site :</span>
                  <p className="font-bold text-stone-950">{selectedMissionDetail.destination}</p>
                  {selectedMissionDetail.clientAddress && (
                    <p className="text-[10px] text-stone-500 font-sans mt-0.5">{selectedMissionDetail.clientAddress}</p>
                  )}
                </div>
              </div>

              {/* Objet */}
              <div>
                <span className="text-[10px] font-bold text-stone-700 uppercase tracking-wider block mb-1">
                  Objet des travaux :
                </span>
                <p className="p-2.5 bg-stone-50 rounded border border-stone-200 text-stone-900 text-xs whitespace-pre-wrap">
                  {selectedMissionDetail.objectOfMission}
                </p>
              </div>

              {/* Equipe */}
              <div className="p-2.5 bg-stone-50 rounded border border-stone-200 space-y-1">
                <span className="text-[10px] font-bold text-stone-700 uppercase tracking-wider block">
                  Équipe déployée sur site :
                </span>
                <p className="font-semibold text-stone-950">
                  Chef de mission : {selectedMissionDetail.leadTechnicianName}
                </p>
                {selectedMissionDetail.assignedWorkerNames && selectedMissionDetail.assignedWorkerNames.length > 0 && (
                  <ul className="list-disc list-inside text-[11px] text-stone-700 pt-0.5">
                    {selectedMissionDetail.assignedWorkerNames.map((name, i) => (
                      <li key={i}>{name}</li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Outillage & Logistique */}
              <div className="grid grid-cols-2 gap-2 text-[10px] bg-stone-50 p-2.5 rounded border border-stone-200">
                <div>
                  <span className="font-bold text-stone-500 uppercase block">Transport :</span>
                  <p>{selectedMissionDetail.transportMode} {selectedMissionDetail.vehiclePlate ? `(${selectedMissionDetail.vehiclePlate})` : ''}</p>
                </div>
                <div>
                  <span className="font-bold text-stone-500 uppercase block">Frais alloués :</span>
                  <p className="font-bold text-[#541515] font-mono">
                    {selectedMissionDetail.allocatedExpenses ? formatAriary(selectedMissionDetail.allocatedExpenses) : 'Aucun'}
                  </p>
                </div>
              </div>

              {selectedMissionDetail.equipmentList && (
                <div className="text-[10px]">
                  <span className="font-bold text-stone-500 uppercase block">Outillages & Équipements :</span>
                  <p className="text-stone-700 font-mono">{selectedMissionDetail.equipmentList}</p>
                </div>
              )}

            </div>

            {/* Modal Actions */}
            <div className="pt-3 border-t border-stone-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedMissionDetail(null)}
                className="px-3 py-1.5 border border-stone-200 rounded text-xs text-stone-700 hover:bg-stone-50 cursor-pointer"
              >
                Fermer
              </button>

              <div className="flex items-center gap-2">
                {canCreateMission && selectedMissionDetail.status === 'en_cours' && (
                  <button
                    onClick={() => {
                      onUpdateMissionOrderStatus(selectedMissionDetail.id, 'cloture');
                      setSelectedMissionDetail({ ...selectedMissionDetail, status: 'cloture' });
                    }}
                    className="px-3 py-1.5 bg-stone-800 hover:bg-stone-900 text-white rounded text-xs font-bold transition cursor-pointer"
                  >
                    Marquer Clôturée
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => downloadMissionPDF(selectedMissionDetail, settings)}
                  className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded text-xs font-bold transition cursor-pointer flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => void downloadMissionDOCX(selectedMissionDetail, settings)}
                  className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded text-xs font-bold transition cursor-pointer flex items-center gap-1"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>DOCX</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const ord = selectedMissionDetail;
                    setSelectedMissionDetail(null);
                    setActivePrintMission(ord);
                  }}
                  className="px-4 py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded text-xs font-bold transition cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimer Ordre de Mission (A4)</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

          {/* Modal: New Mission Order */}
          {showNewMissionModal && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
              <div className="bg-white rounded-lg p-5 max-w-2xl w-full space-y-4 shadow-xl text-left border border-stone-200 my-8">
                
                <div className="flex justify-between items-center border-b border-stone-200 pb-2.5">
                  <div>
                    <h3 className="font-bold text-stone-950 text-xs uppercase tracking-wider">
                      Émission d'un Ordre de Mission Officiel
                    </h3>
                    <p className="text-[10px] text-stone-500">Réf : {reference}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewMissionModal(false)}
                    className="text-stone-400 hover:text-stone-700 text-xs font-bold cursor-pointer"
                    aria-label="Fermer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {missionBannerError && (
                  <div className="bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 text-xs text-rose-800 font-semibold">
                    {missionBannerError}
                  </div>
                )}

                <form onSubmit={handleSaveMission} className="space-y-3 text-xs">
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Client / Donneur d'Ordre :
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Société Madacom ou Particulier"
                        value={clientName}
                        onChange={e => setClientName(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Contact Client (Téléphone / Nom) :
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: 034 56 789 01 (M. Rakoto)"
                        value={clientContact}
                        onChange={e => setClientContact(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Lieu / Destination exacte :
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Site Solaire Vatofotsy, Antsirabe"
                        value={destination}
                        onChange={e => setDestination(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Adresse / Repère :
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Près de l'Hôtel des Thermes"
                        value={clientAddress}
                        onChange={e => setClientAddress(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Date de début :
                      </label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={e => setStartDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs font-mono"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Date de fin estimée :
                      </label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={e => setEndDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs font-mono"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                      Objet & Nature des Travaux d'Intervention :
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Ex: Installation et raccordement kit solaire 3kWp, pose de goulottes et tests de continuité réseau Cisco..."
                      value={objectOfMission}
                      onChange={e => setObjectOfMission(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs"
                      required
                    />
                  </div>

                  {/* Team Assignment */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-stone-100">
                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Chef de Mission / Responsable :
                      </label>
                      <select
                        value={leadTechnicianId}
                        onChange={e => setLeadTechnicianId(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs font-medium cursor-pointer"
                        required
                      >
                        <option value="">-- Choisir le responsable --</option>
                        {userAccounts.filter(u => u.active).map(u => (
                          <option key={u.id} value={u.id}>
                            {u.name} ({getRoleLabel(u.role)})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Membres accompagnateurs / Stagiaires :
                      </label>
                      <div className="max-h-28 overflow-y-auto border border-stone-200 rounded p-1.5 bg-stone-50 space-y-1 text-[11px]">
                        {userAccounts.filter(u => u.active && u.id !== leadTechnicianId).map(u => (
                          <label key={u.id} className="flex items-center gap-1.5 cursor-pointer hover:bg-stone-100 p-0.5 rounded">
                            <input
                              type="checkbox"
                              checked={selectedWorkerIds.includes(u.id)}
                              onChange={() => handleToggleWorker(u.id)}
                            />
                            <span>{u.name} <span className="text-[9px] text-stone-500">({getRoleLabel(u.role)})</span></span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Logistics */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-stone-100">
                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Transport :
                      </label>
                      <select
                        value={transportMode}
                        onChange={e => setTransportMode(e.target.value)}
                        className="w-full px-2 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs cursor-pointer"
                      >
                        <option value="Véhicule de service Krukov Tek">Véhicule de service</option>
                        <option value="Moto de société">Moto de société</option>
                        <option value="Transport public / Taxi-Brousse">Transport public</option>
                        <option value="À pied / Proximité atelier">À pied / Proximité</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Immatriculation véhicule :
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: 4521 TAB"
                        value={vehiclePlate}
                        onChange={e => setVehiclePlate(e.target.value)}
                        className="w-full px-2 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Frais alloués (Ariary) :
                      </label>
                      <input
                        type="number"
                        placeholder="Ex: 50000"
                        value={allocatedExpenses}
                        onChange={e => setAllocatedExpenses(e.target.value === '' ? '' : parseFloat(e.target.value) || 0)}
                        className="w-full px-2 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                      Outillages et Matériel de mesure emportés :
                    </label>
                    <input
                      type="text"
                      value={equipmentList}
                      onChange={e => setEquipmentList(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-xs"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-stone-200">
                    <button
                      type="button"
                      onClick={() => setShowNewMissionModal(false)}
                      className="px-3 py-1.5 border border-stone-200 rounded text-xs text-stone-600 hover:bg-stone-50 cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-4 py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded text-xs font-bold cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      {isSubmitting ? 'Génération...' : 'Valider & Imprimer A4'}
                    </button>
                  </div>

                </form>

              </div>
            </div>
          )}

      {/* SUBTAB 3: BADGES AGENTS */}
      {activeSubTab === 'badges' && (
        <div className="space-y-4">
          <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h3 className="font-bold text-stone-900 text-xs uppercase tracking-wider">
                Cartes & Badges d'Identification Professionnelle Normalisés ISO CR-80
              </h3>
              <p className="text-[10px] text-stone-500">
                Format carte de crédit compact (85.6 × 54 mm) ou tour de cou vertical (54 × 85.6 mm) avec QR Code sécurisé de pointage et fiche médicale d'urgence.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setBadgeFormat('horizontal');
                  setIsPrintingAllBadges(true);
                  setActivePrintBadgeUser(null);
                }}
                className="px-3 py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimer la Planche A4 ({userAccounts.filter(u => u.active).length} Badges)
              </button>
            </div>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {userAccounts.map(user => (
              <div key={user.id} className="bg-white border border-stone-200 rounded-xl p-3.5 shadow-xs space-y-3 flex flex-col justify-between hover:border-stone-400 transition">
                <div className="flex items-start gap-3">
                  {user.photoUrl ? (
                    <img 
                      src={user.photoUrl} 
                      alt={user.name} 
                      className="w-12 h-14 rounded-lg object-cover border border-[#541515] shrink-0" 
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-12 h-14 rounded-lg bg-stone-900 text-amber-400 flex flex-col items-center justify-center font-bold text-xs font-mono shrink-0 border border-stone-800">
                      <span>{user.name.split(' ').map(n => n[0]).slice(0, 2).join('')}</span>
                      <span className="text-[6px] text-stone-400 font-sans mt-0.5">PHOTO</span>
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <h4 className="font-bold text-stone-950 text-xs truncate">{user.name}</h4>
                      <span className={`w-2 h-2 rounded-full shrink-0 ${user.active ? 'bg-emerald-600' : 'bg-stone-300'}`} />
                    </div>
                    <span className="inline-block text-[9px] font-bold uppercase bg-stone-100 text-stone-800 px-1.5 py-0.5 rounded mt-0.5">
                      {getRoleLabel(user.role)}
                    </span>
                    <p className="text-[10px] text-stone-500 font-mono mt-0.5">Matricule : {user.matricule}</p>
                    {user.phone && <p className="text-[9px] text-stone-600 font-mono">Tél : {user.phone}</p>}
                  </div>
                </div>

                {/* Health, Emergency & Signature mini badges */}
                <div className="bg-stone-50 border border-stone-200/60 rounded-lg p-2 text-[9px] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-stone-500">Groupe Sanguin :</span>
                    <span className="font-bold text-rose-900 font-mono">{user.bloodGroup || 'Non renseigné'}</span>
                  </div>
                  {user.emergencyContactPhone && (
                    <div className="flex items-center justify-between text-rose-900 font-semibold">
                      <span>Urgence :</span>
                      <span className="font-mono">{user.emergencyContactPhone}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-0.5 border-t border-stone-200/60">
                    <span className="text-stone-500">Signature Électronique :</span>
                    {user.signatureDataUrl ? (
                      <span className="font-bold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        Signé ({user.signedDate || '2026'})
                      </span>
                    ) : (
                      <span className="font-bold text-amber-700">Non émargé</span>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-stone-100 space-y-1.5">
                  {/* Signature Button */}
                  <button
                    type="button"
                    onClick={() => setSignatureUser(user)}
                    className="w-full py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200/80 rounded-lg text-[10.5px] font-bold transition cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <PenTool className="w-3 h-3 text-blue-700" />
                    <span>{user.signatureDataUrl ? 'Modifier la Signature Numérique' : 'Signer Numériquement le Badge'}</span>
                  </button>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setBadgeFormat('vertical');
                        setActivePrintBadgeUser(user);
                        setIsPrintingAllBadges(false);
                      }}
                      className="flex-1 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-[10px] font-bold transition cursor-pointer border border-stone-200 text-center"
                    >
                      Tour de Cou
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBadgeFormat('horizontal');
                        setActivePrintBadgeUser(user);
                        setIsPrintingAllBadges(false);
                      }}
                      className="flex-1 py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-[10px] font-bold transition cursor-pointer shadow-xs flex items-center justify-center gap-1"
                    >
                      <QrCode className="w-3 h-3" />
                      Carte CR-80
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

        </div>
      )}

      {/* MODAL: DIGITAL CANVAS SIGNATURE FOR BADGES */}
      {signatureUser && (
        <DigitalSignatureModal
          user={signatureUser}
          onSave={handleSaveUserSignature}
          onClose={() => setSignatureUser(null)}
        />
      )}

    </div>
  );
}
