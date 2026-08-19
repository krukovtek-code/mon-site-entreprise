import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { UserAccount, CompanySettings } from '../types';
import { Heart, ShieldCheck, Phone, MapPin, AlertTriangle, Award, CheckCircle2, PenTool } from 'lucide-react';

interface BadgeCardProps {
  user: UserAccount;
  settings: CompanySettings;
  format?: 'horizontal' | 'vertical' | 'duplex';
  showBack?: boolean;
  onOpenSignatureModal?: () => void;
}

export default function BadgeCard({
  user,
  settings,
  format = 'horizontal',
  showBack = false,
  onOpenSignatureModal
}: BadgeCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    const payload = JSON.stringify({
      krukov_badge: true,
      id: user.id,
      name: user.name,
      matricule: user.matricule,
      role: user.role,
      cin: user.cin || '',
      phone: user.phone || '',
      bloodGroup: user.bloodGroup || '',
      signed: Boolean(user.signatureDataUrl),
      pin: user.password
    });

    QRCode.toDataURL(payload, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 260,
      color: {
        dark: '#000000',
        light: '#ffffff'
      }
    })
      .then(url => setQrDataUrl(url))
      .catch(err => console.error('QR generation error', err));
  }, [user]);

  function getRoleLabel(role: string): string {
    switch (role) {
      case 'admin': return 'Directeur Général & Ingénieur';
      case 'secretariat': return 'Secrétariat & Gestion';
      case 'chef_equipe': return 'Chef d\'Équipe Technique';
      case 'equipe_terrain': return 'Technicien Équipe Terrain';
      case 'employe': return 'Technicien Spécialisé Atelier';
      case 'stagiaire': return 'Stagiaire en Ingénierie';
      default: return role;
    }
  }

  const defaultQualification = user.qualification || (
    user.role === 'admin' ? 'Ingénierie Électronique & Systèmes Solaires' :
    user.role === 'chef_equipe' ? 'Supervision Chantier & Habilitation Électrique' :
    user.role === 'equipe_terrain' ? 'Installations Réseaux & Énergie Solaire' :
    'Maintenance Électronique & Équipements'
  );

  // 1. FORMAT HORIZONTAL (Standard ISO CR-80 : 85.6mm x 53.98mm)
  if (format === 'horizontal') {
    return (
      <div 
        className="w-[85.6mm] h-[53.98mm] bg-white text-stone-900 border border-stone-800 rounded-md overflow-hidden relative flex flex-col justify-between select-none shadow-md print:shadow-none print:border print:border-stone-800 print:m-0 print:break-inside-avoid box-border text-left"
        style={{ width: '85.6mm', height: '53.98mm', minWidth: '85.6mm', minHeight: '53.98mm', maxHeight: '53.98mm' }}
      >
        {/* Top Accent Stripe */}
        <div className="bg-[#541515] text-white px-2 py-0.5 flex items-center justify-between border-b border-amber-400/80 shrink-0">
          <div className="flex items-center gap-1">
            <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            <span className="font-black text-[8.5px] tracking-tight uppercase">
              {settings.companyName || 'KRUKOV TEK'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[6.5px] font-mono">
            <span className="text-amber-300 font-bold uppercase tracking-wider">
              CARTE PROFESSIONNELLE AGRÉÉE
            </span>
            <span className="text-stone-300 bg-stone-900/60 px-1 rounded">2026-2027</span>
          </div>
        </div>

        {/* Center Content: Photo + Bio & Qualifications + QR Code & Digital Signature */}
        <div className="px-2 py-0.5 flex items-center justify-between gap-1.5 flex-1 min-h-0">
          
          {/* Photo & Blood Group Column */}
          <div className="flex flex-col items-center justify-center shrink-0 w-[20mm]">
            {user.photoUrl ? (
              <img
                src={user.photoUrl}
                alt={user.name}
                className="w-[17mm] h-[19mm] object-cover rounded border border-[#541515] shadow-xs"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-[17mm] h-[19mm] bg-stone-900 text-amber-400 rounded border border-stone-700 flex flex-col items-center justify-center font-bold text-xs font-mono shadow-xs">
                <span>{user.name.split(' ').map(n => n[0]).slice(0, 2).join('')}</span>
                <span className="text-[5px] text-stone-300 uppercase tracking-tighter">PHOTO</span>
              </div>
            )}

            <div className="flex items-center gap-1 mt-0.5">
              {user.bloodGroup && (
                <span className="px-1 py-0 bg-rose-100 border border-rose-300 text-rose-900 text-[6px] font-bold font-mono rounded">
                  {user.bloodGroup}
                </span>
              )}
              <span className="px-1 py-0 bg-emerald-100 border border-emerald-300 text-emerald-900 text-[5.5px] font-bold uppercase rounded">
                ACTIF
              </span>
            </div>
          </div>

          {/* Identity, Qualifications & Details Column */}
          <div className="flex-1 min-w-0 pr-0.5 flex flex-col justify-center space-y-0.2">
            <div>
              <h4 className="font-black text-stone-950 text-[9px] uppercase leading-tight truncate">
                {user.name}
              </h4>
              <span className="inline-block px-1 py-0 bg-stone-900 text-white rounded text-[5.8px] font-bold uppercase tracking-wide">
                {getRoleLabel(user.role)}
              </span>
            </div>

            <p className="text-[5.8px] text-stone-600 font-medium truncate leading-tight">
              {defaultQualification}
            </p>

            <div className="text-[5.8px] space-y-0.2 text-stone-600 font-mono pt-0.5 border-t border-stone-200">
              <div className="flex justify-between">
                <span className="text-stone-400">Matricule :</span>
                <span className="font-bold text-stone-900">{user.matricule}</span>
              </div>
              {user.cin && (
                <div className="flex justify-between">
                  <span className="text-stone-400">N° C.I.N :</span>
                  <span className="font-bold text-stone-900">{user.cin}</span>
                </div>
              )}
              {user.phone && (
                <div className="flex justify-between">
                  <span className="text-stone-400">Tél Agent :</span>
                  <span className="font-bold text-stone-900">{user.phone}</span>
                </div>
              )}
              {user.emergencyContactPhone && (
                <div className="flex justify-between text-rose-950 font-bold">
                  <span>Urgence :</span>
                  <span>{user.emergencyContactPhone}</span>
                </div>
              )}
            </div>
          </div>

          {/* Scannable QR Code & Signature Column */}
          <div className="flex flex-col items-center justify-between shrink-0 w-[20mm] h-full py-0.5">
            <div className="flex flex-col items-center">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QR Pointage"
                  className="w-[14.5mm] h-[14.5mm] p-0.5 bg-white border border-stone-300 rounded shadow-xs"
                />
              ) : (
                <div className="w-[14.5mm] h-[14.5mm] bg-stone-100 rounded border border-stone-200 animate-pulse" />
              )}
              <span className="text-[4.8px] font-mono font-bold uppercase text-stone-600 tracking-tighter">
                SCAN POINTAGE
              </span>
            </div>

            {/* Digital Signature Badge Area */}
            <div className="w-full text-center border-t border-stone-200 pt-0.5">
              {user.signatureDataUrl ? (
                <div className="flex flex-col items-center">
                  <img
                    src={user.signatureDataUrl}
                    alt="Signature"
                    className="h-[5.5mm] max-w-[19mm] object-contain"
                  />
                  <span className="text-[4.5px] font-mono text-stone-500 uppercase tracking-tighter block -mt-0.5">
                    Signé le {user.signedDate || '2026'}
                  </span>
                </div>
              ) : (
                <div className="text-[4.5px] font-mono text-amber-700 bg-amber-50 rounded px-1 py-0.2 border border-amber-200">
                  Émargement requis
                </div>
              )}
            </div>

          </div>

        </div>

        {/* Bottom Micro Footer */}
        <div className="bg-stone-900 text-white px-2 py-0.5 flex items-center justify-between text-[5.5px] font-mono shrink-0">
          <span className="text-stone-300">Siège : Antsirabe • Madagascar</span>
          <span className="text-amber-400 font-bold">KT-SEC-{user.matricule}</span>
        </div>
      </div>
    );
  }

  // 2. FORMAT VERTICAL TOUR DE COU (53.98mm x 85.6mm)
  if (format === 'vertical') {
    return (
      <div 
        className="w-[53.98mm] h-[85.6mm] bg-white text-stone-900 border border-stone-800 rounded-md overflow-hidden relative flex flex-col justify-between select-none shadow-md print:shadow-none print:border print:border-stone-800 print:m-0 print:break-inside-avoid box-border text-center"
        style={{ width: '53.98mm', height: '85.6mm', minWidth: '53.98mm', minHeight: '85.6mm', maxHeight: '85.6mm' }}
      >
        {/* Lanyard Slot Hole Simulation Indicator */}
        <div className="pt-0.5 flex justify-center">
          <div className="w-3.5 h-1 rounded-full bg-stone-300 border border-stone-400 print:hidden" />
        </div>

        {/* Top Header */}
        <div className="bg-[#541515] text-white py-0.5 px-1.5 border-y border-amber-400/80 shrink-0">
          <h3 className="font-black text-[8.5px] uppercase tracking-tight text-white">
            {settings.companyName || 'KRUKOV TEK'}
          </h3>
          <div className="flex items-center justify-center gap-1 text-[5.5px] font-mono text-amber-300 uppercase font-bold tracking-wider">
            <span>CARTE PROFESSIONNELLE</span>
            <span>• 2026/27</span>
          </div>
        </div>

        {/* Photo, Name & Full Credentials */}
        <div className="px-1 py-0.5 flex flex-col items-center space-y-0.5 flex-1 justify-center min-h-0">
          {user.photoUrl ? (
            <img
              src={user.photoUrl}
              alt={user.name}
              className="w-[16mm] h-[18mm] object-cover rounded border border-[#541515] shadow-xs"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-[16mm] h-[18mm] bg-stone-900 text-amber-400 rounded border border-stone-700 flex flex-col items-center justify-center font-bold text-xs font-mono shadow-xs">
              <span>{user.name.split(' ').map(n => n[0]).slice(0, 2).join('')}</span>
              <span className="text-[5px] text-stone-300">PHOTO</span>
            </div>
          )}

          <div className="w-full">
            <h4 className="font-black text-stone-950 text-[8px] uppercase leading-tight truncate max-w-[50mm] mx-auto">
              {user.name}
            </h4>
            <span className="inline-block px-1 py-0 bg-stone-900 text-white rounded text-[5.2px] font-bold uppercase tracking-wide mt-0.2">
              {getRoleLabel(user.role)}
            </span>
          </div>

          <p className="text-[5.2px] text-stone-600 font-medium truncate max-w-[50mm] leading-tight">
            {defaultQualification}
          </p>

          <div className="text-[5.2px] font-mono text-stone-700 space-y-0.2 w-full px-1.5 text-left border-t border-stone-200 pt-0.5">
            <div className="flex justify-between">
              <span className="text-stone-400">Matricule :</span>
              <span className="font-bold text-stone-900">{user.matricule}</span>
            </div>
            {user.cin && (
              <div className="flex justify-between">
                <span className="text-stone-400">N° CIN :</span>
                <span className="font-bold text-stone-900">{user.cin}</span>
              </div>
            )}
            {user.phone && (
              <div className="flex justify-between">
                <span className="text-stone-400">Tél :</span>
                <span className="font-bold text-stone-900">{user.phone}</span>
              </div>
            )}
            {user.bloodGroup && (
              <div className="flex justify-between text-rose-900 font-bold">
                <span>Groupe Sanguin :</span>
                <span>{user.bloodGroup}</span>
              </div>
            )}
            {user.emergencyContactPhone && (
              <div className="flex justify-between text-rose-950 font-bold truncate">
                <span>Urgence :</span>
                <span>{user.emergencyContactPhone}</span>
              </div>
            )}
          </div>
        </div>

        {/* QR Code & Signature Section */}
        <div className="pb-0.5 px-1 flex items-center justify-around shrink-0 border-t border-stone-200 pt-0.5">
          <div className="flex flex-col items-center">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="QR Pointage"
                className="w-[13.5mm] h-[13.5mm] p-0.5 bg-white border border-stone-300 rounded shadow-xs"
              />
            ) : (
              <div className="w-[13.5mm] h-[13.5mm] bg-stone-100 rounded border border-stone-200" />
            )}
            <span className="text-[4.5px] font-mono font-bold uppercase text-stone-600 tracking-tighter">
              POINTAGE
            </span>
          </div>

          <div className="flex flex-col items-center max-w-[24mm]">
            {user.signatureDataUrl ? (
              <>
                <img
                  src={user.signatureDataUrl}
                  alt="Signature Titulaire"
                  className="h-[6mm] max-w-[22mm] object-contain"
                />
                <span className="text-[4.5px] font-mono text-stone-500 uppercase tracking-tighter -mt-0.5">
                  Signé ({user.signedDate || '2026'})
                </span>
              </>
            ) : (
              <div className="text-[4.5px] font-mono text-amber-800 bg-amber-50 border border-amber-200 rounded px-1 py-0.5">
                Signature requise
              </div>
            )}
          </div>
        </div>

        {/* Bottom Banner */}
        <div className="bg-stone-900 text-white py-0.5 text-[5px] font-mono uppercase tracking-wider shrink-0 flex justify-between px-2">
          <span>Antsirabe</span>
          <span>KT-SEC-{user.matricule}</span>
        </div>
      </div>
    );
  }

  // 3. FORMAT VERSO (DOS DE LA CARTE : RÈGLEMENTATION, EMIL ET DOUBLE SIGNATURE)
  if (showBack) {
    return (
      <div 
        className="w-[85.6mm] h-[53.98mm] bg-stone-50 text-stone-900 border border-stone-800 rounded-md overflow-hidden relative flex flex-col justify-between select-none shadow-md print:shadow-none print:border print:border-stone-800 print:m-0 print:break-inside-avoid box-border p-2 text-left"
        style={{ width: '85.6mm', height: '53.98mm', minWidth: '85.6mm', minHeight: '53.98mm', maxHeight: '53.98mm' }}
      >
        <div className="border-b border-stone-300 pb-0.5 flex justify-between items-center">
          <span className="text-[6.5px] font-bold uppercase tracking-wider text-[#541515]">
            CONDITIONS D'HABILITATION PROFESSIONNELLE
          </span>
          <span className="text-[5.5px] font-mono text-stone-500">KT-SEC-2026</span>
        </div>

        <div className="text-[5.5px] leading-tight text-stone-700 space-y-0.5 py-0.5">
          <p>• Ce badge officiel est strictement personnel et incessible. Propriété exclusive de KRUKOV TEK Antsirabe.</p>
          <p>• Port obligatoire et visible sur tout chantier, atelier, mission et intervention technique.</p>
          <p>• En cas de découverte, perte ou urgence, contacter immédiatement la Direction Générale.</p>
        </div>

        <div className="bg-white border border-stone-200 rounded p-1 text-[5.5px] space-y-0.2 font-mono">
          <div className="flex justify-between font-bold text-stone-900">
            <span>Siège Social :</span>
            <span>Lot 0704b41BIS ANTSEVA, Antsirabe</span>
          </div>
          <div className="flex justify-between text-stone-700">
            <span>Ligne Urgence Atelier :</span>
            <span className="font-bold text-rose-900">{settings.phone || '033 51 848 75'} / 038 85 430 13</span>
          </div>
          <div className="flex justify-between text-stone-600">
            <span>Email :</span>
            <span>{settings.email || 'krukovtek@gmail.com'}</span>
          </div>
        </div>

        {/* Double Signatures on Verso: Employee & Direction */}
        <div className="border-t border-stone-300 pt-0.5 grid grid-cols-2 gap-2 items-center text-[5px] font-mono text-stone-600">
          <div className="border border-stone-200 bg-white rounded p-0.5 text-center flex flex-col items-center justify-center min-h-[7mm]">
            <span className="text-[4.5px] font-bold text-stone-500 uppercase block">Signature du Titulaire</span>
            {user.signatureDataUrl ? (
              <img
                src={user.signatureDataUrl}
                alt="Signature Agent"
                className="h-[5mm] max-w-[30mm] object-contain"
              />
            ) : (
              <span className="text-[4.5px] text-amber-700 italic">Non émargé</span>
            )}
          </div>

          <div className="border border-stone-200 bg-white rounded p-0.5 text-center flex flex-col items-center justify-center min-h-[7mm]">
            <span className="text-[4.5px] font-bold text-stone-800 uppercase block">Direction Krukov Tek</span>
            <span className="text-[5px] font-bold text-[#541515]">Anderson TSINJO</span>
            <span className="text-[4px] text-stone-400">Cachet & Signature Électronique</span>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
