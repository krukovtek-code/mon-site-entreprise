import React, { useState } from 'react';
import { 
  X, 
  Search, 
  Wifi, 
  Sun, 
  Zap, 
  Camera, 
  Cpu, 
  Radio, 
  Copy, 
  Check, 
  Send, 
  BookOpen, 
  ShieldCheck, 
  AlertTriangle, 
  Layers, 
  Wrench,
  ChevronRight,
  Terminal,
  Activity,
  HardDrive
} from 'lucide-react';

export interface TechMemoItem {
  id: string;
  category: 'reseau' | 'solaire' | 'electricite' | 'camera' | 'capteurs';
  subcategory: string;
  title: string;
  badge: string;
  summary: string;
  keyPoints: string[];
  diagnosticSteps: string[];
  defaultCredentials?: { ip: string; user?: string; pass?: string; port?: string };
  commandSnippet?: string;
  malagasyNote?: string;
}

export const TECHNICAL_MEMOS: TechMemoItem[] = [
  // 1. MIKROTIK
  {
    id: 'mikrotik-routeros',
    category: 'reseau',
    subcategory: 'MikroTik RouterOS & Switches',
    title: 'MikroTik RouterOS & Winbox Setup',
    badge: 'MikroTik / Winbox',
    summary: 'Configuration standard des routeurs hEX, RB, CCR et commutation réseau.',
    defaultCredentials: {
      ip: '192.168.88.1 (ou adresse MAC via Winbox)',
      user: 'admin',
      pass: '(vide par défaut)',
      port: 'Winbox: 8291 / Web: 80 / SSH: 22'
    },
    keyPoints: [
      'Toujours utiliser Winbox en mode recherche MAC si l\'IP est inaccessible.',
      'Désactiver les services non sécurisés : /ip service disable telnet,ftp,api.',
      'Sauvegarde obligatoire avant modification : /system backup save name=NomChantier.',
      'Vérifier la température CPU et voltage : /system health print.'
    ],
    diagnosticSteps: [
      '1. Vérifier si le voyant ACT/PWR clignote normalement.',
      '2. Si bloqué, faire un Netinstall ou Reset matériel (bouton Reset enfoncé 5s au branchement pour config par défaut, 15s pour Netinstall).',
      '3. Tester la passerelle : /tool ping 8.8.8.8 count=4.'
    ],
    commandSnippet: '/ip address print\n/interface wireless print\n/tool ping 8.8.8.8\n/export file=config_backup',
    malagasyNote: 'Fanamarihana: Raha tsy afaka miditra amin\'ny Winbox dia ampiasao ny MAC Address. Aza adinoina ny manao backup alohan\'ny fanovana.'
  },

  // 2. TENDA & TP-LINK
  {
    id: 'tenda-tplink-wifi',
    category: 'reseau',
    subcategory: 'TP-Link & Tenda Wi-Fi / AP',
    title: 'Routeurs & Points d\'Accès Tenda / TP-Link',
    badge: 'Tenda / TP-Link',
    summary: 'Paramétrage des accès Wi-Fi, répéteurs, points d\'accès bureau et bornes clients.',
    defaultCredentials: {
      ip: 'TP-Link: 192.168.0.1 ou 192.168.1.1 (tplinkwifi.net) | Tenda: 192.168.0.1 (tendawifi.com)',
      user: 'admin',
      pass: 'admin (ou défini au 1er démarrage)'
    },
    keyPoints: [
      'Choix des canaux 2.4 GHz : Utiliser exclusivement 1, 6 ou 11 (largeur 20 MHz pour limiter les interférences à Madagascar).',
      'En mode Point d\'accès (AP), DÉSACTIVER le serveur DHCP pour éviter les conflits d\'IP avec le routeur principal.',
      'Sécurité recommandée : WPA2-PSK (AES) avec clé robuste min 10 caractères.'
    ],
    diagnosticSteps: [
      '1. Si conflit réseau : vérifier si deux serveurs DHCP tournent sur la même plage.',
      '2. Déconnecter/reconnecter le câble LAN sur le port LAN (pas WAN en mode AP pur).',
      '3. Reset usine : maintenir le bouton WPS/RESET pendant 8 à 10 secondes.'
    ],
    commandSnippet: 'IPconfig /release && IPconfig /renew (sur PC Windows de test)',
    malagasyNote: 'Fanamarihana: Rehefa atao Point d\'Accès (AP) ny routeur dia vonoy ny DHCP Server mba tsy hisy fifandirana amin\'ny routeur lehibe.'
  },

  // 3. CPE OUTDOOR (PTP / PTMP)
  {
    id: 'cpe-outdoor-ptp',
    category: 'reseau',
    subcategory: 'CPE & Faisceaux Hertziens Outdoor',
    title: 'CPE Outdoor & Ponts Sans-Fil (PTP / PTMP)',
    badge: 'CPE 2.4G/5GHz',
    summary: 'Installation et alignement des antennes extérieures longue portée (Tenda Beli, TP-Link Pharos, Ubiquiti).',
    defaultCredentials: {
      ip: '192.168.0.254 (Tenda CPE / TP-Link CPE210/510) ou 192.168.1.20 (Ubiquiti)',
      user: 'admin',
      pass: 'admin'
    },
    keyPoints: [
      'Signal RSSI cible : Viser entre -55 dBm et -65 dBm (au-delà de -75 dBm la liaison est instable).',
      'Alimentation PoE : Attention au PoE Passif 24V vs PoE 48V standard. Ne jamais brancher de 48V sur un CPE 24V sous peine de griller la carte.',
      'Câblage : Utiliser du câble blindé FTP Cat5e/Cat6 extérieur résistant aux UV avec connecteurs métalliques reliés à la terre.'
    ],
    diagnosticSteps: [
      '1. Vérifier la visibilité directe (zone de Fresnel dégagée de tout arbre ou toiture).',
      '2. Ajuster l\'azimut horizontal puis l\'élévation verticale avec le BIP sonore ou l\'indicateur LED de signal arrière.',
      '3. Fixer fermement les brides pour éviter le déréglage par grand vent.'
    ],
    commandSnippet: 'Ping continu : ping -t 192.168.0.254 pendant l\'alignement',
    malagasyNote: 'Fanamarihana: Tandremo ny famatsiana PoE (24V sa 48V). Tokony ho eo anelanelan\'ny -55dBm sy -65dBm ny herin\'ny signal.'
  },

  // 4. CAMÉRAS DE SURVEILLANCE CCTV / IP
  {
    id: 'cctv-camera-ip',
    category: 'camera',
    subcategory: 'Vidéosurveillance & CCTV IP',
    title: 'Caméras IP PoE, NVR & Dômes Extérieurs',
    badge: 'Caméras / NVR',
    summary: 'Déploiement des caméras IP (Hikvision, Dahua, Uniview, TP-Link Tapo/Vigi).',
    defaultCredentials: {
      ip: 'Hikvision: 192.168.1.64 | Dahua: 192.168.1.108 | Uniview: 192.168.1.13',
      user: 'admin',
      pass: 'Mot de passe sécurisé exigé à l\'activation',
      port: 'RTSP: 554 / HTTP: 80 / ONVIF: 8000 ou 8899'
    },
    keyPoints: [
      'Étanchéité impérative : Monter le presse-étoupe étanche en caoutchouc sur le connecteur RJ45.',
      'Alimentation : Switch PoE 802.3af/at (48V). Vérifier le budget puissance total (ex: 15W par caméra PTZ ou IR puissant).',
      'Compression : Activer H.265 / H.265+ pour diviser par 2 la bande passante et l\'espace de stockage disque NVR.'
    ],
    diagnosticSteps: [
      '1. Si caméra hors ligne : vérifier la diode PoE sur le switch et la tension 48V.',
      '2. Nettoyer la coupole ou la vitre devant les LED infrarouges (la poussière crée un voile blanc nocturne).',
      '3. Tester le flux en direct via VLC : rtsp://admin:password@IP:554/stream1.'
    ],
    commandSnippet: 'rtsp://admin:MDP@192.168.1.64:554/Streaming/Channels/101',
    malagasyNote: 'Fanamarihana: Ataovy tsara ny presse-étoupe fiarovana amin\'ny rano amin\'ny tariby RJ45 ivelany mba tsy hidiran\'ny orana.'
  },

  // 5. PANNES SOLAIRES & ONDULEURS
  {
    id: 'panne-solaire-diagnostic',
    category: 'solaire',
    subcategory: 'Photovoltaïque & Onduleurs Hybrides',
    title: 'Diagnostic Panne Solaire, Onduleurs & Batteries',
    badge: 'Photovoltaïque / Batteries',
    summary: 'Résolution des pannes d\'onduleurs solaires (Growatt, Must, Felicity, Voltronic, Victron) et parcs batteries.',
    keyPoints: [
      'Tension à vide (Voc) vs Tension en charge (Vmp) : Si Voc est normale mais la tension s\'effondre en charge, suspecter une diode bypass HS ou un câble mal serré.',
      'Parc Batterie 48V (4x 12V Plomb ou LiFePO4) : Mesurer chaque batterie individuellement. Un écart > 0.3V indique un déséquilibre critique.',
      'Onduleur Erreur Surcharge / Overload : Déconnecter les charges lourdes (chauffe-eau, pompe) et redémarrer.',
      'Protection Parafoudre & Fusible DC : Vérifier le voyant vert du parafoudre parafoudre DC (si rouge = cartouche détruite par la foudre).'
    ],
    diagnosticSteps: [
      '1. Couper le disjoncteur AC Output, puis AC Input, puis DC PV, et enfin DC Batterie pour redémarrage à froid.',
      '2. Rallumer dans l\'ordre : 1. Batterie -> 2. Onduleur démarre -> 3. DC Solaire -> 4. AC Output.',
      '3. Mesurer la tension d\'entrée PV au multimètre sur le bornier de l\'onduleur.'
    ],
    commandSnippet: 'Vérifier tension string PV (ex: 4 panneaux 400W en série = ~160V DC)',
    malagasyNote: 'Fanamarihana: Fomba famelomana milina solar: 1. Batterie aloha -> 2. Andraso mirehitra ny onduleur -> 3. Ampidiro ny Panneau solaire -> 4. Alefaso ny jiro ao an-trano.'
  },

  // 6. ÉLECTRICITÉ & CÂBLAGE
  {
    id: 'electricite-normes-cables',
    category: 'electricite',
    subcategory: 'Tableaux Électriques & Câblage',
    title: 'Sections de Câbles, Disjoncteurs & Mise à la Terre',
    badge: 'Électricité / Câblage',
    summary: 'Règles de sécurité pour installations électriques BT (Basse Tension) et coffrets DC.',
    keyPoints: [
      'Section 1.5 mm² : Éclairage LED et signalisation (Disjoncteur 10A / 16A max).',
      'Section 2.5 mm² : Prises de courant standard 230V (Disjoncteur 16A / 20A).',
      'Section 4 mm² à 6 mm² : Lignes puissance, climatiseurs, onduleurs 3kVA à 5kVA (Disjoncteur 25A / 32A).',
      'Section 16 mm² à 35 mm² : Liaisons batterie DC 24V/48V (Courant > 80A-150A, câbles souples renforcés).',
      'Différentiel 30mA : Obligatoire sur tous les départs habitations pour la protection des personnes.',
      'Résistance de Terre : Doit être < 10 Ohms mesurée au telluromètre sur piquet cuivre.'
    ],
    diagnosticSteps: [
      '1. Serrer tous les borniers au tournevis dynamométrique (les faux contacts sont la 1ère cause d\'échauffement).',
      '2. Vérifier l\'absence de tension (VAT) avant toute intervention.',
      '3. Tester le bouton TEST (T) du disjoncteur différentiel mensuellement.'
    ],
    commandSnippet: 'Loi d\'Ohm : P = U × I | Chute de tension max autorisée = 3% en DC',
    malagasyNote: 'Fanamarihana: Henjano tsara ny vis rehetra amin\'ny disjoncteur sy tableau mba hisorohana ny hafanana be sy ny fipoahana.'
  },

  // 7. CAPTEURS IOT & MODBUS RS485
  {
    id: 'capteurs-rs485-modbus',
    category: 'capteurs',
    subcategory: 'Instrumentation & Capteurs Industriels',
    title: 'Capteurs Électroniques, Sondes Température & RS485',
    badge: 'Capteurs / RS485',
    summary: 'Branchement des sondes de courant Hall, sondes thermiques et bus de communication.',
    keyPoints: [
      'Bus RS485 / Modbus RTU : Respecter scrupuleusement la polarité A+ (D+) et B- (D-). Résistance de fin de ligne 120Ω si câble > 50m.',
      'Sondes Température NTC/PT100 : Toujours plaquer la sonde sur la cosse positive du bloc batterie le plus chaud.',
      'Shunts DC et capteurs à effet Hall : Respecter le sens de la flèche du courant (Source -> Charge).',
      'Capteurs de Mouvement PIR : Éviter d\'orienter vers une source de chaleur directe ou soleil.'
    ],
    diagnosticSteps: [
      '1. Vérifier la tension d\'alimentation du capteur (5V, 12V ou 24V DC régulé).',
      '2. Inverser A+ et B- si aucune communication Modbus ne répond.',
      '3. Vérifier le Baudrate (généralement 9600 bps, 8-N-1).'
    ],
    commandSnippet: 'Modbus RTU: Baudrate 9600, Parity None, Data 8, Stop 1, Slave ID = 1',
    malagasyNote: 'Fanamarihana: Amin\'ny RS485, raha tsy mamaly ny sensor dia andramo avadika ny tariby A+ sy B- ary zahao ny Baudrate.'
  }
];

