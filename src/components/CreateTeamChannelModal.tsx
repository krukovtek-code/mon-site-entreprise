import React, { useState } from 'react';
import { 
  Users, 
  Lock, 
  Globe, 
  X, 
  Check, 
  ShieldCheck, 
  Plus,
  Layers,
  Sparkles
} from 'lucide-react';
import { ChatChannel, UserAccount } from '../types';

interface CreateTeamChannelModalProps {
  userAccounts: UserAccount[];
  currentUser: UserAccount;
  onClose: () => void;
  onCreateChannel: (channel: ChatChannel) => void;
}

export default function CreateTeamChannelModal({
  userAccounts,
  currentUser,
  onClose,
  onCreateChannel
}: CreateTeamChannelModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [teamType, setTeamType] = useState<'terrain' | 'atelier' | 'secretariat' | 'logistique' | 'custom'>('terrain');
  const [isPrivate, setIsPrivate] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([currentUser.id]);

  const toggleMember = (id: string) => {
    if (id === currentUser.id) return; // Creator is always included
    setSelectedMembers(prev => 
      prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]
    );
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const channelId = `team_${teamType}_${Date.now()}`;
    const newChannel: ChatChannel = {
      id: channelId,
      name: name.trim(),
      description: description.trim() || `Groupe d'équipe ${name.trim()} - Krukov Tek`,
      isDirectMessage: false,
      teamType,
      isPrivate,
      encrypted: true,
      securityLevel: isPrivate ? 'restricted' : 'standard',
      participantIds: isPrivate ? selectedMembers : undefined
    };

    onCreateChannel(newChannel);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-stone-300 overflow-hidden text-left my-auto">
        
        {/* Header */}
        <div className="p-4 bg-stone-950 text-white flex items-center justify-between border-b border-stone-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#541515] border border-amber-500/40 text-white flex items-center justify-center font-bold">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-white">
                Nouveau Groupe d'Équipe
              </h3>
              <p className="text-[11px] text-stone-400">Canal public d'équipe ou groupe privé scellé</p>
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

        {/* Form */}
        <form onSubmit={handleCreate} className="p-4 sm:p-5 space-y-4 text-xs">
          
          {/* Channel Name */}
          <div className="space-y-1">
            <label className="font-bold text-stone-900 block">
              Nom du Groupe d'Équipe *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="ex: Binôme Solaire Antsirabe Sud"
              className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-xl focus:ring-1 focus:ring-[#541515] outline-none text-xs"
            />
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label className="font-bold text-stone-900 block">
              Objectif / Description de l'Intervention
            </label>
            <input
              type="text"
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="ex: Suivi installation 15kWp hôtel thermal"
              className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-xl focus:ring-1 focus:ring-[#541515] outline-none text-xs"
            />
          </div>

          {/* Department / Team Category */}
          <div className="space-y-1">
            <label className="font-bold text-stone-900 block">
              Département / Équipe assignée
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'terrain', label: 'Équipe Terrain' },
                { id: 'atelier', label: 'Atelier & R&D' },
                { id: 'secretariat', label: 'Direction & Bureau' },
                { id: 'logistique', label: 'Logistique & Stock' }
              ].map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTeamType(t.id as any)}
                  className={`p-2 rounded-xl text-left font-bold transition flex items-center justify-between cursor-pointer border ${
                    teamType === t.id 
                      ? 'bg-[#541515] text-white border-[#541515] shadow-xs' 
                      : 'bg-stone-50 text-stone-700 hover:bg-stone-100 border-stone-200'
                  }`}
                >
                  <span>{t.label}</span>
                  {teamType === t.id && <Check className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          </div>

          {/* Privacy Switcher */}
          <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {isPrivate ? <Lock className="w-4 h-4 text-[#541515]" /> : <Globe className="w-4 h-4 text-emerald-600" />}
                <span className="font-bold text-stone-900">
                  {isPrivate ? 'Groupe Privé Scellé (Membres invités uniquement)' : 'Salon d\'Équipe Ouvert'}
                </span>
              </div>
              <input
                type="checkbox"
                id="isPrivateToggle"
                checked={isPrivate}
                onChange={e => setIsPrivate(e.target.checked)}
                className="w-4 h-4 text-[#541515] rounded cursor-pointer accent-[#541515]"
              />
            </div>
            <p className="text-[11px] text-stone-500">
              {isPrivate 
                ? 'Seuls les collègues sélectionnés ci-dessous pourront lire et envoyer des messages (Chiffrement strict).'
                : 'Visible par tous les employés autorisés du département sélectionné.'}
            </p>
          </div>

          {/* Member Selection if Private */}
          {isPrivate && (
            <div className="space-y-1.5 animate-in fade-in duration-200">
              <label className="font-bold text-stone-900 block flex items-center justify-between">
                <span>Membres autorisés ({selectedMembers.length})</span>
                <span className="text-[10px] text-stone-400 font-normal">Vous êtes inclus d'office</span>
              </label>
              <div className="max-h-36 overflow-y-auto border border-stone-200 rounded-xl p-1.5 space-y-1 bg-stone-50">
                {userAccounts.map(u => {
                  const isSelected = selectedMembers.includes(u.id);
                  const isSelf = u.id === currentUser.id;
                  return (
                    <div
                      key={u.id}
                      onClick={() => !isSelf && toggleMember(u.id)}
                      className={`p-1.5 rounded-lg flex items-center justify-between transition cursor-pointer ${
                        isSelected 
                          ? 'bg-emerald-100/80 text-emerald-950 font-bold border border-emerald-300' 
                          : 'hover:bg-stone-200/60 text-stone-700'
                      } ${isSelf ? 'opacity-80 cursor-default' : ''}`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <div className="w-6 h-6 rounded-full bg-stone-800 text-amber-400 flex items-center justify-center font-bold text-[10px]">
                          {u.name[0]}
                        </div>
                        <div className="truncate">
                          <span className="text-xs block truncate">{u.name} {isSelf && '(Vous)'}</span>
                          <span className="text-[10px] text-stone-500 block truncate">{u.role}</span>
                        </div>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-emerald-700 shrink-0 mr-1" />}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-stone-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-stone-600 hover:bg-stone-100 rounded-xl font-bold transition cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-5 py-2 bg-[#541515] hover:bg-[#3f0f0f] disabled:bg-stone-300 text-white font-black rounded-xl transition cursor-pointer shadow-md disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Créer le Groupe</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}
