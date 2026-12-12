import React, { useState } from 'react';
import { Invoice, CompanySettings, Client } from '../types';
import { formatAriary, numberToWordsFR } from '../utils';
import { Printer, ArrowLeft, CheckCircle2, ShieldCheck, Phone, Mail, MapPin, Building2, CreditCard } from 'lucide-react';
import { buildCompanyFooterSummary, LEGAL_FOOTER_ARTICLES } from '../services/documentGenerator';

interface InvoicePrintProps {
  invoice: Invoice;
  settings: CompanySettings;
  client: Client | undefined;
  onClose: () => void;
}

export default function InvoicePrint({ invoice, settings, client, onClose }: InvoicePrintProps) {
  const [showAmountInWords, setShowAmountInWords] = useState(true);

  const handlePrint = () => {
    window.print();
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    const date = new Date(dateStr);
    return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
  };

  const isVatApplicable = settings.vatRegime === 'assujetti';
  const totalAmountToPay = isVatApplicable ? invoice.totalTTC : invoice.totalHT;
  const amountInWords = numberToWordsFR(totalAmountToPay);
  const isPaid = invoice.status === 'paid';

  return (
    <div className="min-h-screen bg-stone-100 py-6 px-2 sm:px-4 text-stone-900 font-sans print:p-0 print:bg-white text-left" id="invoice-print-container">
      
      {/* Control Bar (hidden during print) */}
      <div className="max-w-[210mm] mx-auto mb-4 flex flex-wrap items-center justify-between gap-3 bg-stone-900 text-white p-3 rounded-xl print:hidden shadow-md">
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Retour aux factures
          </button>
          <span className="text-xs font-medium text-stone-300 font-mono">
            {invoice.id} • {isPaid ? "Facture Acquittée" : "Facture à Régler"}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs text-stone-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showAmountInWords}
              onChange={e => setShowAmountInWords(e.target.checked)}
              className="rounded accent-[#541515] cursor-pointer"
            />
            Montant en toutes lettres
          </label>
          <button
            onClick={handlePrint}
            className="px-4 py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimer / Exporter PDF (A4)
          </button>
        </div>
      </div>

      {/* Formal A4 Invoice Sheet - Strict 210mm width, high density to prevent overflow */}
      <div 
        className="w-full max-w-[210mm] mx-auto bg-white border border-stone-300 rounded-lg p-6 sm:p-7 shadow-lg print:shadow-none print:border-none print:p-0 text-stone-900 text-xs flex flex-col justify-between relative box-border"
        style={{ minHeight: '280mm' }}
      >
        
        {/* Top Decorative Header & Company Banner */}
        <div>
          <div className="flex justify-between items-start gap-4 pb-4 border-b-2 border-[#541515]">
            
            {/* Left: Company Identity */}
            <div className="space-y-1 max-w-[120mm]">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-[#541515]" />
                <h1 className="text-lg font-black uppercase tracking-tight text-stone-950">
                  {settings.companyName || "KRUKOV TEK"}
                </h1>
              </div>
              <p className="text-[9.5px] uppercase tracking-wider text-[#541515] font-bold">
                Ingénierie Électronique • Énergie Solaire • Réseaux & Sécurité Industrielle
              </p>
              
              <div className="text-[10px] text-stone-600 space-y-0.5 pt-1">
                <p className="font-semibold text-stone-900">{settings.ownerName || "Mr TSINJO Anderson"} — Directeur Général & Ingénieur</p>
                <p>{settings.address || "Lot 0704b41BIS ANTSEVA, Antsirabe, Madagascar"}</p>
                <p>Email : {settings.email || "krukovtek@gmail.com"} • Tél : {settings.phone || "033 51 848 75"} / 038 85 430 13</p>
                
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[9.5px] font-mono pt-0.5 text-stone-700">
                  <span>NIF : <strong>{settings.nif || "401 86 122 96"}</strong></span>
                  <span>STAT : <strong>{settings.stat || "63122 12 2024 0 01200"}</strong></span>
                  {settings.siret && <span>RCS : <strong>{settings.siret}</strong></span>}
                </div>
              </div>
            </div>

            {/* Right: Invoice Reference & Date Card */}
            <div className="text-right space-y-1.5 shrink-0 min-w-[55mm]">
              <div className="bg-stone-50 border border-stone-300 p-2.5 rounded-lg text-right">
                <span className="text-[9px] font-bold text-stone-500 uppercase tracking-wider block">
                  DOCUMENT FISCAL
                </span>
                <p className="text-base font-black font-mono text-[#541515]">
                  FACTURE
                </p>
                <p className="text-xs font-bold font-mono text-stone-900">
                  N° {invoice.id}
                </p>
              </div>

              <div className="text-[10px] space-y-0.5 text-stone-600 font-mono">
                <p>Émise le : <strong className="text-stone-900">{formatDate(invoice.issueDate)}</strong></p>
                <p>Échéance : <strong className="text-stone-900">{formatDate(invoice.dueDate)}</strong></p>
                <div className="pt-1">
                  <span className={`inline-block px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                    isPaid ? 'bg-emerald-100 text-emerald-900 border border-emerald-300' : 'bg-amber-100 text-amber-900 border border-amber-300'
                  }`}>
                    {isPaid ? 'Facture Acquittée' : 'En Attente de Paiement'}
                  </span>
                </div>
              </div>
            </div>

          </div>

          {/* Client & Billing Info Grid */}
          <div className="grid grid-cols-2 gap-3 my-3">
            
            {/* Destinataire Client */}
            <div className="border border-stone-200 rounded-lg p-2.5 bg-stone-50/70 space-y-1">
              <span className="text-[9px] font-bold uppercase tracking-wider text-stone-500 block border-b border-stone-200 pb-0.5">
                Facturé à (Client) :
              </span>
              <p className="font-bold text-stone-950 text-xs">{invoice.clientName}</p>
              {client ? (
                <div className="text-[10px] text-stone-600 space-y-0.2">
                  <p>{client.address || "Antsirabe, Madagascar"}</p>
                  <p>Email : {client.email}</p>
                  {client.phone && <p>Tél : {client.phone}</p>}
                  {client.siret && <p>NIF / STAT Client : {client.siret}</p>}
                </div>
              ) : (
                <p className="text-[10px] text-stone-500 italic">Compte Client Standard</p>
              )}
            </div>

            {/* Modalités & Règlements */}
            <div className="border border-stone-200 rounded-lg p-2.5 bg-stone-50/70 space-y-1 text-[10px] text-stone-600">
              <span className="text-[9px] font-bold uppercase tracking-wider text-stone-500 block border-b border-stone-200 pb-0.5">
                Modalités de Paiement :
              </span>
              <div className="space-y-0.5">
                <p>Devise : <strong>Ariary malgache (Ar)</strong></p>
                <p>Mobile Money : <strong>MVola / Airtel Money (033 51 848 75 / 038 85 430 13)</strong></p>
                <p>Bancaire : <strong>Virement BOA / BNI Madagascar (Réf: {invoice.id})</strong></p>
                <p>Titulaire : <strong>{settings.ownerName || "Krukov Tek Antsirabe"}</strong></p>
              </div>
            </div>

          </div>

          {/* Itemized Table - Strict Fixed Widths to Prevent ANY Overflow */}
          <div className="border border-stone-300 rounded-lg overflow-hidden my-3">
            <table className="w-full text-left text-xs border-collapse table-fixed">
              <thead>
                <tr className="bg-stone-100 text-stone-800 text-[9.5px] uppercase font-bold border-b border-stone-300">
                  <th className="px-2.5 py-1.5 text-center w-[10mm]">#</th>
                  <th className="px-2.5 py-1.5 w-auto">Désignation / Description des Prestations</th>
                  <th className="px-2 py-1.5 text-center w-[16mm]">Qté</th>
                  <th className="px-2.5 py-1.5 text-right w-[32mm]">P.U HT (Ar)</th>
                  {isVatApplicable && <th className="px-2 py-1.5 text-center w-[14mm]">TVA</th>}
                  <th className="px-2.5 py-1.5 text-right w-[34mm]">Total HT (Ar)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 text-[10.5px]">
                {invoice.items.map((item, index) => (
                  <tr key={item.id || index} className="text-stone-900 hover:bg-stone-50/50">
                    <td className="px-2.5 py-1.5 text-center text-stone-400 font-mono">{index + 1}</td>
                    <td className="px-2.5 py-1.5 font-medium break-words leading-tight">{item.description}</td>
                    <td className="px-2 py-1.5 text-center font-mono">{item.quantity}</td>
                    <td className="px-2.5 py-1.5 text-right font-mono">{formatAriary(item.unitPriceHT)}</td>
                    {isVatApplicable && <td className="px-2 py-1.5 text-center font-mono">{item.vatRate}%</td>}
                    <td className="px-2.5 py-1.5 text-right font-mono font-bold text-stone-950">
                      {formatAriary(item.unitPriceHT * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals Breakdown & Notes */}
          <div className="grid grid-cols-12 gap-3 items-start my-3 break-inside-avoid">
            
            {/* Left: Amount in words & Fiscal Notice */}
            <div className="col-span-7 space-y-2 text-[10px] text-stone-600">
              {showAmountInWords && (
                <div className="p-2 bg-stone-50 border border-stone-200 rounded text-[10px] leading-tight">
                  <span className="font-bold text-stone-800 uppercase block text-[8.5px]">
                    Arrêté de la présente facture :
                  </span>
                  <p className="italic text-stone-900 mt-0.5">
                    « Arrêté la présente facture à la somme nette de <strong>{amountInWords} Ariary</strong> {isVatApplicable ? 'TTC' : 'net de taxe'}. »
                  </p>
                </div>
              )}

              {invoice.notes && (
                <div className="p-2 bg-stone-50 border border-stone-200 rounded text-[10px] leading-tight">
                  <span className="font-bold text-stone-800 uppercase block text-[8.5px]">Notes / Instructions :</span>
                  <p className="text-stone-700 mt-0.5">{invoice.notes}</p>
                </div>
              )}

              <p className="text-[9px] text-stone-400 leading-normal font-mono">
                Régime fiscal : {settings.vatRegime === 'assujetti' ? 'Assujetti TVA 20% (Art. CGI Madagascar)' : 'Micro-franchise de TVA (Art. CGI Madagascar)'}. Paiement à réception ou selon échéance convenue.
              </p>
            </div>

            {/* Right: Summary Box */}
            <div className="col-span-5 border border-stone-300 rounded-lg p-2.5 bg-stone-50/80 space-y-1 text-xs">
              <div className="flex justify-between text-stone-600 text-[10.5px]">
                <span>Sous-total HT :</span>
                <span className="font-mono font-semibold">{formatAriary(invoice.totalHT)} Ar</span>
              </div>

              {isVatApplicable ? (
                <>
                  <div className="flex justify-between text-stone-600 text-[10.5px]">
                    <span>TVA (20%) :</span>
                    <span className="font-mono font-semibold">{formatAriary(invoice.totalVAT)} Ar</span>
                  </div>
                  <div className="border-t-2 border-[#541515] pt-1 flex justify-between font-black text-stone-950 text-xs">
                    <span className="text-[#541515]">TOTAL TTC :</span>
                    <span className="font-mono text-sm">{formatAriary(invoice.totalTTC)} Ar</span>
                  </div>
                </>
              ) : (
                <div className="border-t-2 border-[#541515] pt-1 flex justify-between font-black text-stone-950 text-xs">
                  <span className="text-[#541515]">NET À PAYER :</span>
                  <span className="font-mono text-sm">{formatAriary(invoice.totalHT)} Ar</span>
                </div>
              )}
            </div>

          </div>

          {/* Double Signature & Stamp Block */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-stone-200 break-inside-avoid text-xs">
            
            <div className="border border-dashed border-stone-300 rounded p-2.5 min-h-[75px] flex flex-col justify-between bg-stone-50/30">
              <div>
                <span className="text-[9.5px] font-bold uppercase text-stone-700 block">Pour le Client :</span>
                <p className="text-[9px] text-stone-400 italic">Mention « Bon pour accord et règlement », Date et Signature</p>
              </div>
              <div className="text-[9px] text-stone-400 font-mono">Date : ___ / ___ / 2026</div>
            </div>

            <div className="border border-stone-300 rounded p-2.5 min-h-[75px] flex flex-col justify-between bg-stone-50/80">
              <div>
                <span className="text-[9.5px] font-bold uppercase text-stone-900 block">Pour KRUKOV TEK :</span>
                <p className="text-[10px] font-bold text-stone-950">{settings.ownerName || "TSINJO Anderson"}</p>
                <p className="text-[9px] text-stone-500">Direction Générale & Ingénierie</p>
              </div>
              <div className="text-[9px] text-stone-400 font-mono">Cachet et Signature Certifiée</div>
            </div>

          </div>
        </div>

        {/* Soft Muted A4 Footer (Company info & legal articles) */}
        <div className="border-t border-stone-200/80 bg-stone-50/70 backdrop-blur-[1px] rounded-b-lg px-3 py-2.5 text-center text-[8px] text-stone-400/90 leading-snug space-y-1 break-inside-avoid mt-4">
          <p className="font-bold text-stone-500">
            {buildCompanyFooterSummary(settings).companyLine}
          </p>
          <p className="font-mono text-stone-400">
            {buildCompanyFooterSummary(settings).contactTaxLine}
          </p>
          <div className="border-t border-stone-200/60 pt-1 text-[7px] text-stone-400/80 space-y-0.5 italic">
            {LEGAL_FOOTER_ARTICLES.map((art, i) => (
              <p key={i}>{art}</p>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}
