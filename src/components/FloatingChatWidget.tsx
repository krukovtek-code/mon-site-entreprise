import React, { useState, useEffect, useRef } from 'react';
import { UserAccount, ChatMessage, ChatChannel, CompanySettings } from '../types';
import { MALAGASY_OFFICIAL_SUGGESTIONS } from '../data/malagasySuggestions';
import type { ActiveWebRTCCall } from '../hooks/useRealtimeComms';
import TechnicalMemoModal from './TechnicalMemoModal';
import SecurityInfoModal from './SecurityInfoModal';
import {
  MessageSquare,
  Send,
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  PhoneOff,
  Maximize2,
  X,
  Play,
  Pause,
  Image as ImageIcon,
  CheckCheck,
  ChevronDown,
  Volume2,
  VolumeX,
  ShieldCheck,
  Headphones,
  BookOpen,
  Lock,
  AlertCircle,
} from 'lucide-react';

interface FloatingChatWidgetProps {
  currentUser: UserAccount;
  userAccounts: UserAccount[];
  settings: CompanySettings;
  channels: ChatChannel[];
  messages: ChatMessage[];
  onlineUserIds: string[];
  wsStatus: 'disconnected' | 'connecting' | 'connected';
  activeCall: ActiveWebRTCCall | null;
  remoteStream: MediaStream | null;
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
  onSendMessage: (msg: Partial<ChatMessage>) => Promise<void>;
  onOpenFullChat: (channelId?: string) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  unreadCount: number;
  onResetUnread: () => void;
}

