import React, { useEffect } from 'react';
import { MessageSquare, X, ArrowRight, Volume2 } from 'lucide-react';
import { ChatMessage } from '../types';

interface ChatNotificationToastProps {
  notification: {
    message: ChatMessage;
    channelName: string;
  } | null;
  onDismiss: () => void;
  onOpenMessage: (channelId: string) => void;
}

export default function ChatNotificationToast({
  notification,
  onDismiss,
  onOpenMessage
}: ChatNotificationToastProps) {
  useEffect(() => {
    if (!notification) return;
    const timer = setTimeout(() => {
      onDismiss();
    }, 6500);
    return () => clearTimeout(timer);
  }, [notification]);

  if (!notification) return null;

  const { message, channelName } = notification;

  return (
    <div 
      className="fixed top-16 right-3 sm:right-6 z-50 max-w-sm w-[92vw] sm:w-96 bg-stone-950/95 text-white p-3.5 rounded-2xl shadow-2xl border border-stone-700/80 backdrop-blur-md animate-in slide-in-from-top-4 fade-in duration-300 print:hidden text-left"
      role="alert"
    >
      <div className="flex items-start justify-between gap-2.5">
        
        {/* Avatar or initial */}
        <div className="shrink-0 pt-0.5">
          {message.senderAvatar ? (
            <img 
              src={message.senderAvatar} 
              alt={message.senderName} 
              className="w-9 h-9 rounded-xl object-cover border border-stone-600"
            />
          ) : (
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#541515] to-amber-700 text-white font-black text-xs flex items-center justify-center border border-stone-600 font-mono">
              {message.senderName.split(' ').map(n => n[0]).slice(0, 2).join('')}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-bold text-white truncate block">
              {message.senderName}
            </span>
            <span className="text-[10px] text-stone-400 font-mono shrink-0">
              {message.time}
            </span>
          </div>

          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-white/10 text-amber-300 font-mono font-medium truncate max-w-[150px]">
              {channelName}
            </span>
            <span className="text-[10px] text-stone-400 font-mono">
              {message.senderRole}
            </span>
          </div>

          {/* Message snippet */}
          <div className="mt-1.5 text-xs text-stone-200 line-clamp-2 leading-snug">
            {message.type === 'text' && message.text}
            {message.type === 'voice' && (
              <span className="flex items-center gap-1 text-amber-300 font-mono text-[11px]">
                <Volume2 className="w-3.5 h-3.5" /> Note vocale ({message.audioDuration || 0}s)
              </span>
            )}
            {message.type === 'image' && ' [Photo partagée]'}
            {message.type === 'file' && ` [Fichier: ${message.fileName || 'document'}]`}
            {message.type === 'location' && ' [Position GPS Chantier]'}
          </div>

          {/* Actions */}
          <div className="mt-2.5 flex items-center justify-between pt-1.5 border-t border-stone-800">
            <span className="text-[9px] text-stone-400 font-mono">Krukov Coms • Direct</span>
            <button
              type="button"
              onClick={() => {
                onOpenMessage(message.channelId);
                onDismiss();
              }}
              className="px-2.5 py-1 bg-amber-400 hover:bg-amber-300 text-stone-950 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer shadow-xs"
            >
              <span>Répondre</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={onDismiss}
          className="text-stone-400 hover:text-white p-1 hover:bg-white/10 rounded-lg transition cursor-pointer shrink-0"
          title="Fermer"
        >
          <X className="w-4 h-4" />
        </button>

      </div>
    </div>
  );
}
