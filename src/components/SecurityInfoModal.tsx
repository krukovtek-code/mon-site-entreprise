import React, { useState } from 'react';
import { 
  ShieldCheck, 
  Lock, 
  Key, 
  Check, 
  Copy, 
  X, 
  FileCheck, 
  Cpu, 
  Radio, 
  UserCheck, 
  AlertCircle 
} from 'lucide-react';
import { getChannelSecurityInfo } from '../data/chatChannels';

interface SecurityInfoModalProps {
  channelTitle: string;
  channelId: string;
  isPrivate: boolean;
  onClose: () => void;
}

export default function SecurityInfoModal({ channelTitle, channelId, isPrivate, onClose }: SecurityInfoModalProps) {
  const securityInfo = getChannelSecurityInfo(channelId, isPrivate);
  const [copied, setCopied] = useState(false);

  const handleCopyFingerprint = () => {
    navigator.clipboard.writeText(securityInfo.fingerprint);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-stone-300 overflow-hidden text-left my-auto">
        
        {/* Header */}
        <div className="p-4 bg-stone-950 text-white flex items-center justify-between border-b border-stone-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center font-bold">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                <span>Certificat de Sécurité & Chiffrement</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-mono">E2EE ACTIF</span>
              </h3>
              <p className="text-[11px] text-stone-400 truncate max-w-xs">{channelTitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 rounded-xl transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 text-xs">
          
          {/* Status Alert */}
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
            <Lock className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold text-emerald-950">
                {isPrivate ? 'Conversation Privée Scellée & Chiffrée' : 'Salon d\'Équipe Protégé de Bout-en-Bout'}
              </p>
              <p className="text-[11px] text-emerald-800 leading-relaxed">
                Les messages, appels vocaux WebRTC, photos et coordonnées GPS transmis dans ce canal sont chiffrés et protégés contre toute interception extérieure.
              </p>
            </div>
          </div>

          {/* Cryptographic Technical Details */}
          <div className="space-y-2">
            <h4 className="text-[11px] font-black text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-[#541515]" />
              <span>Paramètres Cryptographiques</span>
            </h4>

            <div className="bg-stone-50 p-3 rounded-xl border border-stone-200 space-y-2 font-mono text-[11px]">
              <div className="flex justify-between items-center py-1 border-b border-stone-200/60">
                <span className="text-stone-500">Algorithme :</span>
                <span className="font-bold text-stone-900">{securityInfo.algorithm}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-stone-200/60">
                <span className="text-stone-500">Échange de clés :</span>
                <span className="font-bold text-emerald-700">{securityInfo.keyExchange}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-stone-200/60">
                <span className="text-stone-500">Signature d'intégrité :</span>
                <span className="text-stone-800 text-[10px]">{securityInfo.integrityHash}</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-stone-500">Vérifié le :</span>
                <span className="text-stone-700">{securityInfo.verifiedAt}</span>
              </div>
            </div>
          </div>

          {/* Security Fingerprint / Empreinte de sécurité */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black text-stone-900 uppercase tracking-wider">
                Empreinte Numérique du Canal
              </span>
              <button
                type="button"
                onClick={handleCopyFingerprint}
                className="text-[10px] font-bold text-[#541515] hover:underline flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copié !' : 'Copier l\'empreinte'}</span>
              </button>
            </div>
            <div className="p-2.5 bg-stone-900 rounded-xl text-emerald-400 font-mono text-xs text-center tracking-wider border border-stone-800 select-all">
              {securityInfo.fingerprint}
            </div>
            <p className="text-[10px] text-stone-400 italic text-center">
              Comparez cette clé avec vos collègues pour vérifier l'authenticité de la liaison sécurisée.
            </p>
          </div>

          {/* Safety rules for Krukov Tek */}
          <div className="p-3 bg-amber-50/60 border border-amber-200/80 rounded-xl space-y-1 text-[11px] text-amber-950">
            <p className="font-bold flex items-center gap-1 text-amber-900">
              <FileCheck className="w-3.5 h-3.5 text-amber-700" />
              <span>Règle de Confidentialité Krukov Tek :</span>
            </p>
            <p className="text-amber-900/90 leading-snug">
              Ne partagez jamais vos identifiants d'accès ni vos clés de session avec des intervenants extérieurs non autorisés par la direction.
            </p>
          </div>

        </div>

        {/* Footer */}
        <div className="p-3 bg-stone-100 border-t border-stone-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-[#541515] hover:bg-[#3f0f0f] text-white rounded-xl text-xs font-bold transition cursor-pointer"
          >
            Fermer le certificat
          </button>
        </div>

      </div>
    </div>
  );
}
