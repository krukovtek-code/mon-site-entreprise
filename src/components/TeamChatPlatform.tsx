import React, { useState, useEffect, useRef } from 'react';
import { UserAccount, ChatMessage, ChatChannel, CompanySettings } from '../types';
import { captureDeviceGPS } from '../utils';
import { openWhatsAppDirect } from '../services/whatsappService';
import WhatsAppSyncHub from './WhatsAppSyncHub';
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
  Trash2, 
  Search, 
  Users, 
  User, 
  Check, 
  CheckCheck, 
  Clock, 
  Volume2, 
  VolumeX, 
  X, 
  FileCode,
  FileSpreadsheet,
  FileArchive,
  Radio,
  Sparkles,
  Info,
  ExternalLink
} from 'lucide-react';

interface TeamChatPlatformProps {
  currentUser: UserAccount;
  userAccounts: UserAccount[];
  settings: CompanySettings;
}

const DEFAULT_CHANNELS: ChatChannel[] = [
  {
    id: 'general',
    name: 'Général Krukov Tek',
    description: 'Canal principal pour les annonces, consignes et communications globales de l\'entreprise',
    isDirectMessage: false
  },
  {
    id: 'terrain',
    name: 'Équipe Terrain & Chantiers Solaires',
    description: 'Coordination des installations solaires, câblages industriels et interventions sur site',
    isDirectMessage: false
  },
  {
    id: 'atelier',
    name: 'Atelier & Réparations Électroniques',
    description: 'Maintenance des cartes électroniques, onduleurs, batteries et outillage technique',
    isDirectMessage: false
  },
  {
    id: 'commandes_besoins',
    name: 'Achats, Logistique & Besoins Chantiers',
    description: 'Demandes urgentes de matériel, pièces détachées et validation logistique',
    isDirectMessage: false
  }
];

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-init-1',
    channelId: 'general',
    senderId: 'admin-1',
    senderName: 'TSINJO Anderson',
    senderRole: 'Directeur Général',
    timestamp: new Date(Date.now() - 3600000 * 5).toISOString(),
    date: new Date().toISOString().split('T')[0],
    time: '08:30',
    type: 'text',
    text: 'Bonjour à toute l\'équipe. Pour les chantiers de la semaine, merci de bien valider vos pointages et de joindre les fiches de suivi quotidien.',
    status: 'read'
  },
  {
    id: 'msg-init-2',
    channelId: 'terrain',
    senderId: 'tech-1',
    senderName: 'RAKOTO Jean',
    senderRole: 'Chef d\'Équipe Terrain',
    timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
    date: new Date().toISOString().split('T')[0],
    time: '10:15',
    type: 'text',
    text: 'Arrivée sur le site solaire Antsirabe Nord. Test des panneaux photovoltaïques et du banc de batteries 48V en cours.',
    status: 'read'
  }
];