export default function FloatingChatWidget({
  currentUser,
  userAccounts,
  channels,
  messages,
  onlineUserIds,
  wsStatus,
  activeCall,
  remoteStream,
  onStartCall,
  onEndCall,
  onToggleMute,
  onToggleSpeaker,
  onSendMessage,
  onOpenFullChat,
  isOpen,
  onToggleOpen,
  unreadCount,
  onResetUnread,
}: FloatingChatWidgetProps) {
  const [activeChannelId, setActiveChannelId] = useState<string>('general');
  const [inputText, setInputText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceDuration, setVoiceDuration] = useState(0);
  const voiceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const [showTechnicalMemos, setShowTechnicalMemos] = useState(false);
  const [showSecurityInfo, setShowSecurityInfo] = useState(false);
  const [showMalagasyDrawer, setShowMalagasyDrawer] = useState(false);
  const [selectedMalagasyCategory, setSelectedMalagasyCategory] = useState<string>(MALAGASY_OFFICIAL_SUGGESTIONS[0].id);
  const [isMobileCallViewExpanded, setIsMobileCallViewExpanded] = useState<boolean>(true);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      onResetUnread();
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages.length, activeChannelId, onResetUnread]);

  useEffect(() => {
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, activeCall]);

  useEffect(() => {
    if (activeCall) {
      setIsMobileCallViewExpanded(true);
    }
  }, [activeCall?.callId]);

  const getDMTargetUser = (channelId: string) => {
    if (!channelId.startsWith('dm_')) return null;
    const parts = channelId.replace('dm_', '').split('_');
    const targetId = parts.find((id) => id !== currentUser.id) || parts[0];
    return userAccounts.find((u) => u.id === targetId) || null;
  };

  const activeChannel = channels.find((c) => c.id === activeChannelId);
  const activeDMUser = getDMTargetUser(activeChannelId);

  const currentChatTitle = activeChannel
    ? activeChannel.name
    : activeDMUser
    ? activeDMUser.name
    : 'Conversation';

  const filteredMessages = messages.filter((m) => m.channelId === activeChannelId);

  const triggerCall = () => {
    const title = activeChannel ? activeChannel.name : activeDMUser ? activeDMUser.name : 'Salon';
    const role = activeChannel ? "Salon d'équipe vocal" : activeDMUser ? activeDMUser.role : 'VoIP WebRTC';
    onStartCall('audio', activeChannelId, title, role, activeDMUser?.id);
  };

  const formatCallDuration = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleSend = async (textToSend?: string) => {
    const text = textToSend || inputText;
    if (!text.trim()) return;
    setErrorMsg('');
    if (!textToSend) setInputText('');
    setShowMalagasyDrawer(false);
    try {
      await onSendMessage({
        channelId: activeChannelId,
        type: 'text',
        text: text.trim(),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur d'envoi du message.");
    }
  };

  const startVoiceRecording = async () => {
    setErrorMsg('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64Audio = reader.result as string;
          const now = new Date();
          try {
            await onSendMessage({
              channelId: activeChannelId,
              type: 'voice',
              fileUrl: base64Audio,
              fileName: `Vocale_${now.toISOString().slice(0, 10)}.webm`,
              fileType: 'audio/webm',
              audioDuration: voiceDuration > 0 ? voiceDuration : 2,
              audioWaveform: Array.from({ length: 18 }, (_, idx) => 30 + ((idx * 19) % 55)),
            });
          } catch {
            setErrorMsg("Erreur lors de l'envoi de la note vocale.");
          }
        };
      };

      mediaRecorder.start();
      setIsRecordingVoice(true);
      setVoiceDuration(0);
      voiceTimerRef.current = setInterval(() => {
        setVoiceDuration((prev) => prev + 1);
      }, 1000);
    } catch {
      setErrorMsg("Impossible d'activer le micro. Vérifiez les autorisations.");
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && isRecordingVoice) {
      mediaRecorderRef.current.stop();
      setIsRecordingVoice(false);
      if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Image trop volumineuse (max 5 Mo).');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await onSendMessage({
          channelId: activeChannelId,
          type: 'image',
          fileUrl: reader.result as string,
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type,
        });
      } catch {
        setErrorMsg("Erreur lors de l'envoi de l'image.");
      }
      if (imageInputRef.current) imageInputRef.current.value = '';
    };
    reader.readAsDataURL(file);
  };

  const toggleAudioPlayback = (msgId: string, url?: string) => {
    if (!url) return;
    if (playingAudioId === msgId) {
      audioPlayerRef.current?.pause();
      setPlayingAudioId(null);
    } else {
      audioPlayerRef.current?.pause();
      const audio = new Audio(url);
      audioPlayerRef.current = audio;
      audio.play().catch(() => {});
      setPlayingAudioId(msgId);
      audio.onended = () => setPlayingAudioId(null);
    }
  };

  return (
    <>
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Floating Trigger */}
      <div className="fixed bottom-20 right-4 sm:right-6 md:bottom-6 md:right-6 z-40 print:hidden select-none">
        <button
          type="button"
          onClick={onToggleOpen}
          className={`relative flex items-center gap-2 p-3 sm:px-4 sm:py-3 rounded-full shadow-lg transition cursor-pointer border-2 border-white/80 ${
            isOpen ? 'bg-stone-900 text-white' : 'bg-[#541515] text-white hover:bg-[#3f0f0f]'
          }`}
          title="Ouvrir la discussion d'équipe"
          aria-label="Discussion équipe"
        >
          {isOpen ? <X className="w-6 h-6" /> : <MessageSquare className="w-6 h-6" />}

          {unreadCount > 0 && !isOpen && (
            <span className="absolute -top-1.5 -left-1.5 px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black font-mono border-2 border-white">
              {unreadCount}
            </span>
          )}

          <span className="hidden sm:inline-block text-xs font-bold tracking-tight">
            {isOpen ? 'Réduire' : 'Discussion & VoIP'}
          </span>
        </button>
      </div>

      {/* Floating Widget / Full Screen on Mobile Portrait */}
      {isOpen && (
        <div
          className="fixed inset-x-0 bottom-0 top-0 sm:top-auto sm:bottom-20 sm:right-6 md:bottom-20 md:right-6 sm:inset-x-auto z-50 w-full sm:w-[440px] h-[100dvh] sm:h-[580px] max-h-[100dvh] sm:max-h-[85vh] bg-white sm:rounded-2xl shadow-2xl border-t sm:border border-stone-300 flex flex-col overflow-hidden print:hidden text-left"
          role="dialog"
          aria-modal="true"
        >
          {activeCall && isMobileCallViewExpanded ? (
            <div className="flex-1 bg-stone-950 text-white flex flex-col justify-between p-6 sm:p-5 select-none">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-800 border border-stone-700 text-[10px] font-mono text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>WebRTC Opus</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsMobileCallViewExpanded(false)}
                    className="p-2 rounded-full bg-stone-800 text-stone-300 hover:text-white hover:bg-stone-700 transition cursor-pointer flex items-center gap-1 text-xs"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span className="text-[11px] font-bold">Chat</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenFullChat(activeChannelId)}
                    className="p-2 rounded-full bg-stone-800 text-stone-300 hover:text-white hover:bg-stone-700 transition cursor-pointer"
                    title="Agrandir"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center text-center my-auto space-y-4">
                <div className="w-28 h-28 rounded-full bg-stone-900 border-2 border-emerald-400/80 flex items-center justify-center text-emerald-400">
                  <Headphones className="w-12 h-12" />
                </div>

                <div className="space-y-1">
                  <h3 className="text-xl sm:text-lg font-black tracking-tight text-white px-4 truncate max-w-xs">
                    {activeCall.participantName}
                  </h3>
                  <p className="text-xs text-stone-400 font-medium">{activeCall.participantRole}</p>
                </div>

                <div className="pt-2">
                  {activeCall.status === 'connected' ? (
                    <div className="space-y-1">
                      <span className="text-3xl sm:text-2xl font-black font-mono tracking-widest text-emerald-400 block">
                        {formatCallDuration(activeCall.duration)}
                      </span>
                      <span className="text-[11px] text-stone-400 font-mono">
                        {activeCall.statusDetail || 'Communication audio active'}
                      </span>
                    </div>
                  ) : (
                    <div className="px-4 py-1.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold font-mono">
                      {activeCall.statusDetail || 'Connexion en cours...'}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-stone-800">
                <div className="grid grid-cols-4 gap-3 max-w-sm mx-auto items-center justify-items-center mb-2">
                  <div className="flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onToggleMute}
                      className={`w-14 h-14 rounded-full flex items-center justify-center transition cursor-pointer ${
                        activeCall.isMuted ? 'bg-rose-600 text-white' : 'bg-stone-800 hover:bg-stone-700 text-white'
                      }`}
                    >
                      {activeCall.isMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
                    </button>
                    <span className="text-[10px] font-bold text-stone-400">
                      {activeCall.isMuted ? 'Micro coupé' : 'Micro'}
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onToggleSpeaker}
                      className={`w-14 h-14 rounded-full flex items-center justify-center transition cursor-pointer ${
                        activeCall.isSpeakerOn ? 'bg-emerald-700 text-white' : 'bg-stone-800 text-stone-400'
                      }`}
                    >
                      {activeCall.isSpeakerOn ? <Volume2 className="w-6 h-6" /> : <VolumeX className="w-6 h-6" />}
                    </button>
                    <span className="text-[10px] font-bold text-stone-400">
                      {activeCall.isSpeakerOn ? 'Haut-parleur' : 'Écouteur'}
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIsMobileCallViewExpanded(false)}
                      className="w-14 h-14 rounded-full bg-stone-800 hover:bg-stone-700 text-white flex items-center justify-center transition cursor-pointer"
                    >
                      <MessageSquare className="w-6 h-6" />
                    </button>
                    <span className="text-[10px] font-bold text-stone-400">Messages</span>
                  </div>

                  <div className="flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onEndCall}
                      className="w-14 h-14 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center transition cursor-pointer"
                    >
                      <PhoneOff className="w-6 h-6" />
                    </button>
                    <span className="text-[10px] font-bold text-rose-400">Raccrocher</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="p-3 bg-stone-950 text-white flex items-center justify-between border-b border-stone-800 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      wsStatus === 'connected' ? 'bg-emerald-500' : 'bg-amber-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <span className="text-xs font-black block truncate tracking-tight text-white flex items-center gap-1.5">
                      <span>KRUKOV COMS</span>
                      <span className="text-[9px] px-1.5 bg-emerald-500/20 text-emerald-300 rounded font-bold font-mono">
                        WebRTC
                      </span>
                    </span>
                    <span className="text-[10px] text-stone-400 block truncate font-mono">{currentChatTitle}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowSecurityInfo(true)}
                    className="p-1.5 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 rounded-lg transition flex items-center gap-1 text-[10px] font-bold cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="hidden sm:inline">Sécurité</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowTechnicalMemos(true)}
                    className="p-1.5 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 rounded-lg transition flex items-center gap-1 text-[10px] font-bold cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Mémos</span>
                  </button>

                  <button
                    type="button"
                    onClick={triggerCall}
                    disabled={!!activeCall}
                    className="px-2 py-1 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white rounded-lg transition flex items-center gap-1 text-[11px] font-bold cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Appeler</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenFullChat(activeChannelId)}
                    className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 rounded-lg transition cursor-pointer"
                    title="Pleine page"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={onToggleOpen}
                    className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 rounded-lg transition cursor-pointer"
                    title="Fermer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Active Call Banner */}
              {activeCall && (
                <div className="bg-stone-900 text-white p-2.5 border-b border-emerald-800 shrink-0">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      onClick={() => setIsMobileCallViewExpanded(true)}
                      className="flex items-center gap-2 min-w-0 cursor-pointer flex-1"
                    >
                      <div className="w-8 h-8 rounded-full bg-emerald-600/30 border border-emerald-400 flex items-center justify-center text-emerald-300 shrink-0">
                        <Headphones className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold truncate block text-white">{activeCall.participantName}</span>
                          <span className="text-[9px] px-1 rounded bg-emerald-500/20 text-emerald-300 font-mono">
                            {formatCallDuration(activeCall.duration)}
                          </span>
                        </div>
                        <span className="text-[10px] text-stone-400 block font-mono">
                          {activeCall.isMuted ? 'Micro coupé' : 'En ligne'} - Agrandir
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={onToggleMute}
                        className={`p-1.5 rounded-lg transition cursor-pointer ${
                          activeCall.isMuted ? 'bg-rose-600 text-white' : 'bg-stone-800 text-stone-200'
                        }`}
                      >
                        {activeCall.isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsMobileCallViewExpanded(true)}
                        className="p-1.5 bg-stone-800 text-stone-200 rounded-lg transition cursor-pointer"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={onEndCall}
                        className="p-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition cursor-pointer"
                      >
                        <PhoneOff className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Channels Switcher */}
              <div className="px-2 py-1.5 bg-stone-100 border-b border-stone-200 flex items-center gap-1 overflow-x-auto shrink-0 scrollbar-none">
                {channels.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setActiveChannelId(ch.id)}
                    className={`px-2.5 py-1 text-[10px] font-bold rounded-lg whitespace-nowrap transition cursor-pointer shrink-0 flex items-center gap-1 ${
                      activeChannelId === ch.id
                        ? 'bg-[#541515] text-white'
                        : 'bg-white text-stone-700 hover:bg-stone-200 border border-stone-200'
                    }`}
                  >
                    {ch.isPrivate ? <Lock className="w-2.5 h-2.5" /> : '#'}
                    <span>{ch.name.split(' ')[0]}</span>
                  </button>
                ))}

                {userAccounts
                  .filter((u) => u.id !== currentUser.id)
                  .slice(0, 4)
                  .map((u) => {
                    const dmId = `dm_${[currentUser.id, u.id].sort().join('_')}`;
                    const isSelected = activeChannelId === dmId;
                    const isOnline = onlineUserIds.includes(u.id);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setActiveChannelId(dmId)}
                        className={`px-2 py-1 text-[10px] font-bold rounded-lg whitespace-nowrap transition cursor-pointer shrink-0 flex items-center gap-1 ${
                          isSelected
                            ? 'bg-stone-900 text-white'
                            : 'bg-white text-stone-700 hover:bg-stone-200 border border-stone-200'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-stone-400'}`} />
                        <span>{u.name.split(' ')[0]}</span>
                      </button>
                    );
                  })}
              </div>

              {errorMsg && (
                <div className="px-3 py-1.5 bg-rose-50 border-b border-rose-200 text-rose-900 text-[11px] flex items-center justify-between">
                  <span className="flex items-center gap-1 font-semibold">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {errorMsg}
                  </span>
                  <button type="button" onClick={() => setErrorMsg('')} className="cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {/* Malagasy Drawer */}
              {showMalagasyDrawer && (
                <div className="p-2.5 bg-emerald-950 text-white border-b border-emerald-800 space-y-2 shrink-0">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black tracking-tight text-emerald-300">
                      MG - Fizahan-kevitra Malagasy Ôfisialy
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowMalagasyDrawer(false)}
                      className="p-1 text-emerald-400 hover:text-white rounded-lg transition cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pb-1">
                    {MALAGASY_OFFICIAL_SUGGESTIONS.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedMalagasyCategory(cat.id)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap transition cursor-pointer ${
                          selectedMalagasyCategory === cat.id
                            ? 'bg-emerald-600 text-white'
                            : 'bg-emerald-900/80 text-emerald-300 hover:bg-emerald-800'
                        }`}
                      >
                        {cat.categoryName.split(' ')[0]}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                    {MALAGASY_OFFICIAL_SUGGESTIONS.find((c) => c.id === selectedMalagasyCategory)?.items.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSend(item.malagasy)}
                        className="w-full text-left p-1.5 rounded-lg bg-emerald-900/50 hover:bg-emerald-800/80 border border-emerald-700/50 transition flex flex-col gap-0.5 cursor-pointer"
                      >
                        <span className="text-[11px] font-bold text-white leading-tight">{item.malagasy}</span>
                        <span className="text-[9px] text-emerald-400/80 italic truncate">{item.frenchTranslation}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-stone-50/50">
                {filteredMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-4 text-stone-400">
                    <MessageSquare className="w-8 h-8 mb-2 opacity-30 text-[#541515]" />
                    <p className="text-xs font-bold text-stone-600">Aucun message dans ce salon</p>
                    <p className="text-[10px] text-stone-400 mt-1">Lancez un appel WebRTC ou écrivez un message.</p>
                  </div>
                ) : (
                  filteredMessages.map((msg) => {
                    const isMine = msg.senderId === currentUser.id;
                    return (
                      <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                        {!isMine && (
                          <span className="text-[10px] font-bold text-stone-600 mb-0.5 ml-1 flex items-center gap-1">
                            <span>{msg.senderName}</span>
                            <span className="text-[9px] text-stone-400 font-mono">({msg.senderRole})</span>
                          </span>
                        )}

                        <div
                          className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs ${
                            msg.type === 'call_log'
                              ? 'bg-emerald-950 text-emerald-100 border border-emerald-800 w-full'
                              : isMine
                              ? 'bg-[#541515] text-white'
                              : 'bg-white text-stone-900 border border-stone-200'
                          }`}
                        >
                          {msg.type === 'call_log' && (
                            <div className="flex items-center justify-between gap-2 py-0.5">
                              <div className="flex items-center gap-2">
                                <div className="p-1.5 rounded-lg bg-emerald-800/50 text-emerald-300">
                                  <PhoneCall className="w-4 h-4" />
                                </div>
                                <div>
                                  <span className="text-[11px] font-bold block text-white">
                                    Appel WebRTC ({formatCallDuration(msg.callInfo?.duration || 0)})
                                  </span>
                                  <span className="text-[9px] text-emerald-400 font-mono">
                                    Statut: {msg.callInfo?.status || 'abouti'}
                                  </span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={triggerCall}
                                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-bold transition cursor-pointer"
                              >
                                Rappeler
                              </button>
                            </div>
                          )}

                          {msg.type === 'text' && <p className="leading-relaxed whitespace-pre-wrap break-words">{msg.text}</p>}

                          {msg.type === 'voice' && (
                            <div className="flex items-center gap-2 py-0.5">
                              <button
                                type="button"
                                onClick={() => toggleAudioPlayback(msg.id, msg.fileUrl)}
                                className={`p-2 rounded-full cursor-pointer transition ${
                                  isMine ? 'bg-white/20 hover:bg-white/30 text-white' : 'bg-stone-900 text-white'
                                }`}
                              >
                                {playingAudioId === msg.id ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                              </button>
                              <span className="text-[10px] font-bold font-mono">Note Vocale ({msg.audioDuration || 0}s)</span>
                            </div>
                          )}

                          {msg.type === 'image' && msg.fileUrl && (
                            <div className="space-y-1">
                              <img
                                src={msg.fileUrl}
                                alt="Image partagée"
                                className="max-h-40 w-full object-cover rounded-lg cursor-pointer"
                                onClick={() => setPreviewImage(msg.fileUrl || null)}
                              />
                              {msg.fileName && <span className="text-[9px] block truncate opacity-80">{msg.fileName}</span>}
                            </div>
                          )}

                          <div
                            className={`flex items-center justify-end gap-1 mt-1 text-[9px] ${
                              msg.type === 'call_log' ? 'text-emerald-400' : isMine ? 'text-white/70' : 'text-stone-400'
                            }`}
                          >
                            <span className="font-mono">{msg.time}</span>
                            {isMine && <CheckCheck className="w-3 h-3 text-white/90" />}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Suggestions Bar */}
              <div className="px-2.5 py-1 bg-stone-100 border-t border-stone-200 flex items-center justify-between gap-1 overflow-x-auto shrink-0 scrollbar-none">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowMalagasyDrawer((prev) => !prev)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer shrink-0 ${
                      showMalagasyDrawer
                        ? 'bg-emerald-700 text-white'
                        : 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200 border border-emerald-300'
                    }`}
                  >
                    <span>Malagasy</span>
                    <ChevronDown className={`w-3 h-3 transition transform ${showMalagasyDrawer ? 'rotate-180' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowTechnicalMemos(true)}
                    className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-100 text-amber-900 hover:bg-amber-200 border border-amber-300 transition flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <BookOpen className="w-3 h-3 text-amber-700" />
                    <span>Mémos</span>
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  {['Tonga soa aman-tsara', 'Vita ny asa', 'Matériel prêt'].map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSend(preset)}
                      className="px-2 py-0.5 bg-white hover:bg-stone-200 text-stone-700 border border-stone-200 rounded-lg text-[10px] font-medium whitespace-nowrap transition cursor-pointer shrink-0"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Input Bar */}
              <div className="p-2 bg-white border-t border-stone-200 shrink-0">
                {isRecordingVoice ? (
                  <div className="flex items-center justify-between p-1.5 bg-rose-50 border border-rose-200 rounded-xl">
                    <span className="text-xs font-bold text-rose-900 font-mono">
                      Enregistrement vocal : {voiceDuration}s
                    </span>
                    <button
                      type="button"
                      onClick={stopVoiceRecording}
                      className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition cursor-pointer"
                    >
                      Envoyer
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSend();
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input type="file" ref={imageInputRef} onChange={handleImageUpload} accept="image/*" className="hidden" />
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="p-2 text-stone-500 hover:text-stone-800 hover:bg-stone-100 rounded-lg transition cursor-pointer"
                      title="Joindre une photo"
                    >
                      <ImageIcon className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={startVoiceRecording}
                      className="p-2 text-stone-500 hover:text-[#541515] hover:bg-stone-100 rounded-lg transition cursor-pointer"
                      title="Enregistrer un message vocal"
                    >
                      <Mic className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={triggerCall}
                      disabled={!!activeCall}
                      className="p-2 text-emerald-700 hover:text-emerald-900 hover:bg-emerald-50 disabled:opacity-50 rounded-lg transition cursor-pointer"
                      title="Lancer un appel audio WebRTC"
                    >
                      <Phone className="w-4 h-4" />
                    </button>

                    <input
                      type="text"
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      placeholder="Écrire un message..."
                      className="flex-1 px-3 py-1.5 bg-stone-50 border border-stone-300 focus:border-[#541515] focus:bg-white rounded-xl text-xs outline-none transition"
                    />

                    <button
                      type="submit"
                      disabled={!inputText.trim()}
                      className="p-2 bg-[#541515] hover:bg-[#3d0f0f] disabled:bg-stone-300 text-white rounded-xl transition cursor-pointer disabled:cursor-not-allowed shrink-0"
                      title="Envoyer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {previewImage && (
        <div className="fixed inset-0 z-50 bg-stone-950/90 flex items-center justify-center p-4" onClick={() => setPreviewImage(null)}>
          <div className="relative max-w-2xl max-h-[85vh]">
            <img src={previewImage} alt="Aperçu" className="max-h-[80vh] rounded-lg object-contain" />
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute top-2 right-2 p-2 bg-stone-900/80 text-white rounded-full cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {showTechnicalMemos && (
        <TechnicalMemoModal
          onClose={() => setShowTechnicalMemos(false)}
          onInsertToChat={(text) => handleSend(text)}
        />
      )}

      {showSecurityInfo && (
        <SecurityInfoModal
          channelTitle={currentChatTitle}
          channelId={activeChannelId}
          isPrivate={activeChannelId.startsWith('dm_') || (activeChannel?.isPrivate ?? false)}
          onClose={() => setShowSecurityInfo(false)}
        />
      )}
    </>
  );
}
