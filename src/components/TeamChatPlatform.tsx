import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  UserAccount,
  ChatMessage,
  ChatChannel,
  CompanySettings,
  Invoice,
  Quote,
  MissionOrder,
  SiteIncidentReport,
  DailyFieldReport,
  TimePunch,
  MonthlyWageConfig,
  WorkerSalaryPayment,
  DocumentRecord,
  WhatsAppConfig,
  WhatsAppMessageLog,
} from '../types';
import { captureDeviceGPS } from '../utils';
import { buildWhatsAppLink } from '../services/whatsappService';
import type { ActiveWebRTCCall } from '../hooks/useRealtimeComms';
import WhatsAppSyncHub from './WhatsAppSyncHub';
import { MALAGASY_OFFICIAL_SUGGESTIONS } from '../data/malagasySuggestions';
import TechnicalMemoModal from './TechnicalMemoModal';
import CreateTeamChannelModal from './CreateTeamChannelModal';
import SecurityInfoModal from './SecurityInfoModal';
import {
  MessageSquare,
  Send,
  Mic,
  MicOff,
  Paperclip,
  Phone,
  PhoneCall,
  PhoneOff,
  Video,
  VideoOff,
  FileText,
  Image as ImageIcon,
  MapPin,
  Play,
  Pause,
  Download,
  Search,
  Users,
  User,
  Check,
  CheckCheck,
  Volume2,
  VolumeX,
  X,
  FileCode,
  FileSpreadsheet,
  FileArchive,
  ExternalLink,
  ArrowLeft,
  BarChart3,
  History,
  Headphones,
  BookOpen,
  ChevronDown,
  Lock,
  Plus,
  AlertCircle,
} from 'lucide-react';

interface TeamChatPlatformProps {
  currentUser: UserAccount;
  userAccounts: UserAccount[];
  settings: CompanySettings;
  channels: ChatChannel[];
  messages: ChatMessage[];
  onlineUserIds: string[];
  wsStatus: 'disconnected' | 'connecting' | 'connected';
  initialChannelId?: string;
  activeCall: ActiveWebRTCCall | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  onCreateChannel: (channel: ChatChannel) => Promise<void>;
  onSendMessage: (msg: Partial<ChatMessage>) => Promise<void>;
  onStartCall: (
    type: 'audio' | 'video',
    channelId: string,
    participantName: string,
    participantRole: string,
    targetUserId?: string
  ) => void;
  onEndCall: () => void;
  onToggleMute: () => void;
  onToggleSpeaker: () => void;
  onToggleVideo: () => void;
  whatsappConfig?: WhatsAppConfig;
  whatsappLogs?: WhatsAppMessageLog[];
  onSaveWhatsAppConfig?: (cfg: WhatsAppConfig) => Promise<void>;
  onLogWhatsApp?: (payload: {
    recipientName: string;
    recipientPhone: string;
    category: WhatsAppMessageLog['category'];
    messagePreview: string;
    directLinkUrl: string;
  }) => Promise<void>;
  invoices?: Invoice[];
  quotes?: Quote[];
  missionOrders?: MissionOrder[];
  siteIncidents?: SiteIncidentReport[];
  dailyReports?: DailyFieldReport[];
  timePunches?: TimePunch[];
  wageConfigs?: MonthlyWageConfig[];
  salaryPayments?: WorkerSalaryPayment[];
  documents?: DocumentRecord[];
}