interface TechnicalMemoModalProps {
  onClose: () => void;
  onInsertToChat?: (text: string) => void;
}

export default function TechnicalMemoModal({ onClose, onInsertToChat }: TechnicalMemoModalProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeMemoId, setActiveMemoId] = useState<string>(TECHNICAL_MEMOS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredMemos = TECHNICAL_MEMOS.filter(memo => {
    const matchesCategory = selectedCategory === 'all' || memo.category === selectedCategory;
    const matchesSearch = searchQuery === '' || 
      memo.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      memo.subcategory.toLowerCase().includes(searchQuery.toLowerCase()) ||
      memo.badge.toLowerCase().includes(searchQuery.toLowerCase()) ||
      memo.keyPoints.some(k => k.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const activeMemo = TECHNICAL_MEMOS.find(m => m.id === activeMemoId) || filteredMemos[0] || TECHNICAL_MEMOS[0];

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSendToChat = (memo: TechMemoItem) => {
    if (!onInsertToChat) return;
    const messageContent = `[FICHE TECHNIQUE KRUKOV TEK: ${memo.title}]\n` +
      `Résumé: ${memo.summary}\n` +
      (memo.defaultCredentials ? `Accès: IP ${memo.defaultCredentials.ip} | User: ${memo.defaultCredentials.user || '-'} | Mdp: ${memo.defaultCredentials.pass || '-'}\n` : '') +
      `Points clés:\n${memo.keyPoints.slice(0, 3).map(k => `- ${k}`).join('\n')}\n` +
      (memo.malagasyNote ? `Malagasy: ${memo.malagasyNote}` : '');

    onInsertToChat(messageContent);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-4xl max-h-[92vh] rounded-2xl shadow-2xl border border-stone-300 flex flex-col overflow-hidden text-left my-auto">
        
        {/* Modal Top Header */}
        <div className="p-4 bg-stone-950 text-white flex items-center justify-between border-b border-stone-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center font-bold">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                <span>Mémos & Guides d'Intervention Technique</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono">Terrain & Support</span>
              </h2>
              <p className="text-[11px] text-stone-400">
                MikroTik, Tenda, TP-Link, CPE, Caméras IP, Solaire, Électricité, Capteurs IoT & Diagnostic Malagasy
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-white hover:bg-stone-800 rounded-xl transition cursor-pointer"
            title="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter and Search Bar */}
        <div className="p-3 bg-stone-100 border-b border-stone-200 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between shrink-0">
          {/* Category Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            {[
              { id: 'all', label: 'Tous les mémos', icon: Layers },
              { id: 'reseau', label: 'Réseau / Wi-Fi', icon: Wifi },
              { id: 'solaire', label: 'Pannes Solaires', icon: Sun },
              { id: 'electricite', label: 'Électricité', icon: Zap },
              { id: 'camera', label: 'Caméras CCTV', icon: Camera },
              { id: 'capteurs', label: 'Capteurs / IoT', icon: Cpu }
            ].map(cat => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    selectedCategory === cat.id 
                      ? 'bg-[#541515] text-white shadow-xs' 
                      : 'bg-white text-stone-700 hover:bg-stone-200 border border-stone-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-stone-400" />
            <input
              type="text"
              placeholder="Rechercher IP, modèle, commande..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-stone-300 rounded-xl text-xs focus:ring-1 focus:ring-[#541515] outline-none"
            />
          </div>
        </div>

        {/* Content Split Pane (Left: Memo List, Right: Detailed Memo View) */}
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
          
          {/* Left Column: Memo Selector */}
          <div className="w-full md:w-72 border-r border-stone-200 overflow-y-auto p-2 space-y-1.5 bg-stone-50 shrink-0">
            {filteredMemos.length === 0 ? (
              <div className="p-4 text-center text-xs text-stone-400">
                Aucun mémo trouvé pour cette recherche.
              </div>
            ) : (
              filteredMemos.map(memo => {
                const isSelected = activeMemo.id === memo.id;
                return (
                  <button
                    key={memo.id}
                    type="button"
                    onClick={() => setActiveMemoId(memo.id)}
                    className={`w-full text-left p-2.5 rounded-xl transition flex items-start justify-between gap-2 cursor-pointer ${
                      isSelected 
                        ? 'bg-white border-2 border-[#541515] shadow-xs text-stone-950 font-bold' 
                        : 'bg-white/80 border border-stone-200 hover:bg-white text-stone-700'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-[9px] px-1.5 py-0.2 rounded font-bold font-mono bg-stone-100 text-stone-700 border border-stone-200">
                          {memo.badge}
                        </span>
                      </div>
                      <span className="text-xs font-bold block truncate text-stone-900">{memo.title}</span>
                      <p className="text-[10px] text-stone-500 truncate mt-0.5">{memo.summary}</p>
                    </div>
                    <ChevronRight className={`w-4 h-4 mt-2 shrink-0 ${isSelected ? 'text-[#541515]' : 'text-stone-300'}`} />
                  </button>
                );
              })
            )}
          </div>

          {/* Right Column: Active Memo Details */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-white">
            
            {/* Header & Quick Action Buttons */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#541515] block">
                  {activeMemo.subcategory}
                </span>
                <h3 className="text-base font-black text-stone-950">
                  {activeMemo.title}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Send into Chat Button */}
                {onInsertToChat && (
                  <button
                    type="button"
                    onClick={() => handleSendToChat(activeMemo)}
                    className="px-3 py-1.5 bg-[#541515] hover:bg-[#3f0f0f] text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                    title="Partager cette fiche dans le salon actif"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Partager au salon</span>
                  </button>
                )}

                {/* Copy Text Button */}
                <button
                  type="button"
                  onClick={() => handleCopyText(`${activeMemo.title}\n${activeMemo.summary}\n${activeMemo.keyPoints.join('\n')}`, activeMemo.id)}
                  className="p-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl transition cursor-pointer"
                  title="Copier les points clés"
                >
                  {copiedId === activeMemo.id ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Default Credentials / Access Box if applicable */}
            {activeMemo.defaultCredentials && (
              <div className="p-3.5 rounded-xl bg-stone-900 text-white font-mono text-xs space-y-1.5 shadow-xs">
                <div className="flex items-center justify-between text-amber-400 border-b border-stone-800 pb-1 text-[11px] font-bold">
                  <span className="flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5" />
                    <span>Accès & Identifiants par Défaut</span>
                  </span>
                  <span className="text-[10px] text-stone-400">Usine / Déballage</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                  <div>
                    <span className="text-stone-400">Adresse IP: </span>
                    <span className="text-emerald-400 font-bold">{activeMemo.defaultCredentials.ip}</span>
                  </div>
                  {activeMemo.defaultCredentials.user && (
                    <div>
                      <span className="text-stone-400">Utilisateur: </span>
                      <span className="text-white font-bold">{activeMemo.defaultCredentials.user}</span>
                    </div>
                  )}
                  {activeMemo.defaultCredentials.pass && (
                    <div>
                      <span className="text-stone-400">Mot de passe: </span>
                      <span className="text-amber-300 font-bold">{activeMemo.defaultCredentials.pass}</span>
                    </div>
                  )}
                  {activeMemo.defaultCredentials.port && (
                    <div>
                      <span className="text-stone-400">Ports: </span>
                      <span className="text-cyan-300">{activeMemo.defaultCredentials.port}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Key Technical Points */}
            <div className="space-y-2">
              <h4 className="text-xs font-black text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Points Clés & Règles d'Or sur Chantier</span>
              </h4>
              <div className="space-y-1.5">
                {activeMemo.keyPoints.map((point, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs text-stone-700 bg-stone-50 p-2.5 rounded-xl border border-stone-200/80">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#541515] mt-1.5 shrink-0" />
                    <p className="leading-relaxed">{point}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Diagnostic Protocol Steps */}
            <div className="space-y-2">
              <h4 className="text-xs font-black text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-amber-600" />
                <span>Protocole de Diagnostic & Dépannage</span>
              </h4>
              <div className="space-y-1.5">
                {activeMemo.diagnosticSteps.map((step, idx) => (
                  <div key={idx} className="text-xs text-stone-800 bg-amber-50/50 p-2.5 rounded-xl border border-amber-200/60 font-medium">
                    {step}
                  </div>
                ))}
              </div>
            </div>

            {/* Command snippet if available */}
            {activeMemo.commandSnippet && (
              <div className="p-3 rounded-xl bg-stone-950 text-stone-200 font-mono text-[11px] space-y-1">
                <span className="text-[10px] text-stone-400 font-bold block uppercase">Commandes Utiles / Tests</span>
                <pre className="whitespace-pre-wrap text-emerald-400">{activeMemo.commandSnippet}</pre>
              </div>
            )}

            {/* Malagasy Official Note */}
            {activeMemo.malagasyNote && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                  <span>Torolalana & Fampatsiahivana amin'ny teny Malagasy :</span>
                </div>
                <p className="italic text-emerald-900/90 leading-relaxed font-medium">
                  {activeMemo.malagasyNote}
                </p>
              </div>
            )}

          </div>

        </div>

        {/* Footer */}
        <div className="p-3 bg-stone-100 border-t border-stone-200 flex items-center justify-between text-xs text-stone-500 shrink-0">
          <span>Krukov Tek Base de Connaissances Technique • 7 Fiches terrain intégrées</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-stone-800 hover:bg-stone-900 text-white rounded-xl text-xs font-bold transition cursor-pointer"
          >
            Fermer le guide
          </button>
        </div>

      </div>
    </div>
  );
}
