import React, { useEffect } from 'react';
import { Phone, PhoneOff, Video, Headphones } from 'lucide-react';
import type { IncomingCallOffer } from '../hooks/useRealtimeComms';

interface IncomingCallModalProps {
  offer: IncomingCallOffer | null;
  onAccept: () => void;
  onReject: () => void;
}

export default function IncomingCallModal({ offer, onAccept, onReject }: IncomingCallModalProps) {
  useEffect(() => {
    if (!offer) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    let ctx: AudioContext | null = null;

    const playRing = () => {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!ctx) ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, ctx.currentTime);
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.18);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.52);
      } catch {
        // Autoplay restriction ignored if user hasn't interacted yet
      }
    };

    playRing();
    timer = setInterval(playRing, 2000);

    return () => {
      if (timer) clearInterval(timer);
      if (ctx) {
        ctx.close().catch(() => {});
      }
    };
  }, [offer?.callId]);

  if (!offer) return null;

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/75 flex items-center justify-center p-4">
      <div className="bg-stone-900 text-white border border-stone-700 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-5 text-center">
        <div className="w-16 h-16 mx-auto rounded-full bg-emerald-600/20 border-2 border-emerald-400 flex items-center justify-center text-emerald-300">
          {offer.callType === 'video' ? <Video className="w-8 h-8" /> : <Headphones className="w-8 h-8" />}
        </div>

        <div className="space-y-1">
          <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-bold block">
            Appel {offer.callType === 'video' ? 'Vidéo' : 'Audio'} Entrant WebRTC
          </span>
          <h3 className="text-lg font-bold text-white">{offer.fromUserName}</h3>
          <p className="text-xs text-stone-400">{offer.fromUserRole}</p>
        </div>

        <div className="flex items-center justify-center gap-6 pt-2">
          <button
            type="button"
            onClick={onReject}
            className="flex flex-col items-center gap-1.5 cursor-pointer group"
          >
            <div className="w-14 h-14 rounded-full bg-rose-600 group-hover:bg-rose-700 flex items-center justify-center text-white transition">
              <PhoneOff className="w-6 h-6" />
            </div>
            <span className="text-xs font-bold text-rose-300">Refuser</span>
          </button>

          <button
            type="button"
            onClick={onAccept}
            className="flex flex-col items-center gap-1.5 cursor-pointer group"
          >
            <div className="w-14 h-14 rounded-full bg-emerald-600 group-hover:bg-emerald-500 flex items-center justify-center text-white transition">
              <Phone className="w-6 h-6" />
            </div>
            <span className="text-xs font-bold text-emerald-300">Répondre</span>
          </button>
        </div>
      </div>
    </div>
  );
}