export default function TeamChatPlatform({
  currentUser,
  userAccounts,
  settings,
  channels,
  messages,
  onlineUserIds,
  wsStatus,
  initialChannelId,
  activeCall,
  localStream,
  remoteStream,
  onCreateChannel,
  onSendMessage,
  onStartCall,
  onEndCall,
  onToggleMute,
  onToggleSpeaker,
  onToggleVideo,
  whatsappConfig,
  whatsappLogs,
  onSaveWhatsAppConfig,
  onLogWhatsApp,
  invoices = [],
  quotes = [],
  missionOrders = [],
  siteIncidents = [],
  dailyReports = [],
  timePunches = [],
  wageConfigs = [],
  salaryPayments = [],
  documents = [],
}: TeamChatPlatformProps) {
  const [activeChannelId, setActiveChannelId] = useState<string>(initialChannelId || 'general');
  const [activeTab, setActiveTab] = useState<'channels' | 'direct' | 'calls'>(
    initialChannelId?.startsWith('dm_') ? 'direct' : 'channels'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [teamFilter, setTeamFilter] = useState<'all' | 'terrain' | 'atelier' | 'secretariat' | 'logistique'>('all');
  const [directRoleFilter, setDirectRoleFilter] = useState<'all' | 'technicien' | 'atelier' | 'direction' | 'secretariat'>('all');
  const [callsFilter, setCallsFilter] = useState<'all' | 'today' | 'channels' | 'direct'>('all');
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [showCreateChannelModal, setShowCreateChannelModal] = useState(false);
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [mobileView, setMobileView] = useState<'sidebar' | 'chat'>(initialChannelId ? 'chat' : 'sidebar');
  const [errorBanner, setErrorBanner] = useState<string>('');

  const [inputText, setInputText] = useState('');
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceDuration, setVoiceDuration] = useState(0);
  const voiceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const cancelRecordingRef = useRef(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploadingFile, setIsUploadingFile] = useState(false);

  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [showTechnicalMemos, setShowTechnicalMemos] = useState(false);
  const [showMalagasyDrawer, setShowMalagasyDrawer] = useState(false);
  const [selectedMalagasyCategory, setSelectedMalagasyCategory] = useState<string>(MALAGASY_OFFICIAL_SUGGESTIONS[0].id);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialChannelId) {
      setActiveChannelId(initialChannelId);
      if (initialChannelId.startsWith('dm_')) {
        setActiveTab('direct');
      }
      setMobileView('chat');
    }
  }, [initialChannelId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeChannelId]);

  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, activeCall]);

  useEffect(() => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, activeCall]);

  const getDMTargetUser = (channelId: string): UserAccount | null => {
    if (!channelId.startsWith('dm_')) return null;
    const parts = channelId.replace('dm_', '').split('_');
    const targetId = parts.find((id) => id !== currentUser.id) || parts[0];
    return userAccounts.find((u) => u.id === targetId) || null;
  };

  const getDMKey = (user1Id: string, user2Id: string) => {
    const sorted = [user1Id, user2Id].sort();
    return `dm_${sorted[0]}_${sorted[1]}`;
  };

  const activeChannel = channels.find((c) => c.id === activeChannelId);
  const activeDMUser = getDMTargetUser(activeChannelId);

  const currentChatTitle = activeChannel
    ? activeChannel.name
    : activeDMUser
    ? `${activeDMUser.name} (${activeDMUser.role})`
    : 'Conversation';

  const filteredMessages = messages.filter((m) => m.channelId === activeChannelId);

  const handleCreateNewChannel = async (newChannel: ChatChannel) => {
    setErrorBanner('');
    try {
      await onCreateChannel(newChannel);
      setActiveChannelId(newChannel.id);
      setActiveTab('channels');
      setMobileView('chat');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erreur création du salon.');
    }
  };

  const sendMessageSafe = async (msg: Partial<ChatMessage>) => {
    setErrorBanner('');
    try {
      await onSendMessage(msg);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Erreur lors de l'envoi du message.");
    }
  };

  const handleQuickInsertOrSend = async (text: string, sendImmediately = false) => {
    if (sendImmediately) {
      await sendMessageSafe({
        channelId: activeChannelId,
        type: 'text',
        text: text.trim(),
      });
      setShowMalagasyDrawer(false);
    } else {
      setInputText((prev) => (prev ? `${prev} ${text}` : text));
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    const text = inputText.trim();
    setInputText('');
    await sendMessageSafe({
      channelId: activeChannelId,
      type: 'text',
      text,
    });
  };

  const startVoiceRecording = async () => {
    setErrorBanner('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      cancelRecordingRef.current = false;
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (cancelRecordingRef.current || audioChunksRef.current.length === 0) return;
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64Audio = reader.result as string;
          const now = new Date();
          await sendMessageSafe({
            channelId: activeChannelId,
            type: 'voice',
            fileUrl: base64Audio,
            fileName: `Message_vocal_${now.toISOString().slice(0, 10)}.webm`,
            fileType: 'audio/webm',
            audioDuration: voiceDuration > 0 ? voiceDuration : 2,
            audioWaveform: Array.from({ length: 24 }, (_, idx) => 30 + ((idx * 17) % 60)),
          });
        };
      };

      mediaRecorder.start();
      setIsRecordingVoice(true);
      setVoiceDuration(0);
      voiceTimerRef.current = setInterval(() => {
        setVoiceDuration((prev) => prev + 1);
      }, 1000);
    } catch {
      setErrorBanner("Impossible d'accéder au microphone. Vérifiez les autorisations du navigateur.");
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && isRecordingVoice) {
      cancelRecordingRef.current = false;
      mediaRecorderRef.current.stop();
      setIsRecordingVoice(false);
      if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
    }
  };

  const cancelVoiceRecording = () => {
    if (mediaRecorderRef.current && isRecordingVoice) {
      cancelRecordingRef.current = true;
      mediaRecorderRef.current.stop();
      setIsRecordingVoice(false);
      if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
      audioChunksRef.current = [];
    }
  };

  const handleImageSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorBanner('Image trop volumineuse (max 5 Mo dans le chat). Utilisez Documents pour les gros fichiers.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      await sendMessageSafe({
        channelId: activeChannelId,
        type: 'image',
        fileUrl: reader.result as string,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
      });
      if (imageInputRef.current) imageInputRef.current.value = '';
    };
    reader.readAsDataURL(file);
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setErrorBanner('Fichier trop volumineux (max 8 Mo dans le chat).');
      return;
    }
    setIsUploadingFile(true);
    const reader = new FileReader();
    reader.onload = async () => {
      await sendMessageSafe({
        channelId: activeChannelId,
        type: 'file',
        fileUrl: reader.result as string,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type || 'application/octet-stream',
      });
      setIsUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsDataURL(file);
  };

  const handleSendLocation = async () => {
    setErrorBanner('');
    try {
      const position = await captureDeviceGPS();
      await sendMessageSafe({
        channelId: activeChannelId,
        type: 'location',
        location: {
          latitude: position.latitude,
          longitude: position.longitude,
          name: `${position.latitude.toFixed(5)}, ${position.longitude.toFixed(5)}`,
        },
      });
    } catch {
      setErrorBanner("Impossible d'acquérir les coordonnées GPS du chantier.");
    }
  };

  const handleToggleAudio = (msgId: string, audioUrl?: string) => {
    if (!audioUrl) return;
    if (playingAudioId === msgId) {
      audioPlayerRef.current?.pause();
      setPlayingAudioId(null);
    } else {
      audioPlayerRef.current?.pause();
      const audio = new Audio(audioUrl);
      audioPlayerRef.current = audio;
      audio.play().catch(() => {});
      setPlayingAudioId(msgId);
      audio.onended = () => setPlayingAudioId(null);
    }
  };

  const launchCall = (
    type: 'audio' | 'video',
    targetChannelId?: string,
    targetName?: string,
    targetRole?: string
  ) => {
    const chId = targetChannelId || activeChannelId;
    const ch = channels.find((c) => c.id === chId);
    const dm = getDMTargetUser(chId);
    const name = targetName || (ch ? ch.name : dm ? dm.name : 'Équipe');
    const role = targetRole || (ch ? "Salon d'équipe" : dm ? dm.role : 'VoIP');
    onStartCall(type, chId, name, role, dm?.id);
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  };

  const formatSeconds = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return h > 0 ? `${h}h ${m}m ${s}s` : `${m}:${s}`;
  };

  const callLogs = useMemo(() => {
    return messages
      .filter((m) => m.type === 'call_log' && m.callInfo)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [messages]);

  const totalCallSeconds = useMemo(
    () => callLogs.reduce((acc, c) => acc + (c.callInfo?.duration || 0), 0),
    [callLogs]
  );

  const averageCallSeconds = useMemo(
    () => (callLogs.length > 0 ? Math.round(totalCallSeconds / callLogs.length) : 0),
    [callLogs, totalCallSeconds]
  );

  const callFrequencyStats = useMemo(() => {
    const counts: Record<string, { id: string; name: string; count: number; duration: number; type: 'channel' | 'direct'; role?: string }> = {};
    callLogs.forEach((call) => {
      const ch = channels.find((c) => c.id === call.channelId);
      const dmUser = getDMTargetUser(call.channelId);
      const key = call.channelId;
      const name = ch ? ch.name : dmUser ? dmUser.name : call.senderName || 'Salon';
      const role = ch ? "Salon d'équipe" : dmUser ? dmUser.role : call.senderRole;
      if (!counts[key]) {
        counts[key] = { id: key, name, count: 0, duration: 0, type: ch ? 'channel' : 'direct', role };
      }
      counts[key].count += 1;
      counts[key].duration += call.callInfo?.duration || 0;
    });
    return Object.values(counts).sort((a, b) => b.count - a.count);
  }, [callLogs, channels]);

  const filteredCallLogs = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return callLogs.filter((call) => {
      const ch = channels.find((c) => c.id === call.channelId);
      const dmUser = getDMTargetUser(call.channelId);
      const title = ch ? ch.name : dmUser ? dmUser.name : call.senderName;
      const matchesSearch =
        title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        call.senderName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        call.date.includes(searchQuery);
      if (!matchesSearch) return false;
      if (callsFilter === 'today') return call.date === today;
      if (callsFilter === 'channels') return !call.channelId.startsWith('dm_');
      if (callsFilter === 'direct') return call.channelId.startsWith('dm_');
      return true;
    });
  }, [callLogs, searchQuery, callsFilter, channels]);

  const getFileIcon = (fileName?: string) => {
    if (!fileName) return <FileText className="w-6 h-6 text-stone-600" />;
    const ext = fileName.split('.').pop()?.toLowerCase();
    if (ext === 'pdf') return <FileText className="w-6 h-6 text-red-600" />;
    if (ext === 'zip' || ext === 'rar' || ext === '7z' || ext === 'tar') return <FileArchive className="w-6 h-6 text-amber-600" />;
    if (ext === 'xls' || ext === 'xlsx' || ext === 'csv') return <FileSpreadsheet className="w-6 h-6 text-emerald-600" />;
    if (ext === 'dwg' || ext === 'dxf' || ext === 'cad') return <FileCode className="w-6 h-6 text-blue-600" />;
    return <FileText className="w-6 h-6 text-stone-600" />;
  };

  return (
    <div className="flex h-[calc(100vh-8.5rem)] bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden relative">
      {/* Hidden audio element for remote WebRTC audio stream */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* LEFT SIDEBAR */}
      <div className={`w-full md:w-80 border-r border-stone-200 flex flex-col bg-stone-50 shrink-0 ${mobileView === 'chat' ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-3 bg-stone-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#541515] flex items-center justify-center font-bold text-sm text-white">
              KC
            </div>
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider">Krukov Coms</h2>
              <p className="text-[10px] text-stone-400 font-mono">
                {wsStatus === 'connected' ? 'Synchronisation temps réel active' : wsStatus === 'connecting' ? 'Connexion...' : 'Mode secours HTTP'}
              </p>
            </div>
          </div>
          <span
            className={`w-2.5 h-2.5 rounded-full ring-2 ring-stone-900 ${
              wsStatus === 'connected' ? 'bg-emerald-500' : wsStatus === 'connecting' ? 'bg-amber-400' : 'bg-rose-500'
            }`}
            title={wsStatus}
          />
        </div>

        {/* Tab Switcher */}
        <div className="p-2 border-b border-stone-200 flex gap-1 bg-white">
          <button
            type="button"
            onClick={() => setActiveTab('channels')}
            className={`flex-1 py-1.5 px-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'channels' ? 'bg-[#541515] text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Salons ({channels.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('direct')}
            className={`flex-1 py-1.5 px-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'direct' ? 'bg-[#541515] text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Directs ({userAccounts.filter((u) => u.id !== currentUser.id).length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('calls')}
            className={`flex-1 py-1.5 px-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'calls' ? 'bg-[#541515] text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>Appels ({callLogs.length})</span>
          </button>
        </div>

        {/* Search & Filters */}
        <div className="p-2 border-b border-stone-200/80 space-y-2 bg-stone-50">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-stone-400" />
            <input
              type="text"
              placeholder={
                activeTab === 'calls'
                  ? 'Filtrer les appels...'
                  : activeTab === 'direct'
                  ? 'Rechercher un collègue...'
                  : 'Rechercher un salon...'
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs focus:ring-1 focus:ring-[#541515] outline-none"
            />
          </div>

          {activeTab === 'channels' && (
            <div className="flex items-center justify-between gap-1 overflow-x-auto scrollbar-none pt-0.5">
              <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
                {[
                  { id: 'all', label: 'Tous' },
                  { id: 'terrain', label: 'Terrain' },
                  { id: 'atelier', label: 'Atelier' },
                  { id: 'secretariat', label: 'Direction' },
                  { id: 'logistique', label: 'Stock' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTeamFilter(tab.id as typeof teamFilter)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap transition cursor-pointer ${
                      teamFilter === tab.id ? 'bg-[#541515] text-white' : 'bg-stone-200/70 text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowCreateChannelModal(true)}
                className="p-1 text-[#541515] hover:bg-[#541515]/10 rounded-md transition cursor-pointer flex items-center gap-0.5 text-[10px] font-bold shrink-0"
                title="Créer un nouveau salon ou groupe privé"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Créer</span>
              </button>
            </div>
          )}

          {activeTab === 'direct' && (
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pt-0.5">
              {[
                { id: 'all', label: 'Tous' },
                { id: 'technicien', label: 'Techniciens' },
                { id: 'atelier', label: 'Atelier' },
                { id: 'direction', label: 'Direction' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDirectRoleFilter(tab.id as typeof directRoleFilter)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap transition cursor-pointer ${
                    directRoleFilter === tab.id ? 'bg-stone-900 text-white' : 'bg-stone-200/70 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Channels / Directs / Calls List */}
        <div className="flex-1 overflow-y-auto divide-y divide-stone-100">
          {activeTab === 'channels' && (
            <div className="p-2 space-y-1">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-2 block">
                Salons & Groupes d'Équipe
              </span>
              {channels
                .filter((c) => {
                  const matchQuery =
                    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    (c.description && c.description.toLowerCase().includes(searchQuery.toLowerCase()));
                  const matchTeam = teamFilter === 'all' || c.teamType === teamFilter;
                  return matchQuery && matchTeam;
                })
                .map((channel) => {
                  const channelMsgs = messages.filter((m) => m.channelId === channel.id);
                  const lastMsg = channelMsgs[channelMsgs.length - 1];
                  const isSelected = activeChannelId === channel.id;

                  return (
                    <button
                      key={channel.id}
                      type="button"
                      onClick={() => {
                        setActiveChannelId(channel.id);
                        setMobileView('chat');
                      }}
                      className={`w-full text-left p-2.5 rounded-xl transition flex items-start gap-2.5 cursor-pointer ${
                        isSelected
                          ? 'bg-[#541515]/10 border border-[#541515]/20 text-stone-950 font-bold'
                          : 'hover:bg-stone-100 text-stone-700'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                          isSelected
                            ? 'bg-[#541515] text-white'
                            : channel.isPrivate
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-stone-200 text-stone-700'
                        }`}
                      >
                        {channel.isPrivate ? <Lock className="w-3.5 h-3.5" /> : '#'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="text-xs font-bold truncate block">{channel.name}</span>
                            {channel.isPrivate && (
                              <span className="text-[9px] px-1 bg-amber-100 text-amber-800 rounded font-semibold shrink-0">
                                Privé
                              </span>
                            )}
                          </div>
                          {lastMsg && <span className="text-[9px] text-stone-400 font-mono shrink-0 ml-1">{lastMsg.time}</span>}
                        </div>
                        <p className="text-[11px] text-stone-500 truncate mt-0.5 font-normal">
                          {lastMsg
                            ? `${lastMsg.senderName.split(' ')[0]}: ${
                                lastMsg.type === 'call_log'
                                  ? 'Appel WebRTC'
                                  : lastMsg.type === 'voice'
                                  ? 'Note vocale'
                                  : lastMsg.type === 'file'
                                  ? lastMsg.fileName
                                  : lastMsg.text || 'Fichier'
                              }`
                            : channel.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
            </div>
          )}

          {activeTab === 'direct' && (
            <div className="p-2 space-y-1">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-2 block">
                Discussions Privées
              </span>
              {userAccounts
                .filter((u) => {
                  if (u.id === currentUser.id) return false;
                  const matchQuery =
                    u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    u.role.toLowerCase().includes(searchQuery.toLowerCase());
                  if (directRoleFilter === 'technicien')
                    return matchQuery && (u.role.toLowerCase().includes('tech') || u.role.toLowerCase().includes('terrain'));
                  if (directRoleFilter === 'atelier')
                    return matchQuery && (u.role.toLowerCase().includes('employ') || u.role.toLowerCase().includes('atelier'));
                  if (directRoleFilter === 'direction')
                    return matchQuery && (u.role.toLowerCase().includes('dir') || u.role.toLowerCase().includes('admin') || u.role.toLowerCase().includes('secr'));
                  return matchQuery;
                })
                .map((user) => {
                  const dmKey = getDMKey(currentUser.id, user.id);
                  const dmMsgs = messages.filter((m) => m.channelId === dmKey);
                  const lastMsg = dmMsgs[dmMsgs.length - 1];
                  const isSelected = activeChannelId === dmKey;
                  const isOnline = onlineUserIds.includes(user.id);

                  return (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => {
                        setActiveChannelId(dmKey);
                        setMobileView('chat');
                      }}
                      className={`w-full text-left p-2.5 rounded-xl transition flex items-center gap-2.5 cursor-pointer ${
                        isSelected
                          ? 'bg-[#541515]/10 border border-[#541515]/20 text-stone-950 font-bold'
                          : 'hover:bg-stone-100 text-stone-700'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <div className="w-8 h-8 rounded-full bg-stone-900 text-amber-400 font-bold text-xs flex items-center justify-center font-mono">
                          {user.name
                            .split(' ')
                            .map((n) => n[0])
                            .slice(0, 2)
                            .join('')}
                        </div>
                        <span
                          className={`w-2.5 h-2.5 rounded-full absolute bottom-0 right-0 border-2 border-white ${
                            isOnline ? 'bg-emerald-500' : 'bg-stone-400'
                          }`}
                          title={isOnline ? 'Connecté en direct' : 'Hors ligne'}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1 truncate">
                            <span className="text-xs font-bold truncate block">{user.name}</span>
                            <Lock className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                          </div>
                          {lastMsg && <span className="text-[9px] text-stone-400 font-mono shrink-0 ml-1">{lastMsg.time}</span>}
                        </div>
                        <p className="text-[10px] text-stone-500 truncate mt-0.5 font-normal">
                          {lastMsg
                            ? lastMsg.type === 'call_log'
                              ? 'Appel vocal WebRTC'
                              : lastMsg.type === 'voice'
                              ? 'Note vocale'
                              : lastMsg.text || lastMsg.fileName
                            : `${isOnline ? 'En ligne' : 'Hors ligne'} - ${user.role}`}
                        </p>
                      </div>
                    </button>
                  );
                })}
            </div>
          )}

          {activeTab === 'calls' && (
            <div className="p-2 space-y-1.5">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-2 block">
                Journal des Appels Récents
              </span>

              {filteredCallLogs.length === 0 ? (
                <div className="p-4 text-center text-stone-400 text-xs">Aucun appel WebRTC trouvé</div>
              ) : (
                filteredCallLogs.map((call) => {
                  const ch = channels.find((c) => c.id === call.channelId);
                  const dmUser = getDMTargetUser(call.channelId);
                  const targetTitle = ch ? ch.name : dmUser ? dmUser.name : call.senderName;

                  return (
                    <div
                      key={call.id}
                      className="p-2.5 rounded-xl bg-white border border-stone-200 hover:border-emerald-500 transition flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                          <PhoneCall className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-stone-900 block truncate">{targetTitle}</span>
                          <span className="text-[10px] text-stone-500 font-mono block">
                            {call.date} - {call.time} ({formatSeconds(call.callInfo?.duration || 0)})
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => launchCall('audio', call.channelId, targetTitle)}
                        className="p-1.5 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white rounded-lg transition cursor-pointer"
                        title="Rappeler en WebRTC"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        <div className="p-3 border-t border-stone-200 bg-white flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-full bg-stone-900 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
              {currentUser.name
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')}
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-stone-900 block truncate">{currentUser.name}</span>
              <span className="text-[9px] text-emerald-700 font-bold uppercase block">
                {wsStatus === 'connected' ? 'Connecté temps réel' : 'Hors ligne'}
              </span>
            </div>
          </div>
          <span className="text-[10px] font-mono text-stone-400">{currentUser.matricule}</span>
        </div>
      </div>

      {/* RIGHT MAIN AREA */}
      <div className={`flex-1 flex flex-col bg-stone-50/50 ${mobileView === 'sidebar' ? 'hidden md:flex' : 'flex'}`}>
        {activeTab === 'calls' ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-2xl border border-stone-200">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileView('sidebar')}
                  className="md:hidden p-1.5 text-stone-600 hover:bg-stone-100 rounded-lg shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <PhoneCall className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-stone-950 tracking-tight flex items-center gap-2">
                    <span>Historique des Appels Vocaux WebRTC</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono font-bold">
                      Peer-to-Peer
                    </span>
                  </h2>
                  <p className="text-xs text-stone-500">
                    Journal des communications vocales et fréquence des échanges par salon et collaborateur
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => launchCall('audio', 'terrain', 'Équipe Terrain')}
                className="px-3 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Appel Équipe Terrain</span>
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-white p-4 rounded-2xl border border-stone-200">
                <span className="text-[11px] font-bold text-stone-500 block uppercase tracking-wider">Appels Passés</span>
                <p className="text-2xl font-black text-stone-950 font-mono mt-1">{callLogs.length}</p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-stone-200">
                <span className="text-[11px] font-bold text-stone-500 block uppercase tracking-wider">Temps Cumulé</span>
                <p className="text-2xl font-black text-emerald-800 font-mono mt-1">{formatSeconds(totalCallSeconds)}</p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-stone-200">
                <span className="text-[11px] font-bold text-stone-500 block uppercase tracking-wider">Durée Moyenne</span>
                <p className="text-2xl font-black text-stone-950 font-mono mt-1">{formatSeconds(averageCallSeconds)}</p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-stone-200">
                <span className="text-[11px] font-bold text-stone-500 block uppercase tracking-wider">Audio Codec</span>
                <p className="text-sm font-black text-emerald-700 font-mono mt-1">Opus WebRTC</p>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-stone-200 space-y-4">
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-emerald-700" />
                  <h3 className="text-sm font-black text-stone-950">Fréquence des Échanges Vocaux par Salon / Équipier</h3>
                </div>
                <span className="text-xs text-stone-400 font-mono">{callFrequencyStats.length} destinations</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {callFrequencyStats.map((stat, idx) => {
                  const percent = totalCallSeconds > 0 ? Math.round((stat.duration / totalCallSeconds) * 100) : 0;
                  return (
                    <div key={idx} className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/80 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-emerald-600" />
                          <span className="text-xs font-bold text-stone-900 truncate block">{stat.name}</span>
                          <span className="text-[10px] text-stone-500">({stat.role || stat.type})</span>
                        </div>
                        <span className="text-xs font-bold font-mono text-stone-800">
                          {stat.count} appel{stat.count > 1 ? 's' : ''}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-stone-200 h-2 rounded-full overflow-hidden">
                          <div className="bg-emerald-600 h-full rounded-full" style={{ width: `${Math.max(8, percent)}%` }} />
                        </div>
                        <span className="text-[10px] font-mono text-stone-500 shrink-0 font-bold">
                          {formatSeconds(stat.duration)} ({percent}%)
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => launchCall('audio', stat.id, stat.name, stat.role)}
                          className="px-2.5 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-[11px] font-bold rounded-lg transition flex items-center gap-1 cursor-pointer"
                        >
                          <Phone className="w-3 h-3" />
                          <span>Appeler en WebRTC</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
              <div className="p-4 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-stone-700" />
                  <h3 className="text-sm font-black text-stone-950">Journal Détaillé des Communications WebRTC</h3>
                </div>

                <div className="flex items-center gap-1 overflow-x-auto">
                  {(['all', 'today', 'channels', 'direct'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setCallsFilter(f)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                        callsFilter === f ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      {f === 'all' && 'Tous les appels'}
                      {f === 'today' && "Aujourd'hui"}
                      {f === 'channels' && 'Salons'}
                      {f === 'direct' && 'Collaborateurs'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-stone-100">
                {filteredCallLogs.length === 0 ? (
                  <div className="p-8 text-center text-stone-400 text-xs">Aucun appel enregistré pour ces critères.</div>
                ) : (
                  filteredCallLogs.map((call) => {
                    const ch = channels.find((c) => c.id === call.channelId);
                    const dmUser = getDMTargetUser(call.channelId);
                    const title = ch ? ch.name : dmUser ? dmUser.name : call.senderName;
                    const role = ch ? "Salon vocal d'équipe" : dmUser ? dmUser.role : call.senderRole;

                    return (
                      <div key={call.id} className="p-4 hover:bg-stone-50/80 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                            <Headphones className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-stone-950">{title}</span>
                              <span className="text-[10px] px-2 py-0.5 rounded bg-stone-100 text-stone-600 font-mono">
                                {call.callInfo?.type === 'video' ? 'Visio WebRTC' : 'Audio WebRTC'}
                              </span>
                            </div>
                            <span className="text-[11px] text-stone-500 block">
                              {role} - Initié par {call.senderName}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4">
                          <div className="text-left sm:text-right">
                            <span className="text-xs font-black font-mono text-emerald-800 block">
                              {formatSeconds(call.callInfo?.duration || 0)}
                            </span>
                            <span className="text-[10px] text-stone-400 font-mono">
                              {call.date} à {call.time}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => launchCall(call.callInfo?.type || 'audio', call.channelId, title, role)}
                              className="p-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Rappeler</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveChannelId(call.channelId);
                                setActiveTab(call.channelId.startsWith('dm_') ? 'direct' : 'channels');
                              }}
                              className="p-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-bold transition cursor-pointer"
                              title="Ouvrir le salon"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <div className="p-3 bg-white border-b border-stone-200 flex items-center justify-between">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileView('sidebar')}
                  className="md:hidden p-1.5 text-stone-600 hover:bg-stone-100 rounded-lg shrink-0 flex items-center gap-1 text-xs font-bold cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 text-stone-700" />
                </button>
                <div className="w-9 h-9 rounded-xl bg-stone-900 text-amber-400 flex items-center justify-center font-bold text-sm shrink-0">
                  {activeChannel ? (activeChannel.isPrivate ? <Lock className="w-4 h-4 text-amber-300" /> : '#') : activeDMUser ? activeDMUser.name[0] : '@'}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-stone-950 truncate">{currentChatTitle}</h3>
                    <button
                      type="button"
                      onClick={() => setShowSecurityModal(true)}
                      className="px-2 py-0.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 rounded-md text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0 transition"
                    >
                      <Lock className="w-3 h-3 text-emerald-600" />
                      <span className="hidden sm:inline">Sécurisé</span>
                    </button>
                  </div>
                  <p className="text-[10px] text-stone-500 truncate">
                    {activeChannel
                      ? activeChannel.description
                      : activeDMUser
                      ? `Matricule: ${activeDMUser.matricule} - Tél: ${activeDMUser.phone || 'Non renseigné'}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowTechnicalMemos(true)}
                  className="p-2 text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg transition cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                >
                  <BookOpen className="w-4 h-4 text-amber-800" />
                  <span className="hidden md:inline">Mémos Techniques</span>
                </button>

                {activeDMUser && activeDMUser.phone && (
                  <a
                    href={buildWhatsAppLink(
                      activeDMUser.phone,
                      `Bonjour ${activeDMUser.name}, message depuis la plateforme Krukov Tek.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition flex items-center gap-1 text-xs font-bold"
                  >
                    <MessageSquare className="w-4 h-4 text-emerald-600" />
                    <span className="hidden md:inline">WhatsApp Direct</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => setShowWhatsAppModal(true)}
                  className="p-2 text-emerald-700 hover:text-emerald-950 hover:bg-emerald-50 rounded-lg transition cursor-pointer flex items-center gap-1 text-xs font-semibold"
                >
                  <MessageSquare className="w-4 h-4 text-emerald-600" />
                  <span className="hidden sm:inline">WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={() => launchCall('audio')}
                  disabled={!!activeCall}
                  className="p-2 text-stone-700 hover:text-stone-950 hover:bg-stone-100 disabled:opacity-50 rounded-lg transition cursor-pointer flex items-center gap-1 text-xs font-semibold"
                >
                  <Phone className="w-4 h-4 text-emerald-700" />
                  <span className="hidden sm:inline">Appel Vocal</span>
                </button>
                <button
                  type="button"
                  onClick={() => launchCall('video')}
                  disabled={!!activeCall}
                  className="p-2 text-stone-700 hover:text-stone-950 hover:bg-stone-100 disabled:opacity-50 rounded-lg transition cursor-pointer flex items-center gap-1 text-xs font-semibold"
                >
                  <Video className="w-4 h-4 text-blue-700" />
                  <span className="hidden sm:inline">Visio</span>
                </button>
              </div>
            </div>

            {errorBanner && (
              <div className="bg-rose-50 border-b border-rose-200 px-4 py-2 flex items-center justify-between text-xs text-rose-900">
                <span className="flex items-center gap-1.5 font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {errorBanner}
                </span>
                <button type="button" onClick={() => setErrorBanner('')} className="p-1 cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {isUploadingFile && (
              <div className="bg-blue-50 border-b border-blue-200 px-4 py-2 flex items-center justify-between text-xs text-blue-900">
                <span>Envoi du document en cours...</span>
              </div>
            )}

            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {filteredMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-stone-400 space-y-2">
                  <MessageSquare className="w-10 h-10 text-stone-300" />
                  <p className="text-xs font-bold text-stone-600">Aucun message dans cette conversation</p>
                  <p className="text-[11px] text-stone-400 max-w-sm">
                    Envoyez un message texte, une note vocale, lancez un appel WebRTC ou partagez une pièce jointe.
                  </p>
                </div>
              ) : (
                filteredMessages.map((msg) => {
                  const isMine = msg.senderId === currentUser.id;
                  return (
                    <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} max-w-full`}>
                      {!isMine && activeChannel && (
                        <span className="text-[10px] font-bold text-stone-600 mb-0.5 ml-1">
                          {msg.senderName} ({msg.senderRole})
                        </span>
                      )}

                      <div
                        className={`rounded-2xl p-3 max-w-[85%] sm:max-w-md ${
                          msg.type === 'call_log'
                            ? 'bg-emerald-950 text-white w-full sm:max-w-md border border-emerald-800'
                            : isMine
                            ? 'bg-[#541515] text-white rounded-br-none'
                            : 'bg-white border border-stone-200 text-stone-900 rounded-bl-none'
                        }`}
                      >
                        {msg.type === 'call_log' && (
                          <div className="flex items-center justify-between gap-3 py-1">
                            <div className="flex items-center gap-2.5">
                              <div className="p-2 rounded-xl bg-emerald-800/60 text-emerald-300">
                                <PhoneCall className="w-4 h-4" />
                              </div>
                              <div>
                                <span className="text-xs font-bold block text-white">
                                  Appel {msg.callInfo?.type === 'video' ? 'Vidéo' : 'Audio'} WebRTC ({formatSeconds(msg.callInfo?.duration || 0)})
                                </span>
                                <span className="text-[10px] text-emerald-400 font-mono">
                                  Statut: {msg.callInfo?.status || 'abouti'}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => launchCall(msg.callInfo?.type || 'audio')}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                            >
                              Rappeler
                            </button>
                          </div>
                        )}

                        {msg.type === 'text' && (
                          <p className="text-xs font-normal whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                        )}

                        {msg.type === 'voice' && (
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handleToggleAudio(msg.id, msg.fileUrl)}
                              className={`w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer shrink-0 ${
                                isMine ? 'bg-white text-[#541515]' : 'bg-[#541515] text-white'
                              }`}
                            >
                              {playingAudioId === msg.id ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                            </button>
                            <div className="flex items-center gap-0.5 flex-1 h-6">
                              {(msg.audioWaveform || [40, 60, 30, 80, 50, 90, 30, 70, 40, 60]).map((h, i) => (
                                <div
                                  key={i}
                                  className={`w-1 rounded-full ${isMine ? 'bg-white/80' : 'bg-[#541515]/70'}`}
                                  style={{ height: `${Math.max(6, (h / 100) * 22)}px` }}
                                />
                              ))}
                            </div>
                            <span className={`text-[10px] font-mono font-bold shrink-0 ${isMine ? 'text-white/90' : 'text-stone-600'}`}>
                              {formatSeconds(msg.audioDuration || 0)}
                            </span>
                          </div>
                        )}

                        {msg.type === 'file' && (
                          <div className={`flex items-center gap-3 p-2 rounded-xl ${isMine ? 'bg-white/10' : 'bg-stone-50 border border-stone-200'}`}>
                            <div className="p-2 rounded-lg bg-white shrink-0">{getFileIcon(msg.fileName)}</div>
                            <div className="min-w-0 flex-1">
                              <p className={`text-xs font-bold truncate ${isMine ? 'text-white' : 'text-stone-950'}`}>{msg.fileName}</p>
                              <p className={`text-[10px] ${isMine ? 'text-stone-200' : 'text-stone-500'}`}>
                                {formatFileSize(msg.fileSize)} - Document
                              </p>
                            </div>
                            {msg.fileUrl && (
                              <a
                                href={msg.fileUrl}
                                download={msg.fileName || 'document'}
                                className={`p-2 rounded-lg transition shrink-0 ${
                                  isMine ? 'bg-white/20 hover:bg-white/30 text-white' : 'bg-stone-200 hover:bg-stone-300 text-stone-800'
                                }`}
                              >
                                <Download className="w-4 h-4" />
                              </a>
                            )}
                          </div>
                        )}

                        {msg.type === 'image' && msg.fileUrl && (
                          <div className="space-y-1.5">
                            <div
                              onClick={() => setPreviewImage(msg.fileUrl || null)}
                              className="relative rounded-xl overflow-hidden cursor-pointer max-h-60 bg-stone-900"
                            >
                              <img src={msg.fileUrl} alt={msg.fileName || 'Image partagée'} className="w-full h-auto object-cover" />
                            </div>
                            {msg.fileName && (
                              <p className={`text-[10px] truncate ${isMine ? 'text-stone-200' : 'text-stone-500'}`}>{msg.fileName}</p>
                            )}
                          </div>
                        )}

                        {msg.type === 'location' && msg.location && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 text-xs font-bold">
                              <MapPin className="w-4 h-4 text-emerald-400" />
                              <span>Position Chantier Partagée</span>
                            </div>
                            <div className="bg-white/10 p-2 rounded-lg text-[11px] font-mono">
                              <p>{msg.location.name || 'Coordonnées GPS'}</p>
                              <p className="opacity-70 mt-0.5">
                                GPS: {msg.location.latitude.toFixed(5)}, {msg.location.longitude.toFixed(5)}
                              </p>
                            </div>
                            <a
                              href={`https://maps.google.com/?q=${msg.location.latitude},${msg.location.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 hover:underline"
                            >
                              <span>Ouvrir dans Google Maps</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        )}

                        <div
                          className={`flex items-center justify-end gap-1 mt-1 text-[9px] ${
                            msg.type === 'call_log' ? 'text-emerald-400' : isMine ? 'text-white/70' : 'text-stone-400'
                          }`}
                        >
                          <span className="font-mono">{msg.time}</span>
                          {isMine &&
                            (msg.status === 'read' ? (
                              <CheckCheck className="w-3 h-3 text-emerald-400" />
                            ) : msg.status === 'delivered' ? (
                              <CheckCheck className="w-3 h-3 text-stone-300" />
                            ) : (
                              <Check className="w-3 h-3 text-stone-400" />
                            ))}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Bottom Input Area */}
            <div className="p-3 bg-white border-t border-stone-200 space-y-2">
              {showMalagasyDrawer && (
                <div className="p-3 bg-emerald-950 text-white rounded-2xl border border-emerald-800 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-emerald-900 pb-2">
                    <div>
                      <span className="text-xs font-black tracking-tight text-emerald-300 block">
                        MG - Soso-kevitra hafatra amin'ny teny Malagasy Ôfisialy
                      </span>
                      <span className="text-[10px] text-emerald-400/80">
                        Tsindrio mivantana raha handefa, na ampidiro anaty hafatra
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowMalagasyDrawer(false)}
                      className="p-1 text-emerald-400 hover:text-white rounded-lg transition cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1">
                    {MALAGASY_OFFICIAL_SUGGESTIONS.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedMalagasyCategory(cat.id)}
                        className={`px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                          selectedMalagasyCategory === cat.id
                            ? 'bg-emerald-600 text-white'
                            : 'bg-emerald-900/70 text-emerald-300 hover:bg-emerald-800'
                        }`}
                      >
                        {cat.categoryName}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                    {MALAGASY_OFFICIAL_SUGGESTIONS.find((c) => c.id === selectedMalagasyCategory)?.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-2 rounded-xl bg-emerald-900/60 hover:bg-emerald-800/80 border border-emerald-700/60 transition flex flex-col justify-between gap-1.5"
                      >
                        <div>
                          <p className="text-xs font-bold text-white leading-snug">{item.malagasy}</p>
                          <p className="text-[10px] text-emerald-300/80 italic mt-0.5">{item.frenchTranslation}</p>
                        </div>
                        <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-emerald-800/50">
                          <button
                            type="button"
                            onClick={() => handleQuickInsertOrSend(item.malagasy, false)}
                            className="px-2 py-0.5 bg-emerald-800 hover:bg-emerald-700 text-emerald-200 rounded-lg text-[10px] font-bold transition cursor-pointer"
                          >
                            Insérer
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuickInsertOrSend(item.malagasy, true)}
                            className="px-2.5 py-0.5 bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-black rounded-lg text-[10px] transition cursor-pointer"
                          >
                            Envoyer
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 overflow-x-auto scrollbar-none pb-0.5">
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowMalagasyDrawer((prev) => !prev)}
                    className={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shrink-0 ${
                      showMalagasyDrawer
                        ? 'bg-emerald-800 text-white'
                        : 'bg-emerald-50 text-emerald-950 hover:bg-emerald-100 border border-emerald-300'
                    }`}
                  >
                    <span>Malagasy Ôfisialy</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMalagasyDrawer ? 'rotate-180' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowTechnicalMemos(true)}
                    className="px-3 py-1 rounded-xl text-xs font-bold bg-amber-50 text-amber-950 hover:bg-amber-100 border border-amber-300 transition flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-amber-800" />
                    <span>Fiches Mémos & Pannes</span>
                  </button>
                </div>

                <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
                  {[
                    { label: 'Tonga soa aman-tsara', text: 'Tonga soa aman-tsara eny an-toerana ny ekipa, manomboka ny asa izao.' },
                    { label: 'Vita ny asa', text: 'Vita soa aman-tsara ny fametrahana ny fitaovana sy ny fanaraha-maso rehetra.' },
                    { label: 'Fahasimbana solar', text: "Misy fahasimbana hita amin'ny panneau solaire / batterie, ilaina ny fanoloana." },
                    { label: 'Tapaka Wi-Fi/CPE', text: 'Tapaka ny fifandraisana réseau sy Wi-Fi, eo am-pandinihana ny CPE izahay.' },
                    { label: 'Mila fitaovana atelier', text: "Mila kojakoja sy fitaovana fanampiny avy any amin'ny atelier (tariby, disjoncteur)." },
                  ].map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleQuickInsertOrSend(preset.text, true)}
                      className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200 rounded-xl text-[11px] font-semibold whitespace-nowrap transition cursor-pointer shrink-0"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {isRecordingVoice ? (
                <div className="flex items-center justify-between bg-red-50 border border-red-200 p-3 rounded-2xl">
                  <div className="flex items-center gap-3">
                    <span className="w-3 h-3 rounded-full bg-red-600" />
                    <span className="text-xs font-bold text-red-900 font-mono">
                      Enregistrement vocal en cours : {formatSeconds(voiceDuration)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={cancelVoiceRecording}
                      className="p-2 text-stone-600 hover:text-red-700 text-xs font-bold cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={stopVoiceRecording}
                      className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Envoyer la note vocale</span>
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSendMessage} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileSelected}
                      className="hidden"
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.zip,.rar,.dwg"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="p-2 text-stone-500 hover:text-stone-800 hover:bg-stone-100 rounded-xl transition cursor-pointer"
                      title="Joindre un document"
                    >
                      <Paperclip className="w-5 h-5" />
                    </button>

                    <input
                      type="file"
                      ref={imageInputRef}
                      onChange={handleImageSelected}
                      className="hidden"
                      accept="image/*"
                    />
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="p-2 text-stone-500 hover:text-stone-800 hover:bg-stone-100 rounded-xl transition cursor-pointer"
                      title="Partager une photo"
                    >
                      <ImageIcon className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      onClick={handleSendLocation}
                      className="p-2 text-stone-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-xl transition cursor-pointer"
                      title="Partager ma position GPS"
                    >
                      <MapPin className="w-5 h-5" />
                    </button>

                    <input
                      type="text"
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      placeholder={`Écrire à ${currentChatTitle}...`}
                      className="flex-1 px-4 py-2 bg-stone-100 border border-stone-200 rounded-xl text-xs focus:ring-2 focus:ring-[#541515] focus:bg-white outline-none"
                    />

                    <button
                      type="button"
                      onClick={startVoiceRecording}
                      className="p-2 text-stone-500 hover:text-[#541515] hover:bg-stone-100 rounded-xl transition cursor-pointer"
                      title="Enregistrer un message vocal"
                    >
                      <Mic className="w-5 h-5" />
                    </button>

                    <button
                      type="submit"
                      disabled={!inputText.trim()}
                      className="px-4 py-2 bg-[#541515] hover:bg-[#3d0f0f] disabled:bg-stone-300 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Envoyer</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </>
        )}
      </div>

      {/* LIVE WEBRTC CALL OVERLAY */}
      {activeCall && (
        <div className="fixed inset-0 z-50 bg-stone-950/95 flex flex-col justify-between p-6 text-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className={`w-3 h-3 rounded-full ${activeCall.status === 'connected' ? 'bg-emerald-500' : 'bg-amber-400'}`} />
              <span className="text-xs font-mono text-emerald-400">
                {activeCall.type === 'video' ? 'Visioconférence WebRTC' : 'Appel Vocal WebRTC'}
              </span>
            </div>

            <div className="text-center">
              <h3 className="text-lg font-bold text-white">{activeCall.participantName}</h3>
              <p className="text-xs text-stone-400">{activeCall.participantRole}</p>
            </div>

            <div className="font-mono text-sm text-emerald-400 font-bold">
              {activeCall.status === 'connected' ? formatSeconds(activeCall.duration) : activeCall.status.toUpperCase()}
            </div>
          </div>

          <div className="my-auto flex flex-col items-center justify-center space-y-4">
            {activeCall.type === 'video' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-4xl">
                <div className="aspect-video bg-stone-900 rounded-2xl overflow-hidden border border-stone-800 relative">
                  <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
                  <span className="absolute bottom-3 left-3 bg-stone-900/80 px-2 py-1 rounded text-[10px] font-mono text-white">
                    {activeCall.participantName}
                  </span>
                </div>
                <div className="aspect-video bg-stone-900 rounded-2xl overflow-hidden border border-stone-800 relative">
                  <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                  <span className="absolute bottom-3 left-3 bg-stone-900/80 px-2 py-1 rounded text-[10px] font-mono text-white">
                    Caméra locale ({currentUser.name})
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center space-y-4">
                <div className="w-28 h-28 rounded-full bg-stone-900 border-2 border-emerald-500/60 flex items-center justify-center">
                  <Headphones className="w-12 h-12 text-emerald-400" />
                </div>
                <p className="text-xs text-stone-300 font-mono text-center max-w-sm">
                  {activeCall.statusDetail || 'Communication WebRTC en cours'}
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-center gap-6 pb-6">
            <button
              type="button"
              onClick={onToggleMute}
              className={`p-4 rounded-full transition cursor-pointer ${
                activeCall.isMuted ? 'bg-red-600 text-white' : 'bg-stone-800 hover:bg-stone-700 text-white'
              }`}
              title={activeCall.isMuted ? 'Réactiver Micro' : 'Couper Micro'}
            >
              {activeCall.isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={onToggleSpeaker}
              className={`p-4 rounded-full transition cursor-pointer ${
                activeCall.isSpeakerOn ? 'bg-emerald-700 text-white' : 'bg-stone-800 text-stone-300'
              }`}
              title={activeCall.isSpeakerOn ? 'Haut-parleur actif' : 'Écouteur'}
            >
              {activeCall.isSpeakerOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>

            {activeCall.type === 'video' && (
              <button
                type="button"
                onClick={onToggleVideo}
                className={`p-4 rounded-full transition cursor-pointer ${
                  !activeCall.isVideoEnabled ? 'bg-red-600 text-white' : 'bg-stone-800 hover:bg-stone-700 text-white'
                }`}
                title="Activer/Désactiver Caméra"
              >
                {activeCall.isVideoEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </button>
            )}

            <button
              type="button"
              onClick={onEndCall}
              className="p-5 bg-red-600 hover:bg-red-700 text-white rounded-full transition cursor-pointer shadow-lg"
              title="Raccrocher"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
          </div>
        </div>
      )}

      {/* IMAGE PREVIEW MODAL */}
      {previewImage && (
        <div className="fixed inset-0 z-50 bg-stone-950/90 flex items-center justify-center p-4" onClick={() => setPreviewImage(null)}>
          <div className="relative max-w-4xl max-h-[90vh]">
            <img src={previewImage} alt="Aperçu" className="max-h-[85vh] rounded-lg object-contain" />
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute top-2 right-2 p-2 bg-stone-900/80 text-white rounded-full hover:bg-stone-900 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* WHATSAPP GATEWAY MODAL */}
      {showWhatsAppModal && (
        <div className="fixed inset-0 z-50 bg-stone-950/70 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="relative w-full max-w-5xl my-auto">
            <WhatsAppSyncHub
              userAccounts={userAccounts}
              settings={settings}
              currentUser={currentUser}
              invoices={invoices}
              quotes={quotes}
              missionOrders={missionOrders}
              siteIncidents={siteIncidents}
              dailyReports={dailyReports}
              timePunches={timePunches}
              wageConfigs={wageConfigs}
              salaryPayments={salaryPayments}
              documents={documents}
              whatsappConfig={whatsappConfig}
              whatsappLogs={whatsappLogs}
              onSaveConfig={onSaveWhatsAppConfig}
              onLogMessage={onLogWhatsApp}
              onClose={() => setShowWhatsAppModal(false)}
            />
          </div>
        </div>
      )}

      {showTechnicalMemos && (
        <TechnicalMemoModal
          onClose={() => setShowTechnicalMemos(false)}
          onInsertToChat={(text) => handleQuickInsertOrSend(text, true)}
        />
      )}

      {showCreateChannelModal && (
        <CreateTeamChannelModal
          userAccounts={userAccounts}
          currentUser={currentUser}
          onClose={() => setShowCreateChannelModal(false)}
          onCreateChannel={handleCreateNewChannel}
        />
      )}

      {showSecurityModal && (
        <SecurityInfoModal
          channelTitle={currentChatTitle}
          channelId={activeChannelId}
          isPrivate={activeChannelId.startsWith('dm_') || (activeChannel?.isPrivate ?? false)}
          onClose={() => setShowSecurityModal(false)}
        />
      )}
    </div>
  );
}
