import React, { useState } from 'react';
import { Client } from '../types';
import { Users, Search, Plus, Mail, Phone, MapPin, Building, Edit2, Check, X, ArrowLeft } from 'lucide-react';

interface ClientsProps {
  clients: Client[];
  onAddClient: (client: Client) => Promise<void>;
  onUpdateClient: (client: Client) => Promise<void>;
}

export default function Clients({ clients, onAddClient, onUpdateClient }: ClientsProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  
  // Form State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [siret, setSiret] = useState('');
  const [vatNumber, setVatNumber] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  const resetForm = () => {
    setName('');
    setEmail('');
    setPhone('');
    setAddress('');
    setSiret('');
    setVatNumber('');
    setEditingClient(null);
    setShowAddForm(false);
  };

  const handleEdit = (client: Client) => {
    setEditingClient(client);
    setName(client.name);
    setEmail(client.email);
    setPhone(client.phone || '');
    setAddress(client.address || '');
    setSiret(client.siret || '');
    setVatNumber(client.vatNumber || '');
    setShowAddForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      const clientData: Client = {
        id: editingClient ? editingClient.id : `CLI-${Date.now().toString().slice(-6)}`,
        name,
        email,
        phone,
        address,
        siret,
        vatNumber,
      };

      if (editingClient) {
        await onUpdateClient(clientData);
      } else {
        await onAddClient(clientData);
      }
      resetForm();
      setErrorBanner('');
    } catch (err) {
      console.error(err);
      setErrorBanner("Erreur lors de la sauvegarde du client.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredClients = clients.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    c.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.siret && c.siret.includes(searchTerm))
  );

  return (
    <div className="max-w-6xl mx-auto space-y-6" id="clients-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-stone-200/60 pb-5 text-left">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-stone-950 flex items-center gap-2.5">
            <Users className="w-6 h-6 text-[#541515]" />
            Portefeuille Clients (CRM)
          </h1>
          <p className="text-sm text-stone-500 mt-1 font-medium">
            Gérez vos clients, coordonnées et informations de facturation indispensables.
          </p>
        </div>
        {!showAddForm && (
          <button
            onClick={() => { resetForm(); setShowAddForm(true); }}
            className="flex items-center gap-2 px-5 py-3 bg-[#541515] hover:bg-[#541515]/90 text-white rounded-xl text-xs font-bold shadow-md transition self-start sm:self-center cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nouveau Client
          </button>
        )}
      </div>

      {showAddForm ? (
        <div className="bg-white border border-stone-200/50 rounded-2xl p-6 shadow-sm space-y-4 text-left">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <h2 className="text-base font-black text-stone-900 flex items-center gap-2">
              <button onClick={resetForm} className="p-1 hover:bg-stone-100 rounded-lg text-stone-500 transition mr-1 cursor-pointer">
                <ArrowLeft className="w-4 h-4" />
              </button>
              {editingClient ? 'Modifier le Client' : 'Ajouter un Nouveau Client'}
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {errorBanner && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs font-bold">
                {errorBanner}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Nom du client / Raison sociale</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515]"
                  placeholder="Ex: Acme Corp ou Jean Dupont"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Adresse email principale</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515]"
                  placeholder="Ex: contact@acme.com"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Téléphone de contact</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515]"
                  placeholder="Ex: 033 00 000 00"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase mb-1">SIRET du client</label>
                <input
                  type="text"
                  value={siret}
                  onChange={e => setSiret(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515]"
                  placeholder="Ex: 123 456 789 00012 (Optionnel)"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-stone-700 uppercase mb-1">TVA Intracommunautaire du client</label>
                <input
                  type="text"
                  value={vatNumber}
                  onChange={e => setVatNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515]"
                  placeholder="Ex: FR 12 345678901 (Optionnel)"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Adresse postale complète (Facturation)</label>
                <textarea
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-stone-50/50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#541515]/10 focus:border-[#541515] h-20"
                  placeholder="Ex: Lot II B 12 Bis Antsirabe, Madagascar"
                  required
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-stone-100">
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 bg-[#541515] hover:bg-[#541515]/90 text-white text-xs font-bold rounded-xl shadow-sm transition disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? 'Enregistrement...' : 'Enregistrer le client'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <>
          {/* Recherche */}
          <div className="relative max-w-md text-left">
            <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-stone-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Rechercher par nom, e-mail, SIRET..."
              className="w-full pl-10 pr-4 py-2.5 border border-stone-200 rounded-xl text-xs bg-stone-50"
            />
          </div>

          {/* Client List Grid */}
          {filteredClients.length === 0 ? (
            <div className="bg-white border border-stone-200/50 rounded-2xl p-12 text-center text-stone-500 shadow-sm text-left">
              <Users className="w-12 h-12 text-stone-300 mx-auto mb-4" />
              <p className="font-bold text-stone-900 mb-1">Aucun client trouvé</p>
              <p className="text-xs text-stone-450">Commencez par ajouter votre premier client pour pouvoir créer des factures.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-left">
              {filteredClients.map(client => (
                <div
                  key={client.id}
                  className="bg-white border border-stone-200/60 hover:border-[#541515]/40 rounded-2xl p-5 shadow-sm hover:shadow transition flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-3xs font-mono font-bold text-[#541515] bg-[#541515]/5 px-2.5 py-1 rounded-lg">
                          {client.id}
                        </span>
                        <h3 className="text-sm font-black text-stone-900 mt-2">{client.name}</h3>
                      </div>
                      <button
                        onClick={() => handleEdit(client)}
                        className="p-1.5 text-stone-400 hover:text-[#541515] hover:bg-[#541515]/5 rounded-lg transition shrink-0 cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-1.5 text-sm text-gray-600">
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4 text-gray-400 shrink-0" />
                        <span className="truncate">{client.email}</span>
                      </div>
                      {client.phone && (
                        <div className="flex items-center gap-2">
                          <Phone className="w-4 h-4 text-gray-400 shrink-0" />
                          <span>{client.phone}</span>
                        </div>
                      )}
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
                        <span className="line-clamp-2 text-xs leading-relaxed">{client.address}</span>
                      </div>
                    </div>
                  </div>

                  {(client.siret || client.vatNumber) && (
                    <div className="border-t border-gray-50 mt-4 pt-3 grid grid-cols-2 gap-2 text-2xs font-mono text-gray-400">
                      {client.siret && (
                        <div>
                          <span className="block font-sans text-3xs uppercase font-medium text-gray-400">SIRET</span>
                          <span className="truncate block mt-0.5">{client.siret}</span>
                        </div>
                      )}
                      {client.vatNumber && (
                        <div>
                          <span className="block font-sans text-3xs uppercase font-medium text-gray-400">Numéro TVA</span>
                          <span className="truncate block mt-0.5">{client.vatNumber}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