export default function TeamChatPlatform({
  currentUser,
  userAccounts,
  settings
}: TeamChatPlatformProps) {
  // Active Channel or Direct Message ID
  const [activeChannelId, setActiveChannelId] = useState<string>('general');
  const [activeTab, setActiveTab] = useState<'channels' | 'direct'>('channels');
  const [searchQuery, setSearchQuery] = useState('');
  const [showWhatsAppModal, setShowWhatsAppModal] = useState<boolean>(false);

  // Messages Store (Persisted in localStorage)
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem('krukov_team_chat_messages_v2');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error(e);
    }
    return INITIAL_MESSAGES;
  });

  // Save messages on update
  useEffect(() => {
    try {
      localStorage.setItem('krukov_team_chat_messages_v2', JSON.stringify(messages));
    } catch (e) {
      console.error(e);
    }
  }, [messages]);

  // Input states
  const [inputText, setInputText] = useState('');
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceDuration, setVoiceDuration] = useState(0);
  const voiceTimerRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // File Upload State
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Audio Playback State
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const [audioPlaybackSpeed, setAudioPlaybackSpeed] = useState<number>(1);

  // VoIP Call State (Simulated and Live Media Call)
  const [activeCall, setActiveCall] = useState<{
    type: 'audio' | 'video';
    participantName: string;
    participantRole: string;
    channelOrUserId: string;
    status: 'calling' | 'connected' | 'ended';
    duration: number;
    isMuted: boolean;
    isVideoEnabled: boolean;
  } | null>(null);

  const callTimerRef = useRef<any>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  // Image Preview Modal
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Auto scroll to bottom
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, activeChannelId]);

  // Direct Message Target Helper
  const getDMTargetUser = (channelId: string) => {
    if (!channelId.startsWith('dm_')) return null;
    const parts = channelId.replace('dm_', '').split('_');
    const targetId = parts.find(id => id !== currentUser.id) || parts[0];
    return userAccounts.find(u => u.id === targetId) || null;
  };

  // Active channel descriptor
  const activeChannel = DEFAULT_CHANNELS.find(c => c.id === activeChannelId);
  const activeDMUser = getDMTargetUser(activeChannelId);

  const currentChatTitle = activeChannel 
    ? activeChannel.name 
    : (activeDMUser ? `${activeDMUser.name} (${activeDMUser.role})` : 'Conversation');

  // Filtered messages for active channel
  const filteredMessages = messages.filter(m => m.channelId === activeChannelId);

  // Format file size
  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  };

  // Start Voice Recording
  const startVoiceRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          const base64Audio = reader.result as string;
          sendVoiceMessage(base64Audio, voiceDuration);
        };
        // Stop audio tracks
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecordingVoice(true);
      setVoiceDuration(0);

      voiceTimerRef.current = setInterval(() => {
        setVoiceDuration(prev => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Erreur accès micro:', err);
      alert('Impossible d\'accéder au microphone. Veuillez vérifier les autorisations du navigateur.');
    }
  };

  // Stop & Send Voice Recording
  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && isRecordingVoice) {
      mediaRecorderRef.current.stop();
      setIsRecordingVoice(false);
      if (voiceTimerRef.current) {
        clearInterval(voiceTimerRef.current);
      }
    }
  };

  // Cancel Voice Recording
  const cancelVoiceRecording = () => {
    if (mediaRecorderRef.current && isRecordingVoice) {
      mediaRecorderRef.current.stop();
      setIsRecordingVoice(false);
      if (voiceTimerRef.current) {
        clearInterval(voiceTimerRef.current);
      }
      audioChunksRef.current = [];
    }
  };

  // Send Voice Message
  const sendVoiceMessage = (dataUrl: string, duration: number) => {
    const now = new Date();
    // Create random mock waveform bars
    const waveform = Array.from({ length: 28 }, () => Math.floor(Math.random() * 80) + 20);

    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      channelId: activeChannelId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderRole: currentUser.role,
      senderAvatar: currentUser.photoUrl,
      timestamp: now.toISOString(),
      date: now.toISOString().split('T')[0],
      time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      type: 'voice',
      fileUrl: dataUrl,
      fileName: `Note_Vocale_${now.toISOString().slice(0, 10)}.webm`,
      fileType: 'audio/webm',
      audioDuration: duration > 0 ? duration : 3,
      audioWaveform: waveform,
      status: 'sent'
    };

    setMessages(prev => [...prev, newMsg]);
  };

  // Send Text Message
  const handleSendText = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim()) return;

    const now = new Date();
    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      channelId: activeChannelId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderRole: currentUser.role,
      senderAvatar: currentUser.photoUrl,
      timestamp: now.toISOString(),
      date: now.toISOString().split('T')[0],
      time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      type: 'text',
      text: inputText.trim(),
      status: 'sent'
    };

    setMessages(prev => [...prev, newMsg]);
    setInputText('');
  };

  // Handle File Upload (Heavy files, CAD, PDF, ZIP, etc.)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingFile(true);
    setUploadProgress(15);

    const reader = new FileReader();
    reader.onprogress = (event) => {
      if (event.lengthComputable) {
        const percent = Math.round((event.loaded / event.total) * 90);
        setUploadProgress(percent);
      }
    };

    reader.onload = () => {
      setUploadProgress(100);
      const dataUrl = reader.result as string;
      const now = new Date();

      const newMsg: ChatMessage = {
        id: `msg-${Date.now()}`,
        channelId: activeChannelId,
        senderId: currentUser.id,
        senderName: currentUser.name,
        senderRole: currentUser.role,
        senderAvatar: currentUser.photoUrl,
        timestamp: now.toISOString(),
        date: now.toISOString().split('T')[0],
        time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        type: file.type.startsWith('image/') ? 'image' : 'file',
        fileUrl: dataUrl,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type || 'application/octet-stream',
        status: 'sent'
      };

      setTimeout(() => {
        setMessages(prev => [...prev, newMsg]);
        setIsUploadingFile(false);
        setUploadProgress(0);
        if (fileInputRef.current) fileInputRef.current.value = '';
        if (imageInputRef.current) imageInputRef.current.value = '';
      }, 400);
    };

    reader.onerror = () => {
      alert('Erreur lors du chargement du fichier.');
      setIsUploadingFile(false);
      setUploadProgress(0);
    };

    reader.readAsDataURL(file);
  };

  // Send Location
  const handleSendLocation = async () => {
    try {
      const loc = await captureDeviceGPS();
      const now = new Date();
      const newMsg: ChatMessage = {
        id: `msg-${Date.now()}`,
        channelId: activeChannelId,
        senderId: currentUser.id,
        senderName: currentUser.name,
        senderRole: currentUser.role,
        senderAvatar: currentUser.photoUrl,
        timestamp: now.toISOString(),
        date: now.toISOString().split('T')[0],
        time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        type: 'location',
        location: {
          latitude: loc.latitude,
          longitude: loc.longitude,
          name: loc.locationLabel || `Position Chantier (${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)})`
        },
        status: 'sent'
      };

      setMessages(prev => [...prev, newMsg]);
    } catch (err) {
      console.error(err);
      alert('Impossible d\'acquérir les coordonnées GPS du chantier.');
    }
  };

  // Audio Playback handler
  const handleToggleAudio = (msgId: string, audioUrl?: string) => {
    if (!audioUrl) return;

    if (playingAudioId === msgId) {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
        setPlayingAudioId(null);
      }
    } else {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
      }
      const audio = new Audio(audioUrl);
      audio.playbackRate = audioPlaybackSpeed;
      audioPlayerRef.current = audio;
      audio.play();
      setPlayingAudioId(msgId);

      audio.onended = () => {
        setPlayingAudioId(null);
      };
    }
  };

  // Start VoIP Call
  const startCall = async (type: 'audio' | 'video') => {
    const targetTitle = activeChannel ? activeChannel.name : (activeDMUser ? activeDMUser.name : 'Équipe');
    const targetRole = activeChannel ? 'Salon d\'équipe' : (activeDMUser ? activeDMUser.role : '');

    setActiveCall({
      type,
      participantName: targetTitle,
      participantRole: targetRole,
      channelOrUserId: activeChannelId,
      status: 'calling',
      duration: 0,
      isMuted: false,
      isVideoEnabled: type === 'video'
    });

    try {
      if (type === 'video') {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      } else {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        localStreamRef.current = stream;
      }
    } catch (err) {
      console.warn('Accès média partiel ou simulé:', err);
    }

    // Auto connect after 2 seconds
    setTimeout(() => {
      setActiveCall(prev => prev ? { ...prev, status: 'connected' } : null);
      callTimerRef.current = setInterval(() => {
        setActiveCall(prev => prev ? { ...prev, duration: prev.duration + 1 } : null);
      }, 1000);
    }, 2000);
  };

  // End Call
  const endCall = () => {
    if (callTimerRef.current) {
      clearInterval(callTimerRef.current);
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop());
      localStreamRef.current = null;
    }

    if (activeCall) {
      const now = new Date();
      const newMsg: ChatMessage = {
        id: `msg-${Date.now()}`,
        channelId: activeCall.channelOrUserId,
        senderId: currentUser.id,
        senderName: currentUser.name,
        senderRole: currentUser.role,
        senderAvatar: currentUser.photoUrl,
        timestamp: now.toISOString(),
        date: now.toISOString().split('T')[0],
        time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        type: 'call_log',
        callInfo: {
          type: activeCall.type,
          duration: activeCall.duration,
          status: 'abouti'
        },
        status: 'sent'
      };
      setMessages(prev => [...prev, newMsg]);
    }

    setActiveCall(null);
  };

  // Direct Message key helper
  const getDMKey = (user1Id: string, user2Id: string) => {
    const sorted = [user1Id, user2Id].sort();
    return `dm_${sorted[0]}_${sorted[1]}`;
  };

  // Format call duration (MM:SS)
  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // File icon selector helper
  const getFileIcon = (fileName?: string) => {
    if (!fileName) return <FileText className="w-6 h-6 text-stone-600" />;
    const ext = fileName.split('.').pop()?.toLowerCase();
    if (ext === 'pdf') return <FileText className="w-6 h-6 text-red-600" />;
    if (ext === 'zip' || ext === 'rar' || ext === '7z' || ext === 'tar') return <FileArchive className="w-6 h-6 text-amber-600" />;
    if (ext === 'xls' || ext === 'xlsx' || ext === 'csv') return <FileSpreadsheet className="w-6 h-6 text-emerald-600" />;
    if (ext === 'dwg' || ext === 'dxf' || ext === 'c' || ext === 'py' || ext === 'ino') return <FileCode className="w-6 h-6 text-blue-600" />;
    return <FileText className="w-6 h-6 text-stone-700" />;
  };

  return (
    <div className="max-w-6xl mx-auto h-[82vh] min-h-[580px] bg-white border border-stone-200 rounded-2xl shadow-md flex overflow-hidden text-left font-sans text-stone-900" id="team-chat-platform">
      
      {/* Hidden File Inputs */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileUpload} 
        className="hidden" 
      />
      <input 
        type="file" 
        ref={imageInputRef} 
        accept="image/*" 
        onChange={handleFileUpload} 
        className="hidden" 
      />

      {/* LEFT SIDEBAR: Channels & Direct Messages */}
      <div className="w-80 bg-stone-50 border-r border-stone-200 flex flex-col shrink-0">
        
        {/* Sidebar Header */}
        <div className="p-3.5 border-b border-stone-200 bg-stone-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider">Krukov Coms</h2>
              <p className="text-[10px] text-stone-400 font-mono">Messagerie & VoIP Équipe</p>
            </div>
          </div>
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-stone-900" title="Connecté" />
        </div>

        {/* Tab Switcher: Channels vs Direct Messages */}
        <div className="p-2 border-b border-stone-200 flex gap-1 bg-white">
          <button
            type="button"
            onClick={() => setActiveTab('channels')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'channels' 
                ? 'bg-[#541515] text-white shadow-xs' 
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Salons ({DEFAULT_CHANNELS.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('direct')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'direct' 
                ? 'bg-[#541515] text-white shadow-xs' 
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Directs ({userAccounts.filter(u => u.id !== currentUser.id).length})</span>
          </button>
        </div>

        {/* Search filter */}
        <div className="p-2.5 border-b border-stone-200/80">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-stone-400" />
            <input
              type="text"
              placeholder="Rechercher salon ou collègue..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-stone-100 border border-stone-200 rounded-lg text-xs focus:ring-1 focus:ring-[#541515] focus:bg-white outline-none"
            />
          </div>
        </div>

        {/* Channels / Contacts List */}
        <div className="flex-1 overflow-y-auto divide-y divide-stone-100">
          {activeTab === 'channels' ? (
            <div className="p-2 space-y-1">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-2 block">
                Salons d'Équipe
              </span>
              {DEFAULT_CHANNELS.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase())).map(channel => {
                const channelMsgs = messages.filter(m => m.channelId === channel.id);
                const lastMsg = channelMsgs[channelMsgs.length - 1];
                const isSelected = activeChannelId === channel.id;

                return (
                  <button
                    key={channel.id}
                    type="button"
                    onClick={() => setActiveChannelId(channel.id)}
                    className={`w-full text-left p-2.5 rounded-xl transition flex items-start gap-2.5 cursor-pointer ${
                      isSelected 
                        ? 'bg-[#541515]/10 border border-[#541515]/20 text-stone-950 font-bold' 
                        : 'hover:bg-stone-100 text-stone-700'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                      isSelected ? 'bg-[#541515] text-white' : 'bg-stone-200 text-stone-700'
                    }`}>
                      #
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold truncate block">{channel.name}</span>
                        {lastMsg && (
                          <span className="text-[9px] text-stone-400 font-mono shrink-0 ml-1">
                            {lastMsg.time}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-500 truncate mt-0.5 font-normal">
                        {lastMsg 
                          ? `${lastMsg.senderName.split(' ')[0]}: ${lastMsg.type === 'voice' ? 'Note vocale' : lastMsg.type === 'file' ? lastMsg.fileName : lastMsg.text || 'Fichier'}` 
                          : channel.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="p-2 space-y-1">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-2 block">
                Membres de l'Équipe
              </span>
              {userAccounts
                .filter(u => u.id !== currentUser.id && (u.name.toLowerCase().includes(searchQuery.toLowerCase()) || u.role.toLowerCase().includes(searchQuery.toLowerCase())))
                .map(user => {
                  const dmKey = getDMKey(currentUser.id, user.id);
                  const dmMsgs = messages.filter(m => m.channelId === dmKey);
                  const lastMsg = dmMsgs[dmMsgs.length - 1];
                  const isSelected = activeChannelId === dmKey;

                  return (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => setActiveChannelId(dmKey)}
                      className={`w-full text-left p-2.5 rounded-xl transition flex items-center gap-2.5 cursor-pointer ${
                        isSelected 
                          ? 'bg-[#541515]/10 border border-[#541515]/20 text-stone-950 font-bold' 
                          : 'hover:bg-stone-100 text-stone-700'
                      }`}
                    >
                      <div className="relative shrink-0">
                        {user.photoUrl ? (
                          <img src={user.photoUrl} alt={user.name} className="w-8 h-8 rounded-full object-cover border border-stone-300" referrerPolicy="no-referrer" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-stone-900 text-amber-400 font-bold text-xs flex items-center justify-center font-mono">
                            {user.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                          </div>
                        )}
                        <span className={`w-2 h-2 rounded-full absolute bottom-0 right-0 border border-white ${user.active ? 'bg-emerald-500' : 'bg-stone-400'}`} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold truncate block">{user.name}</span>
                          {lastMsg && (
                            <span className="text-[9px] text-stone-400 font-mono shrink-0 ml-1">
                              {lastMsg.time}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-stone-500 truncate mt-0.5 font-normal">
                          {lastMsg ? (lastMsg.type === 'voice' ? 'Note vocale' : lastMsg.text || lastMsg.fileName) : user.role}
                        </p>
                      </div>
                    </button>
                  );
                })}
            </div>
          )}
        </div>

        {/* Current user footer badge */}
        <div className="p-3 border-t border-stone-200 bg-white flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-full bg-stone-900 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
              {currentUser.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-stone-950 block truncate">{currentUser.name}</span>
              <span className="text-[9px] text-emerald-700 font-bold uppercase block">En Ligne</span>
            </div>
          </div>
          <span className="text-[10px] font-mono text-stone-400">{currentUser.matricule}</span>
        </div>

      </div>

      {/* RIGHT MAIN CHAT AREA */}
      <div className="flex-1 flex flex-col bg-[#efeae2]/30 bg-stone-50/50">
        
        {/* Chat Top Header */}
        <div className="p-3 bg-white border-b border-stone-200 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-stone-900 text-amber-400 flex items-center justify-center font-bold text-sm shrink-0">
              {activeChannel ? '#' : (activeDMUser ? activeDMUser.name[0] : '@')}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-stone-950 truncate flex items-center gap-2">
                <span>{currentChatTitle}</span>
              </h3>
              <p className="text-[10px] text-stone-500 truncate">
                {activeChannel 
                  ? activeChannel.description 
                  : (activeDMUser ? `Matricule: ${activeDMUser.matricule} • Tél: ${activeDMUser.phone || '033 51 848 75'}` : '')}
              </p>
            </div>
          </div>

          {/* VoIP Call & WhatsApp Buttons */}
          <div className="flex items-center gap-1.5 shrink-0">
            {activeDMUser && activeDMUser.phone && (
              <button
                type="button"
                onClick={() => openWhatsAppDirect(activeDMUser.phone || '', `Bonjour ${activeDMUser.name}, message depuis la plateforme Krukov Tek.`, 'discussion', activeDMUser.name)}
                className="p-2 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition cursor-pointer flex items-center gap-1 text-xs font-bold"
                title="Ouvrir la conversation sur WhatsApp Direct"
              >
                <MessageSquare className="w-4 h-4 text-emerald-600" />
                <span className="hidden md:inline">WhatsApp Direct</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowWhatsAppModal(true)}
              className="p-2 text-emerald-700 hover:text-emerald-950 hover:bg-emerald-50 rounded-lg transition cursor-pointer flex items-center gap-1 text-xs font-semibold"
              title="Ouvrir la Passerelle WhatsApp Business"
            >
              <MessageSquare className="w-4 h-4 text-emerald-600" />
              <span className="hidden sm:inline">Passerelle WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={() => startCall('audio')}
              className="p-2 text-stone-700 hover:text-stone-950 hover:bg-stone-100 rounded-lg transition cursor-pointer flex items-center gap-1 text-xs font-semibold"
              title="Démarrer un Appel Vocal VoIP"
            >
              <Phone className="w-4 h-4 text-emerald-700" />
              <span className="hidden sm:inline">Appel Vocal</span>
            </button>
            <button
              type="button"
              onClick={() => startCall('video')}
              className="p-2 text-stone-700 hover:text-stone-950 hover:bg-stone-100 rounded-lg transition cursor-pointer flex items-center gap-1 text-xs font-semibold"
              title="Démarrer un Appel Vidéo Visio"
            >
              <Video className="w-4 h-4 text-blue-700" />
              <span className="hidden sm:inline">Visio</span>
            </button>
          </div>
        </div>

        {/* Upload Progress Banner */}
        {isUploadingFile && (
          <div className="bg-blue-50 border-b border-blue-200 px-4 py-2 flex items-center justify-between text-xs text-blue-900">
            <span>Envoi du document en cours...</span>
            <div className="flex items-center gap-2">
              <div className="w-32 bg-blue-200 rounded-full h-1.5">
                <div className="bg-blue-700 h-1.5 rounded-full transition-all duration-200" style={{ width: `${uploadProgress}%` }} />
              </div>
              <span className="font-mono text-[10px]">{uploadProgress}%</span>
            </div>
          </div>
        )}

        {/* Messages Scroll Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-stone-400 space-y-2">
              <MessageSquare className="w-10 h-10 text-stone-300" />
              <p className="text-xs font-bold text-stone-600">Aucun message dans cette conversation</p>
              <p className="text-[11px] text-stone-400 max-w-sm">
                Envoyez un message texte, une note vocale, une photo de chantier ou un document technique.
              </p>
            </div>
          ) : (
            filteredMessages.map(msg => {
              const isMine = msg.senderId === currentUser.id;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} max-w-full`}
                >
                  {/* Sender Name for group channels */}
                  {!isMine && activeChannel && (
                    <span className="text-[10px] font-bold text-stone-600 mb-0.5 ml-1">
                      {msg.senderName} ({msg.senderRole})
                    </span>
                  )}

                  <div className={`rounded-2xl p-3 max-w-[85%] sm:max-w-md shadow-xs ${
                    isMine 
                      ? 'bg-[#541515] text-white rounded-br-none' 
                      : 'bg-white border border-stone-200/80 text-stone-900 rounded-bl-none'
                  }`}>
                    
                    {/* Message Type: Text */}
                    {msg.type === 'text' && (
                      <p className="text-xs font-normal whitespace-pre-wrap leading-relaxed">
                        {msg.text}
                      </p>
                    )}

                    {/* Message Type: Voice Note */}
                    {msg.type === 'voice' && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleToggleAudio(msg.id, msg.fileUrl)}
                            className={`w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer shrink-0 ${
                              isMine ? 'bg-white text-[#541515]' : 'bg-[#541515] text-white'
                            }`}
                          >
                            {playingAudioId === msg.id ? (
                              <Pause className="w-4 h-4" />
                            ) : (
                              <Play className="w-4 h-4 ml-0.5" />
                            )}
                          </button>

                          {/* Visualizer bars */}
                          <div className="flex items-center gap-0.5 flex-1 h-6">
                            {(msg.audioWaveform || [40, 60, 30, 80, 50, 90, 30, 70, 40, 60, 80, 50, 30]).map((h, i) => (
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
                      </div>
                    )}

                    {/* Message Type: Heavy File or Document */}
                    {msg.type === 'file' && (
                      <div className={`flex items-center gap-3 p-2 rounded-xl ${isMine ? 'bg-white/10' : 'bg-stone-50 border border-stone-200'}`}>
                        <div className="p-2 rounded-lg bg-white shadow-xs shrink-0">
                          {getFileIcon(msg.fileName)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className={`text-xs font-bold truncate ${isMine ? 'text-white' : 'text-stone-950'}`}>
                            {msg.fileName}
                          </p>
                          <p className={`text-[10px] ${isMine ? 'text-stone-200' : 'text-stone-500'}`}>
                            {formatFileSize(msg.fileSize)} • Document vérifié
                          </p>
                        </div>
                        {msg.fileUrl && (
                          <a
                            href={msg.fileUrl}
                            download={msg.fileName || 'fichier_krukov'}
                            className={`p-2 rounded-lg transition cursor-pointer ${
                              isMine ? 'bg-white text-[#541515] hover:bg-stone-100' : 'bg-[#541515] text-white hover:bg-[#6e1c1c]'
                            }`}
                            title="Télécharger le fichier"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    )}

                    {/* Message Type: Image */}
                    {msg.type === 'image' && (
                      <div className="space-y-1">
                        <img
                          src={msg.fileUrl}
                          alt={msg.fileName || 'Photo de chantier'}
                          onClick={() => setPreviewImage(msg.fileUrl || null)}
                          className="rounded-lg max-h-56 w-full object-cover cursor-pointer hover:opacity-95 transition border border-stone-200"
                        />
                        {msg.fileName && (
                          <span className={`text-[10px] block truncate ${isMine ? 'text-stone-200' : 'text-stone-500'}`}>
                            {msg.fileName} ({formatFileSize(msg.fileSize)})
                          </span>
                        )}
                      </div>
                    )}

                    {/* Message Type: Location */}
                    {msg.type === 'location' && (
                      <div className="space-y-2">
                        <div className="flex items-start gap-2">
                          <MapPin className={`w-4 h-4 shrink-0 ${isMine ? 'text-amber-400' : 'text-rose-600'}`} />
                          <div>
                            <span className="text-xs font-bold block">Point de Chantier Géolocalisé</span>
                            <p className={`text-[11px] ${isMine ? 'text-stone-200' : 'text-stone-600'}`}>
                              {msg.location?.name}
                            </p>
                          </div>
                        </div>
                        {msg.location && (
                          <a
                            href={`https://www.google.com/maps?q=${msg.location.latitude},${msg.location.longitude}`}
                            target="_blank"
                            rel="noreferrer"
                            className={`block text-center py-1.5 px-3 rounded-lg text-xs font-bold transition ${
                              isMine ? 'bg-white text-[#541515]' : 'bg-stone-900 text-white'
                            }`}
                          >
                            Ouvrir sur Carte GPS ({msg.location.latitude.toFixed(4)}, {msg.location.longitude.toFixed(4)})
                          </a>
                        )}
                      </div>
                    )}

                    {/* Message Type: Call Log */}
                    {msg.type === 'call_log' && (
                      <div className="flex items-center gap-2">
                        {msg.callInfo?.type === 'video' ? (
                          <Video className={`w-4 h-4 ${isMine ? 'text-white' : 'text-blue-600'}`} />
                        ) : (
                          <Phone className={`w-4 h-4 ${isMine ? 'text-white' : 'text-emerald-600'}`} />
                        )}
                        <span className="text-xs font-semibold">
                          Appel {msg.callInfo?.type === 'video' ? 'visio' : 'vocal'} ({formatSeconds(msg.callInfo?.duration || 0)})
                        </span>
                      </div>
                    )}

                    {/* Time & Read Status Footer */}
                    <div className={`flex items-center justify-end gap-1 text-[9px] mt-1 font-mono ${
                      isMine ? 'text-white/80' : 'text-stone-400'
                    }`}>
                      <span>{msg.time}</span>
                      {isMine && (
                        <CheckCheck className="w-3 h-3 text-emerald-300" />
                      )}
                    </div>

                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* VOICE RECORDING BAR (ACTIVE RECORDING MODE) */}
        {isRecordingVoice ? (
          <div className="p-3 bg-red-50 border-t border-red-200 flex items-center justify-between gap-3 animate-pulse">
            <div className="flex items-center gap-2 text-red-900">
              <span className="w-3 h-3 rounded-full bg-red-600" />
              <span className="text-xs font-bold">Enregistrement vocal en cours...</span>
              <span className="font-mono font-bold text-xs bg-red-200 px-2 py-0.5 rounded">
                {formatSeconds(voiceDuration)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={cancelVoiceRecording}
                className="p-2 text-stone-600 hover:bg-red-100 rounded-lg transition cursor-pointer"
                title="Annuler la note vocale"
              >
                <Trash2 className="w-4 h-4 text-red-700" />
              </button>
              <button
                type="button"
                onClick={stopVoiceRecording}
                className="px-4 py-1.5 bg-red-700 hover:bg-red-800 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Envoyer</span>
              </button>
            </div>
          </div>
        ) : (
          /* STANDARD INPUT BAR */
          <form onSubmit={handleSendText} className="p-3 bg-white border-t border-stone-200 flex items-center gap-2">
            
            {/* Attachment buttons */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition cursor-pointer"
                title="Joindre un Fichier Lourd / Schéma / PDF"
              >
                <Paperclip className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="p-2 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition cursor-pointer"
                title="Envoyer une Photo de Chantier"
              >
                <ImageIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleSendLocation}
                className="p-2 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition cursor-pointer"
                title="Partager Coordonnées GPS Chantier"
              >
                <MapPin className="w-4 h-4 text-rose-600" />
              </button>
            </div>

            {/* Text Input */}
            <input
              type="text"
              placeholder="Écrivez un message à l'équipe..."
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              className="flex-1 px-3.5 py-2 bg-stone-100 border border-stone-200 rounded-xl text-xs text-stone-900 focus:bg-white focus:ring-1 focus:ring-[#541515] outline-none"
            />

            {/* Voice Record or Send Button */}
            {inputText.trim() ? (
              <button
                type="submit"
                className="px-4 py-2 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Envoyer</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={startVoiceRecording}
                className="p-2 bg-stone-100 hover:bg-[#541515] text-stone-700 hover:text-white rounded-xl transition cursor-pointer"
                title="Enregistrer un message vocal (maintenir ou cliquer)"
              >
                <Mic className="w-4 h-4" />
              </button>
            )}

          </form>
        )}

      </div>

      {/* FULLSCREEN VOIP CALL OVERLAY MODAL */}
      {activeCall && (
        <div className="fixed inset-0 z-50 bg-stone-950/90 backdrop-blur-md flex flex-col items-center justify-between p-6 text-white text-center">
          
          {/* Top Call Info */}
          <div className="space-y-2 mt-8">
            <span className="px-3 py-1 bg-white/10 rounded-full text-xs font-mono font-bold uppercase tracking-widest text-amber-400">
              {activeCall.type === 'video' ? 'Appel Visio Sécurisé Krukov' : 'Appel Vocal VoIP Krukov'}
            </span>
            <h2 className="text-2xl font-black">{activeCall.participantName}</h2>
            <p className="text-xs text-stone-400">{activeCall.participantRole}</p>
            <div className="text-sm font-mono text-emerald-400 font-bold">
              {activeCall.status === 'calling' ? 'Appel en cours...' : formatSeconds(activeCall.duration)}
            </div>
          </div>

          {/* Center Call Visual / Webcam View */}
          <div className="my-auto relative w-full max-w-lg aspect-video bg-stone-900 rounded-2xl overflow-hidden border border-stone-800 flex items-center justify-center shadow-2xl">
            {activeCall.type === 'video' ? (
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center space-y-4">
                <div className="w-24 h-24 rounded-full bg-[#541515] flex items-center justify-center font-bold text-3xl font-mono text-white ring-8 ring-white/10 animate-pulse">
                  {activeCall.participantName[0]}
                </div>
                <div className="flex items-center gap-1 text-xs text-stone-400 font-mono">
                  <Radio className="w-4 h-4 text-emerald-400 animate-spin" />
                  <span>Flux audio bidirectionnel haute fidélité</span>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Call Controls */}
          <div className="flex items-center gap-4 mb-8">
            <button
              type="button"
              onClick={() => setActiveCall(prev => prev ? { ...prev, isMuted: !prev.isMuted } : null)}
              className={`p-4 rounded-full transition cursor-pointer ${
                activeCall.isMuted ? 'bg-red-600 text-white' : 'bg-stone-800 hover:bg-stone-700 text-white'
              }`}
              title={activeCall.isMuted ? 'Réactiver Micro' : 'Couper Micro'}
            >
              {activeCall.isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            {activeCall.type === 'video' && (
              <button
                type="button"
                onClick={() => setActiveCall(prev => prev ? { ...prev, isVideoEnabled: !prev.isVideoEnabled } : null)}
                className={`p-4 rounded-full transition cursor-pointer ${
                  !activeCall.isVideoEnabled ? 'bg-red-600 text-white' : 'bg-stone-800 hover:bg-stone-700 text-white'
                }`}
                title="Activer/Désactiver Caméra"
              >
                {activeCall.isVideoEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </button>
            )}

            {/* Hangup button */}
            <button
              type="button"
              onClick={endCall}
              className="p-5 bg-red-600 hover:bg-red-700 text-white rounded-full transition cursor-pointer shadow-lg transform hover:scale-105"
              title="Raccrocher"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
          </div>

        </div>
      )}

      {/* IMAGE PREVIEW MODAL */}
      {previewImage && (
        <div 
          className="fixed inset-0 z-50 bg-stone-950/90 flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh]">
            <img src={previewImage} alt="Aperçu HD" className="max-h-[85vh] rounded-lg object-contain" />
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

      {/* WHATSAPP SYNC GATEWAY MODAL */}
      {showWhatsAppModal && (
        <div className="fixed inset-0 z-50 bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="relative w-full max-w-5xl my-auto">
            <WhatsAppSyncHub
              userAccounts={userAccounts}
              settings={settings}
              currentUser={currentUser}
              onClose={() => setShowWhatsAppModal(false)}
            />
          </div>
        </div>
      )}

    </div>
  );
}
