import React, { useState, useMemo } from 'react';
import { UserAccount, AccessLog, UserRole } from '../types';
import { Camera, Trash2, Heart, Phone, FileSpreadsheet, AlertCircle, CheckCircle, Search, DollarSign, X } from 'lucide-react';
import { formatAriary } from '../utils';

interface UserAccountsManagementProps {
  userAccounts: UserAccount[];
  accessLogs: AccessLog[];
  onAddUserAccount: (account: UserAccount) => Promise<void>;
  onUpdateUserAccount: (account: UserAccount) => Promise<void>;
  onToggleUserActive: (userId: string) => Promise<void>;
  onDeleteUserAccount?: (userId: string) => Promise<void>;
  currentUser: UserAccount;
}

export default function UserAccountsManagement({
  userAccounts,
  accessLogs,
  onAddUserAccount,
  onUpdateUserAccount,
  onToggleUserActive,
  onDeleteUserAccount,
  currentUser
}: UserAccountsManagementProps) {
  const [activeTab, setActiveTab] = useState<'accounts' | 'logs'>('accounts');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);

  // Search & Filters for Accounts
  const [accountSearch, setAccountSearch] = useState('');
  const [accountRoleFilter, setAccountRoleFilter] = useState<string>('all');
  const [accountStatusFilter, setAccountStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Form State
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('equipe_terrain');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [matricule, setMatricule] = useState('');
  const [cin, setCin] = useState('');
  const [qualification, setQualification] = useState('');
  
  // Health & Emergency fields
  const [bloodGroup, setBloodGroup] = useState<string>('O+');
  const [healthNotes, setHealthNotes] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string>('');

  // Compensation & Wage Rates (Admin only)
  const [hourlyRate, setHourlyRate] = useState<string>('');
  const [dailyRate, setDailyRate] = useState<string>('');
  const [monthlyBaseSalary, setMonthlyBaseSalary] = useState<string>('');
  const [rateType, setRateType] = useState<'horaire' | 'journalier' | 'mensuel'>('mensuel');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string>('');
  const [bannerMessage, setBannerMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [deleteConfirmUser, setDeleteConfirmUser] = useState<UserAccount | null>(null);

  // Filters for Access Logs
  const [logFilterRole, setLogFilterRole] = useState<string>('all');
  const [logFilterAction, setLogFilterAction] = useState<string>('all');
  const [logSearch, setLogSearch] = useState('');

  const isAdmin = currentUser.role === 'admin';

  const resetForm = () => {
    setUsername('');
    setPassword('');
    setName('');
    setRole('equipe_terrain');
    setPhone('');
    setEmail('');
    setMatricule('');
    setCin('');
    setQualification('');
    setBloodGroup('O+');
    setHealthNotes('');
    setEmergencyContactName('');
    setEmergencyContactPhone('');
    setPhotoUrl('');
    setHourlyRate('');
    setDailyRate('');
    setMonthlyBaseSalary('');
    setRateType('mensuel');
    setEditingUser(null);
    setFormError('');
    setShowAddModal(false);
  };

  const handleOpenCreate = () => {
    const year = new Date().getFullYear();
    const count = userAccounts.length + 1;
    setMatricule(`KT-${year}-${count.toString().padStart(3, '0')}`);
    setUsername('');
    setPassword('');
    setName('');
    setRole('equipe_terrain');
    setPhone('');
    setEmail('');
    setCin('');
    setQualification('');
    setBloodGroup('O+');
    setHealthNotes('');
    setEmergencyContactName('');
    setEmergencyContactPhone('');
    setPhotoUrl('');
    setHourlyRate('');
    setDailyRate('');
    setMonthlyBaseSalary('');
    setRateType('mensuel');
    setEditingUser(null);
    setFormError('');
    setShowAddModal(true);
  };

  const handleOpenEdit = (user: UserAccount) => {
    setEditingUser(user);
    setUsername(user.username);
    setPassword('');
    setName(user.name);
    setRole(user.role);
    setPhone(user.phone || '');
    setEmail(user.email || '');
    setMatricule(user.matricule);
    setCin(user.cin || '');
    setQualification(user.qualification || '');
    setBloodGroup(user.bloodGroup || 'O+');
    setHealthNotes(user.healthNotes || '');
    setEmergencyContactName(user.emergencyContactName || '');
    setEmergencyContactPhone(user.emergencyContactPhone || '');
    setPhotoUrl(user.photoUrl || '');
    setHourlyRate(user.hourlyRate !== undefined ? user.hourlyRate.toString() : '');
    setDailyRate(user.dailyRate !== undefined ? user.dailyRate.toString() : '');
    setMonthlyBaseSalary(user.monthlyBaseSalary !== undefined ? user.monthlyBaseSalary.toString() : '');
    setRateType(user.rateType || 'mensuel');
    setFormError('');
    setShowAddModal(true);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setFormError('La taille de la photo ne doit pas dépasser 2 Mo.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanUsername = username.trim().replace(/^@+/, '').toLowerCase();
    const cleanPassword = password.trim();
    const cleanName = name.trim();
    const cleanMatricule = matricule.trim().toUpperCase();
    const cleanEmail = email.trim().toLowerCase();
    const cleanCin = cin.trim();
    const cleanPhone = phone.trim();

    // 1. Mandatory base fields validation
    if (!cleanUsername) {
      setFormError("L'identifiant de connexion (Login) est obligatoire.");
      return;
    }

    if (!/^[a-z0-9._-]+$/.test(cleanUsername)) {
      setFormError("L'identifiant (Login) ne doit comporter que des lettres minuscules, chiffres, points, tirets ou underscores (sans espaces).");
      return;
    }

    if (!editingUser && (!cleanPassword || cleanPassword.length < 3)) {
      setFormError("Le mot de passe / code PIN doit comporter au moins 3 caractères.");
      return;
    }

    if (editingUser && cleanPassword && cleanPassword.length < 3) {
      setFormError("Le nouveau mot de passe / code PIN doit comporter au moins 3 caractères.");
      return;
    }

    if (!cleanName || cleanName.length < 2) {
      setFormError("Le nom complet doit comporter au moins 2 caractères.");
      return;
    }

    if (!cleanMatricule) {
      setFormError("Le numéro de matricule est obligatoire.");
      return;
    }

    // 2. Email format validation if provided
    if (cleanEmail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(cleanEmail)) {
        setFormError("L'adresse e-mail saisie n'a pas un format valide (ex: contact@krukovtek.mg).");
        return;
      }
    }

    // 3. Uniqueness validations (Login, Matricule, Email, CIN)
    const duplicateUsername = userAccounts.find(u => 
      u.username.toLowerCase() === cleanUsername && 
      (!editingUser || u.id !== editingUser.id)
    );
    if (duplicateUsername) {
      setFormError(`L'identifiant "@${cleanUsername}" est déjà attribué à ${duplicateUsername.name}.`);
      return;
    }

    const duplicateMatricule = userAccounts.find(u => 
      u.matricule.trim().toUpperCase() === cleanMatricule && 
      (!editingUser || u.id !== editingUser.id)
    );
    if (duplicateMatricule) {
      setFormError(`Le matricule "${cleanMatricule}" est déjà utilisé pour ${duplicateMatricule.name}.`);
      return;
    }

    // Check collision where login matches someone else's matricule
    const collisionWithMatricule = userAccounts.find(u => 
      u.matricule.trim().toLowerCase() === cleanUsername && 
      (!editingUser || u.id !== editingUser.id)
    );
    if (collisionWithMatricule) {
      setFormError(`L'identifiant "${cleanUsername}" entre en conflit avec le matricule de ${collisionWithMatricule.name}.`);
      return;
    }

    if (cleanEmail) {
      const duplicateEmail = userAccounts.find(u => 
        u.email && u.email.trim().toLowerCase() === cleanEmail && 
        (!editingUser || u.id !== editingUser.id)
      );
      if (duplicateEmail) {
        setFormError(`L'adresse e-mail "${cleanEmail}" est déjà associée au profil de ${duplicateEmail.name}.`);
        return;
      }
    }

    if (cleanCin) {
      const duplicateCin = userAccounts.find(u => 
        u.cin && u.cin.trim() === cleanCin && 
        (!editingUser || u.id !== editingUser.id)
      );
      if (duplicateCin) {
        setFormError(`Le CIN "${cleanCin}" est déjà attribué à ${duplicateCin.name}.`);
        return;
      }
    }

    // Parse compensation
    const parsedHourly = hourlyRate ? parseFloat(hourlyRate) : undefined;
    const parsedDaily = dailyRate ? parseFloat(dailyRate) : undefined;
    const parsedMonthly = monthlyBaseSalary ? parseFloat(monthlyBaseSalary) : undefined;

    setIsSubmitting(true);
    try {
      if (editingUser) {
        const updated: UserAccount = {
          ...editingUser,
          username: cleanUsername,
          password: cleanPassword || undefined,
          name: cleanName,
          role,
          phone: cleanPhone || undefined,
          email: cleanEmail || undefined,
          matricule: cleanMatricule,
          cin: cleanCin || undefined,
          qualification: qualification.trim() || undefined,
          bloodGroup: bloodGroup.trim() || undefined,
          healthNotes: healthNotes.trim() || undefined,
          emergencyContactName: emergencyContactName.trim() || undefined,
          emergencyContactPhone: emergencyContactPhone.trim() || undefined,
          photoUrl: photoUrl || undefined,
          hourlyRate: parsedHourly,
          dailyRate: parsedDaily,
          monthlyBaseSalary: parsedMonthly,
          rateType
        };
        await onUpdateUserAccount(updated);
        setBannerMessage({
          type: 'success',
          text: `Fiche et identifiants de ${updated.name} (@${updated.username}) mis à jour avec succès.`
        });
      } else {
        const newUser: UserAccount = {
          id: `USR-${Date.now().toString().slice(-6)}`,
          username: cleanUsername,
          password: cleanPassword,
          name: cleanName,
          role,
          phone: cleanPhone || undefined,
          email: cleanEmail || undefined,
          matricule: cleanMatricule,
          cin: cleanCin || undefined,
          qualification: qualification.trim() || undefined,
          bloodGroup: bloodGroup.trim() || undefined,
          healthNotes: healthNotes.trim() || undefined,
          emergencyContactName: emergencyContactName.trim() || undefined,
          emergencyContactPhone: emergencyContactPhone.trim() || undefined,
          photoUrl: photoUrl || undefined,
          hourlyRate: parsedHourly,
          dailyRate: parsedDaily,
          monthlyBaseSalary: parsedMonthly,
          rateType,
          active: true,
          createdDate: new Date().toISOString().split('T')[0]
        };
        await onAddUserAccount(newUser);
        setBannerMessage({
          type: 'success',
          text: `Compte collaborateur créé avec succès pour ${newUser.name} (@${newUser.username}).`
        });
      }
      resetForm();
      setTimeout(() => setBannerMessage(null), 6000);
    } catch (err) {
      console.error(err);
      setFormError(err instanceof Error ? err.message : "Erreur lors de l'enregistrement des modifications.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (userId: string, userName: string, currentActive: boolean) => {
    try {
      await onToggleUserActive(userId);
      setBannerMessage({
        type: 'success',
        text: `Statut du compte de ${userName} basculé en : ${!currentActive ? 'Actif' : 'Désactivé'}.`
      });
      setTimeout(() => setBannerMessage(null), 4000);
    } catch (err) {
      console.error(err);
      setBannerMessage({
        type: 'error',
        text: "Impossible de modifier le statut de l'utilisateur."
      });
    }
  };

  const handleDeleteUser = (user: UserAccount) => {
    if (user.id === currentUser.id || user.username.toLowerCase() === currentUser.username.toLowerCase()) {
      setBannerMessage({
        type: 'error',
        text: 'Action interdite : vous ne pouvez pas supprimer votre propre compte administrateur actif.'
      });
      setTimeout(() => setBannerMessage(null), 5000);
      return;
    }

    if (!onDeleteUserAccount) return;
    setDeleteConfirmUser(user);
  };

  const confirmDeleteUser = async () => {
    if (!deleteConfirmUser || !onDeleteUserAccount) return;
    const target = deleteConfirmUser;
    setDeleteConfirmUser(null);
    try {
      await onDeleteUserAccount(target.id);
      setBannerMessage({
        type: 'success',
        text: `Le compte de ${target.name} a été supprimé du système.`
      });
      setTimeout(() => setBannerMessage(null), 5000);
    } catch (err) {
      console.error(err);
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors de la suppression du compte.'
      });
    }
  };

  const getRoleBadge = (r: UserRole) => {
    switch (r) {
      case 'admin':
        return <span className="bg-stone-900 text-amber-400 font-bold px-2 py-0.5 rounded text-[9px] uppercase font-mono">Direction / Admin</span>;
      case 'secretariat':
        return <span className="bg-purple-100 text-purple-900 font-bold px-2 py-0.5 rounded text-[9px] uppercase">Secrétariat</span>;
      case 'chef_equipe':
        return <span className="bg-blue-100 text-blue-900 font-bold px-2 py-0.5 rounded text-[9px] uppercase">Chef d'Équipe</span>;
      case 'equipe_terrain':
        return <span className="bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded text-[9px] uppercase">Équipe Terrain</span>;
      case 'employe':
        return <span className="bg-stone-200 text-stone-900 font-bold px-2 py-0.5 rounded text-[9px] uppercase">Employé Atelier</span>;
      case 'stagiaire':
        return <span className="bg-emerald-100 text-emerald-900 font-bold px-2 py-0.5 rounded text-[9px] uppercase">Stagiaire</span>;
      default:
        return <span className="bg-stone-100 text-stone-700 px-2 py-0.5 rounded text-[9px] uppercase">{r}</span>;
    }
  };

  // Filtered Accounts
  const filteredAccounts = useMemo(() => {
    return userAccounts.filter(acc => {
      const matchesSearch = !accountSearch || 
        acc.name.toLowerCase().includes(accountSearch.toLowerCase()) ||
        acc.username.toLowerCase().includes(accountSearch.toLowerCase()) ||
        acc.matricule.toLowerCase().includes(accountSearch.toLowerCase()) ||
        (acc.phone && acc.phone.includes(accountSearch)) ||
        (acc.email && acc.email.toLowerCase().includes(accountSearch.toLowerCase())) ||
        (acc.cin && acc.cin.includes(accountSearch));

      const matchesRole = accountRoleFilter === 'all' || acc.role === accountRoleFilter;
      const matchesStatus = accountStatusFilter === 'all' || 
        (accountStatusFilter === 'active' && acc.active) || 
        (accountStatusFilter === 'inactive' && !acc.active);

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [userAccounts, accountSearch, accountRoleFilter, accountStatusFilter]);

  // Export Access Logs to CSV
  const handleExportLogsCSV = () => {
    const headers = ['ID Log', 'Date', 'Heure', 'Utilisateur', 'Nom', 'Role', 'Action', 'Statut', 'Details'];
    const rows = filteredLogs.map(l => [
      l.id,
      l.date,
      l.time,
      `"${l.username}"`,
      `"${l.name}"`,
      l.role,
      l.action,
      l.status,
      `"${(l.details || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `krukov_journal_acces_securite_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filtered Logs
  const filteredLogs = useMemo(() => {
    return accessLogs.filter(log => {
      const matchesRole = logFilterRole === 'all' || log.role === logFilterRole;
      const matchesAction = logFilterAction === 'all' || log.action === logFilterAction;
      const matchesSearch = !logSearch || 
        log.name.toLowerCase().includes(logSearch.toLowerCase()) ||
        log.username.toLowerCase().includes(logSearch.toLowerCase()) ||
        (log.details && log.details.toLowerCase().includes(logSearch.toLowerCase()));
      return matchesRole && matchesAction && matchesSearch;
    });
  }, [accessLogs, logFilterRole, logFilterAction, logSearch]);

  return (
    <div className="max-w-6xl mx-auto space-y-4 text-left font-sans text-stone-900" id="user-accounts-management-page">
      
      {/* Header */}
      <div className="bg-stone-900 text-stone-100 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-stone-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
              SÉCURITÉ, RH & CONTRÔLE D'ACCÈS
            </span>
            <span className="text-[10px] text-stone-400 font-mono">• Fiches Médicales & Rémunérations</span>
          </div>
          
          <h1 className="text-lg font-bold tracking-tight text-white uppercase">
            Gestion des Comptes & Historique des Accès
          </h1>
          
          <p className="text-xs text-stone-300">
            Gestion des identifiants, profils métiers, fiches de sécurité, salaires et traçabilité des connexions.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1.5 bg-stone-800 border border-stone-700 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab('accounts')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition cursor-pointer ${
              activeTab === 'accounts' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-300 hover:text-white'
            }`}
          >
            Comptes Collaborateurs ({userAccounts.length})
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition cursor-pointer ${
              activeTab === 'logs' ? 'bg-[#541515] text-white shadow-xs' : 'text-stone-300 hover:text-white'
            }`}
          >
            Journal d'Accès ({accessLogs.length})
          </button>
        </div>
      </div>

      {/* Global Feedback Banner */}
      {bannerMessage && (
        <div className={`p-3.5 rounded-xl text-xs font-bold flex items-center gap-2.5 border transition-all ${
          bannerMessage.type === 'success' 
            ? 'bg-emerald-50 text-emerald-900 border-emerald-300' 
            : 'bg-rose-50 text-rose-900 border-rose-300'
        }`}>
          {bannerMessage.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-700 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
          )}
          <span>{bannerMessage.text}</span>
        </div>
      )}

      {/* TAB 1: USER ACCOUNTS LIST */}
      {activeTab === 'accounts' && (
        <div className="space-y-4">
          
          {/* Action & Filter Bar */}
          <div className="bg-white border border-stone-200 rounded-xl p-3.5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Rechercher nom, login, matricule, CIN..."
                  value={accountSearch}
                  onChange={e => setAccountSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-[#541515]"
                />
              </div>

              <select
                value={accountRoleFilter}
                onChange={e => setAccountRoleFilter(e.target.value)}
                className="px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium cursor-pointer"
              >
                <option value="all">Tous les rôles</option>
                <option value="admin">Admin / Direction</option>
                <option value="secretariat">Secrétariat</option>
                <option value="chef_equipe">Chef d'Équipe</option>
                <option value="equipe_terrain">Équipe Terrain</option>
                <option value="employe">Employé Atelier</option>
                <option value="stagiaire">Stagiaire</option>
              </select>

              <select
                value={accountStatusFilter}
                onChange={e => setAccountStatusFilter(e.target.value as any)}
                className="px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium cursor-pointer"
              >
                <option value="all">Tous les statuts</option>
                <option value="active">Actifs uniquement</option>
                <option value="inactive">Désactivés uniquement</option>
              </select>
            </div>

            {isAdmin && (
              <button
                onClick={handleOpenCreate}
                className="px-3.5 py-2 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs shrink-0 flex items-center gap-1.5"
              >
                <span>+ Créer un Nouveau Compte</span>
              </button>
            )}
          </div>

          {/* Accounts Table */}
          <div className="bg-white border border-stone-200 rounded-xl shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-stone-100 text-stone-700 text-[10px] uppercase font-bold border-b border-stone-200">
                    <th className="px-3 py-2.5">Collaborateur</th>
                    <th className="px-3 py-2.5 font-mono">Matricule & Login</th>
                    <th className="px-3 py-2.5">Rôle & Métier</th>
                    <th className="px-3 py-2.5">Santé & Urgence</th>
                    <th className="px-3 py-2.5">Rémunération</th>
                    <th className="px-3 py-2.5 text-center">Statut</th>
                    {isAdmin && <th className="px-3 py-2.5 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 text-[11px] text-stone-900">
                  {filteredAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-stone-400">
                        Aucun compte collaborateur ne correspond aux critères de recherche.
                      </td>
                    </tr>
                  ) : (
                    filteredAccounts.map(user => (
                      <tr key={user.id} className="hover:bg-stone-50/80 transition">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2.5">
                            {user.photoUrl ? (
                              <img src={user.photoUrl} alt={user.name} className="w-9 h-9 rounded-lg object-cover border border-stone-300 shrink-0" referrerPolicy="no-referrer" />
                            ) : (
                              <div className="w-9 h-9 rounded-lg bg-stone-900 text-white flex items-center justify-center font-bold text-xs font-mono shrink-0">
                                {user.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                              </div>
                            )}
                            <div>
                              <p className="font-bold text-stone-950">{user.name}</p>
                              {user.cin && <p className="text-[9px] font-mono text-stone-400">CIN: {user.cin}</p>}
                              {user.phone && <p className="text-[9px] text-stone-500 font-mono">Tél: {user.phone}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          <div className="font-bold text-stone-800">{user.matricule}</div>
                          <div className="text-[10px] text-stone-500 font-bold">@{user.username}</div>
                          {user.email && <div className="text-[9px] text-stone-400 truncate max-w-[140px]">{user.email}</div>}
                        </td>
                        <td className="px-3 py-2.5">
                          {getRoleBadge(user.role)}
                          {user.qualification && <div className="text-[10px] text-stone-500 italic mt-0.5">{user.qualification}</div>}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <span className="px-1.5 py-0.2 bg-rose-100 text-rose-900 font-bold rounded text-[9px] font-mono">
                              Gr. {user.bloodGroup || 'N/A'}
                            </span>
                            {user.emergencyContactPhone && (
                              <span className="text-[10px] text-stone-600 font-mono">
                                Urg: {user.emergencyContactPhone}
                              </span>
                            )}
                          </div>
                          {user.emergencyContactName && (
                            <p className="text-[9px] text-stone-500 truncate max-w-xs mt-0.5">Contact: {user.emergencyContactName}</p>
                          )}
                          {user.healthNotes && (
                            <p className="text-[9px] text-stone-400 truncate max-w-xs italic">{user.healthNotes}</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-stone-700">
                          {user.monthlyBaseSalary ? (
                            <div>
                              <span className="font-bold text-stone-900">{formatAriary(user.monthlyBaseSalary)}</span>
                              <span className="text-[9px] text-stone-400 block">/mois (Base)</span>
                            </div>
                          ) : user.dailyRate ? (
                            <div>
                              <span className="font-bold text-stone-900">{formatAriary(user.dailyRate)}</span>
                              <span className="text-[9px] text-stone-400 block">/jour</span>
                            </div>
                          ) : user.hourlyRate ? (
                            <div>
                              <span className="font-bold text-stone-900">{formatAriary(user.hourlyRate)}</span>
                              <span className="text-[9px] text-stone-400 block">/heure</span>
                            </div>
                          ) : (
                            <span className="text-stone-400 italic text-[10px]">Non défini</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            disabled={!isAdmin || user.id === currentUser.id}
                            onClick={() => handleToggleStatus(user.id, user.name, user.active)}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${
                              user.active 
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' 
                                : 'bg-stone-200 text-stone-600 hover:bg-stone-300'
                            } ${!isAdmin || user.id === currentUser.id ? 'opacity-70 cursor-not-allowed' : ''}`}
                          >
                            {user.active ? 'Actif' : 'Désactivé'}
                          </button>
                        </td>
                        {isAdmin && (
                          <td className="px-3 py-2.5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleOpenEdit(user)}
                                className="px-2 py-1 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded text-[10px] font-bold transition cursor-pointer border border-stone-200"
                                title="Modifier la fiche collaborateur"
                              >
                                Modifier
                              </button>
                              {user.id !== currentUser.id && onDeleteUserAccount && (
                                <button
                                  onClick={() => handleDeleteUser(user)}
                                  className="p-1 hover:bg-rose-50 text-stone-400 hover:text-rose-700 rounded transition cursor-pointer"
                                  title="Supprimer définitivement le compte"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Modal: Create or Edit User */}
          {showAddModal && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
              <div className="bg-white rounded-2xl p-5 max-w-2xl w-full space-y-4 shadow-2xl text-left border border-stone-200 my-8 max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center border-b border-stone-200 pb-2.5">
                  <div>
                    <h3 className="font-bold text-stone-950 text-xs uppercase tracking-wider">
                      {editingUser ? `Fiche Collaborateur : ${editingUser.name}` : 'Créer un Nouvel Utilisateur'}
                    </h3>
                    <p className="text-[10px] text-stone-500">Identifiants, rôle système, fiche médicale et grille salariale.</p>
                  </div>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-stone-400 hover:text-stone-700 cursor-pointer p-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {formError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-900 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
                  
                  {/* Photo Upload Section */}
                  <div className="flex items-center gap-4 bg-stone-50 p-3 rounded-xl border border-stone-200">
                    <div className="relative w-16 h-16 rounded-xl overflow-hidden border-2 border-stone-300 shrink-0 bg-white flex items-center justify-center">
                      {photoUrl ? (
                        <img src={photoUrl} alt="Aperçu" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <Camera className="w-6 h-6 text-stone-400" />
                      )}
                    </div>
                    <div className="space-y-1 flex-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-700 block">
                        Photo d'Identité pour Badge Professionnel :
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="px-2.5 py-1 bg-stone-900 hover:bg-black text-white rounded text-[10px] font-bold cursor-pointer transition">
                          Choisir / Prendre Photo
                          <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                        </label>
                        {photoUrl && (
                          <button
                            type="button"
                            onClick={() => setPhotoUrl('')}
                            className="text-[10px] text-rose-700 hover:underline cursor-pointer"
                          >
                            Supprimer photo
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Identifiant de Connexion (Login) : *
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: jean.terrain"
                        value={username}
                        onChange={e => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono font-bold"
                        required
                      />
                      <span className="text-[9px] text-stone-400">Minuscules, chiffres et points uniquement</span>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        {editingUser ? 'Nouveau mot de passe / PIN (optionnel) :' : 'Mot de passe / Code PIN : *'}
                      </label>
                      <input
                        type="password"
                        placeholder={editingUser ? "Laisser vide pour conserver l'actuel" : "Ex: 2026pass"}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono font-bold"
                        required={!editingUser}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Nom complet & Prénom : *
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Jean Rakotomalala"
                        value={name}
                        onChange={e => setName(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Niveau de Rôle Système : *
                      </label>
                      <select
                        value={role}
                        onChange={e => setRole(e.target.value as UserRole)}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-bold cursor-pointer"
                      >
                        <option value="chef_equipe">Chef d'Équipe (Supervision chantiers, Rapports, Pointage)</option>
                        <option value="equipe_terrain">Équipe Terrain (Rapports journaliers, Alertes, Pointage)</option>
                        <option value="employe">Employé / Technicien Atelier (Pointage & Travaux)</option>
                        <option value="stagiaire">Stagiaire (Pointage personnel certifié)</option>
                        <option value="secretariat">Secrétariat (Factures, Devis, Clients, Badges)</option>
                        <option value="admin">Administrateur / Direction (Accès Total)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        N° Matricule KT : *
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: KT-2026-004"
                        value={matricule}
                        onChange={e => setMatricule(e.target.value.toUpperCase())}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono font-bold"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        CIN :
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: 101 221 004 892"
                        value={cin}
                        onChange={e => setCin(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Tél Collaborateur :
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: 034 11 222 33"
                        value={phone}
                        onChange={e => setPhone(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Adresse E-mail :
                      </label>
                      <input
                        type="email"
                        placeholder="Ex: jean.rakoto@krukovtek.mg"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                        Qualification / Spécialité :
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Installateur Solaire, Câbleur Réseau"
                        value={qualification}
                        onChange={e => setQualification(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                      />
                    </div>
                  </div>

                  {/* Compensation & Wage Section (ADMIN EDITABLE) */}
                  <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-stone-900 font-bold uppercase text-[10px]">
                      <DollarSign className="w-3.5 h-3.5 text-[#541515]" />
                      Paramètres de Rémunération & Tarification (Direction)
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[9px] font-bold text-stone-700 uppercase mb-0.5">
                          Type de Contrat / Base :
                        </label>
                        <select
                          value={rateType}
                          onChange={e => setRateType(e.target.value as any)}
                          className="w-full px-2 py-1.5 bg-white border border-stone-300 rounded text-xs font-medium cursor-pointer"
                        >
                          <option value="mensuel">Salaire Mensuel Fixe</option>
                          <option value="journalier">Tarif Journalier (Journalier)</option>
                          <option value="horaire">Taux Horaire (Heures)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[9px] font-bold text-stone-700 uppercase mb-0.5">
                          Salaire Mensuel de Base (Ar) :
                        </label>
                        <input
                          type="number"
                          placeholder="Ex: 650000"
                          value={monthlyBaseSalary}
                          onChange={e => setMonthlyBaseSalary(e.target.value)}
                          className="w-full px-2 py-1.5 bg-white border border-stone-300 rounded text-xs font-mono font-bold"
                          min="0"
                        />
                      </div>

                      <div>
                        <label className="block text-[9px] font-bold text-stone-700 uppercase mb-0.5">
                          Taux Journalier / Horaire (Ar) :
                        </label>
                        <div className="grid grid-cols-2 gap-1">
                          <input
                            type="number"
                            placeholder="Jour: 35000"
                            value={dailyRate}
                            onChange={e => setDailyRate(e.target.value)}
                            className="w-full px-1.5 py-1.5 bg-white border border-stone-300 rounded text-[11px] font-mono"
                            min="0"
                          />
                          <input
                            type="number"
                            placeholder="Heure: 5000"
                            value={hourlyRate}
                            onChange={e => setHourlyRate(e.target.value)}
                            className="w-full px-1.5 py-1.5 bg-white border border-stone-300 rounded text-[11px] font-mono"
                            min="0"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Health and Emergency Section */}
                  <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-rose-950 font-bold uppercase text-[10px]">
                      <Heart className="w-3.5 h-3.5 text-rose-700" />
                      Fiche Médicale de Sécurité & Urgence (Figure sur le Badge)
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[9px] font-bold text-stone-700 uppercase mb-0.5">
                          Groupe Sanguin :
                        </label>
                        <select
                          value={bloodGroup}
                          onChange={e => setBloodGroup(e.target.value)}
                          className="w-full px-2 py-1.5 bg-white border border-rose-300 rounded text-xs font-mono font-bold cursor-pointer"
                        >
                          <option value="O+">O+</option>
                          <option value="O-">O-</option>
                          <option value="A+">A+</option>
                          <option value="A-">A-</option>
                          <option value="B+">B+</option>
                          <option value="B-">B-</option>
                          <option value="AB+">AB+</option>
                          <option value="AB-">AB-</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[9px] font-bold text-stone-700 uppercase mb-0.5">
                          Nom Contact d'Urgence :
                        </label>
                        <input
                          type="text"
                          placeholder="Ex: Conjoint / Parent"
                          value={emergencyContactName}
                          onChange={e => setEmergencyContactName(e.target.value)}
                          className="w-full px-2 py-1.5 bg-white border border-rose-300 rounded text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-[9px] font-bold text-stone-700 uppercase mb-0.5">
                          Téléphone d'Urgence :
                        </label>
                        <input
                          type="text"
                          placeholder="Ex: 033 44 555 66"
                          value={emergencyContactPhone}
                          onChange={e => setEmergencyContactPhone(e.target.value)}
                          className="w-full px-2 py-1.5 bg-white border border-rose-300 rounded text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[9px] font-bold text-stone-700 uppercase mb-0.5">
                        Problèmes de santé / Allergies / Notes particulières :
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Allergie pénicilline, asthmatique, vertige en hauteur"
                        value={healthNotes}
                        onChange={e => setHealthNotes(e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-rose-300 rounded text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-stone-200">
                    <button
                      type="button"
                      onClick={resetForm}
                      className="px-3 py-1.5 border border-stone-200 rounded-lg text-xs text-stone-600 hover:bg-stone-50 cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-4 py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      {isSubmitting ? 'Enregistrement...' : editingUser ? 'Mettre à jour la fiche' : 'Créer le Compte'}
                    </button>
                  </div>

                </form>
              </div>
            </div>
          )}

          {/* Modal: Delete Confirmation */}
          {deleteConfirmUser && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl p-5 max-w-sm w-full space-y-4 shadow-xl border border-stone-200 text-left">
                <h3 className="text-sm font-bold text-stone-950">Confirmer la suppression</h3>
                <p className="text-xs text-stone-600">
                  Voulez-vous supprimer définitivement le compte de{' '}
                  <span className="font-bold text-stone-900">{deleteConfirmUser.name}</span> (@{deleteConfirmUser.username}) ?
                </p>
                <div className="flex justify-end gap-2 pt-2 border-t border-stone-200">
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmUser(null)}
                    className="px-3 py-1.5 border border-stone-200 rounded-lg text-xs text-stone-600 hover:bg-stone-50 cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={confirmDeleteUser}
                    className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

      {/* TAB 2: ACCESS & CONNECTION LOGS */}
      {activeTab === 'logs' && (
        <div className="space-y-4">
          
          {/* Top Filter Bar */}
          <div className="bg-white border border-stone-200 rounded-xl p-3.5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Rechercher utilisateur, login ou action..."
                value={logSearch}
                onChange={e => setLogSearch(e.target.value)}
                className="px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs max-w-xs focus:outline-none"
              />

              <select
                value={logFilterRole}
                onChange={e => setLogFilterRole(e.target.value)}
                className="px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium cursor-pointer"
              >
                <option value="all">Tous les rôles</option>
                <option value="admin">Admin / Direction</option>
                <option value="secretariat">Secrétariat</option>
                <option value="chef_equipe">Chef d'Équipe</option>
                <option value="equipe_terrain">Équipe Terrain</option>
                <option value="employe">Employé Atelier</option>
                <option value="stagiaire">Stagiaire</option>
              </select>

              <select
                value={logFilterAction}
                onChange={e => setLogFilterAction(e.target.value)}
                className="px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium cursor-pointer"
              >
                <option value="all">Toutes les actions</option>
                <option value="login">Connexions (Login)</option>
                <option value="logout">Déconnexions</option>
                <option value="pointage">Pointages d'heures</option>
                <option value="rapport_chantier">Rapports chantiers</option>
                <option value="incident_signale">Alertes problèmes</option>
                <option value="ordre_mission">Ordres de mission</option>
                <option value="creation_compte">Gestion comptes</option>
              </select>
            </div>

            <button
              onClick={handleExportLogsCSV}
              className="px-3.5 py-1.5 bg-stone-800 hover:bg-stone-700 text-white rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Exporter Journal d'Audit (CSV)
            </button>
          </div>

          {/* Logs Table */}
          <div className="bg-white border border-stone-200 rounded-xl shadow-xs overflow-hidden">
            <div className="p-3 border-b border-stone-200 flex justify-between items-center bg-stone-50">
              <h3 className="font-bold text-stone-900 text-xs uppercase tracking-wider">
                Journal d'Audit des Connexions & Activités ({filteredLogs.length})
              </h3>
              <span className="text-[10px] text-stone-500 font-mono">Horodatage certifié</span>
            </div>

            {filteredLogs.length === 0 ? (
              <div className="p-8 text-center text-stone-400 space-y-1">
                <p className="text-xs font-semibold">Aucun événement d'accès enregistré pour ces critères.</p>
                <p className="text-[10px]">Toutes les connexions futures seront tracées automatiquement ici.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-stone-100 text-stone-700 text-[10px] uppercase font-bold border-b border-stone-200">
                      <th className="px-3 py-2.5 font-mono">Date & Heure</th>
                      <th className="px-3 py-2.5">Utilisateur</th>
                      <th className="px-3 py-2.5">Rôle</th>
                      <th className="px-3 py-2.5">Action Effectuée</th>
                      <th className="px-3 py-2.5 text-center">Résultat</th>
                      <th className="px-3 py-2.5">Détails de l'événement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 text-[11px] text-stone-900">
                    {filteredLogs.map(log => (
                      <tr key={log.id} className="hover:bg-stone-50/80 transition">
                        <td className="px-3 py-2.5 font-mono text-stone-600">
                          <span className="font-semibold text-stone-900">{log.date}</span> à {log.time}
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-bold text-stone-950">{log.name}</p>
                          <p className="text-[9px] font-mono text-stone-500">@{log.username}</p>
                        </td>
                        <td className="px-3 py-2.5">
                          {getRoleBadge(log.role as UserRole)}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-stone-800 capitalize">
                          {log.action === 'login' ? 'Connexion au logiciel' :
                           log.action === 'logout' ? 'Déconnexion' :
                           log.action === 'pointage' ? "Pointage d'heures" :
                           log.action === 'rapport_chantier' ? 'Rapport journalier' :
                           log.action === 'incident_signale' ? 'Signalement problème' :
                           log.action === 'ordre_mission' ? 'Ordre de Mission' :
                           log.action === 'creation_compte' ? 'Gestion compte / RH' : log.action}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                            log.status === 'success' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                          }`}>
                            {log.status === 'success' ? 'Succès' : 'Échec'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-stone-600 text-[10px]">
                          {log.details || '—'}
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

    </div>
  );
}
