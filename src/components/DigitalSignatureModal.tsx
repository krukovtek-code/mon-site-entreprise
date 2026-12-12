import React, { useRef, useState, useEffect } from 'react';
import { UserAccount } from '../types';
import { PenTool, RotateCcw, Check, X, Shield, Sparkles, AlertCircle } from 'lucide-react';

interface DigitalSignatureModalProps {
  user: UserAccount;
  onSave: (updatedUser: UserAccount) => Promise<void>;
  onClose: () => void;
}

export default function DigitalSignatureModal({ user, onSave, onClose }: DigitalSignatureModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [strokeColor, setStrokeColor] = useState<string>('#1e3a8a'); // Professional deep blue default
  const [strokeWidth, setStrokeWidth] = useState<number>(2.5);
  const [history, setHistory] = useState<ImageData[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);

  // Initialize canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set display resolution vs internal resolution
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeWidth;

    // If user already has a signature, load it onto canvas as preview
    if (user.signatureDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, rect.width, rect.height);
        setHasDrawn(true);
        saveHistoryState();
      };
      img.src = user.signatureDataUrl;
    } else {
      saveHistoryState();
    }
  }, []);

  // Update stroke properties
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeWidth;
  }, [strokeColor, strokeWidth]);

  const saveHistoryState = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    try {
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      setHistory(prev => [...prev.slice(-10), imgData]); // Keep last 10 states
    } catch (e) {
      console.warn('Unable to get canvas image data', e);
    }
  };

  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();

    if ('touches' in e) {
      const touch = e.touches[0];
      return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top
      };
    } else {
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if ('touches' in e) {
      // Prevent screen scroll while drawing on touch devices
      e.stopPropagation();
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    if ('touches' in e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.closePath();
    saveHistoryState();
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
    setHistory([]);
  };

  const handleUndo = () => {
    if (history.length <= 1) {
      handleClear();
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const newHistory = history.slice(0, history.length - 1);
    const prevState = newHistory[newHistory.length - 1];
    ctx.putImageData(prevState, 0, 0);
    setHistory(newHistory);
  };

  const handleSaveSignature = async () => {
    setErrorMsg('');
    if (!hasDrawn) {
      setErrorMsg('Veuillez apposer votre signature sur la zone avant de valider.');
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    setIsSaving(true);
    try {
      // Export signature with transparency
      const dataUrl = canvas.toDataURL('image/png');
      const now = new Date();
      const signedDate = now.toISOString().split('T')[0];

      const updatedUser: UserAccount = {
        ...user,
        signatureDataUrl: dataUrl,
        signedDate
      };

      await onSave(updatedUser);
      onClose();
    } catch (err) {
      console.error('Error saving signature', err);
      setErrorMsg("Erreur lors de l'enregistrement de la signature.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveExistingSignature = async () => {
    setErrorMsg('');
    setIsSaving(true);
    try {
      const updatedUser: UserAccount = {
        ...user,
        signatureDataUrl: undefined,
        signedDate: undefined
      };
      await onSave(updatedUser);
      setConfirmRemove(false);
      handleClear();
      onClose();
    } catch (err) {
      console.error(err);
      setErrorMsg('Erreur lors de la suppression de la signature.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs text-left">
      <div className="bg-white rounded-2xl max-w-xl w-full p-5 sm:p-6 space-y-4 shadow-2xl border border-stone-200 animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#541515] text-white flex items-center justify-center shadow-xs">
              <PenTool className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-stone-900 leading-tight">
                Signature Numérique du Badge
              </h3>
              <p className="text-xs text-stone-500 font-mono">
                Agent : <strong className="text-stone-900">{user.name}</strong> ({user.matricule})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Instructions / Legal Note */}
        <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 text-xs text-stone-600 space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-stone-800 text-[11px]">
            <Shield className="w-3.5 h-3.5 text-[#541515]" />
            Emargement & Authentification de l'Agent
          </div>
          <p className="text-[11px] leading-relaxed">
            Veuillez signer avec votre doigt, un stylet ou la souris dans le cadre ci-dessous. Cette signature sera gravée sur votre badge d'intervention Krukov Tek.
          </p>
        </div>

        {/* Canvas Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          
          {/* Color choices */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-stone-500">Encre :</span>
            {[
              { color: '#1e3a8a', label: 'Bleu foncé' },
              { color: '#111827', label: 'Noir' },
              { color: '#541515', label: 'Bordeaux' }
            ].map(c => (
              <button
                key={c.color}
                type="button"
                onClick={() => setStrokeColor(c.color)}
                className={`w-6 h-6 rounded-full border-2 transition cursor-pointer flex items-center justify-center ${
                  strokeColor === c.color ? 'border-stone-900 scale-110 shadow-xs' : 'border-transparent opacity-80'
                }`}
                style={{ backgroundColor: c.color }}
                title={c.label}
              >
                {strokeColor === c.color && <Check className="w-3.5 h-3.5 text-white" />}
              </button>
            ))}
          </div>

          {/* Stroke Width choices */}
          <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded-lg">
            {[
              { width: 2, label: 'Fin' },
              { width: 3, label: 'Normal' },
              { width: 4.5, label: 'Épais' }
            ].map(w => (
              <button
                key={w.width}
                type="button"
                onClick={() => setStrokeWidth(w.width)}
                className={`px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer transition ${
                  strokeWidth === w.width ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>

          {/* Canvas Actions */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length <= 1}
              className="px-2.5 py-1 text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 disabled:opacity-30 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Annuler
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="px-2.5 py-1 text-red-600 hover:bg-red-50 rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              Effacer
            </button>
          </div>

        </div>

        {/* Interactive Canvas Drawing Pad */}
        <div className="relative border-2 border-dashed border-stone-300 rounded-xl bg-white overflow-hidden shadow-inner flex flex-col items-center justify-center">
          
          {/* Baseline guide */}
          <div className="absolute inset-x-8 bottom-10 border-b border-stone-200 pointer-events-none flex justify-between text-[9px] text-stone-400 font-mono select-none">
            <span>Ligne de signature</span>
            <span>Krukov Tek ID</span>
          </div>

          <canvas
            ref={canvasRef}
            onMouseDown={startDrawing}
            onMouseMove={draw}
            onMouseUp={stopDrawing}
            onMouseLeave={stopDrawing}
            onTouchStart={startDrawing}
            onTouchMove={draw}
            onTouchEnd={stopDrawing}
            className="w-full h-44 cursor-crosshair touch-none select-none relative z-10"
            style={{ touchAction: 'none' }}
          />

          {!hasDrawn && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-stone-300 select-none">
              <PenTool className="w-8 h-8 mb-1 opacity-40" />
              <span className="text-xs font-semibold">Signez ici avec votre doigt ou la souris</span>
            </div>
          )}
        </div>

        {/* Status indicator */}
        <div className="flex items-center justify-between text-xs text-stone-500 pt-1">
          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${hasDrawn ? 'bg-emerald-500' : 'bg-amber-400'}`} />
            <span className="text-[11px]">
              {hasDrawn ? 'Signature prête à être gravée sur le badge' : 'Zone en attente d\'émargement'}
            </span>
          </div>

          {user.signatureDataUrl && (
            confirmRemove ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleRemoveExistingSignature}
                  disabled={isSaving}
                  className="text-[11px] font-bold text-red-700 hover:underline cursor-pointer"
                >
                  Confirmer la suppression
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRemove(false)}
                  className="text-[11px] text-stone-500 hover:underline cursor-pointer"
                >
                  Annuler
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmRemove(true)}
                disabled={isSaving}
                className="text-[11px] text-red-600 hover:underline cursor-pointer"
              >
                Supprimer la signature actuelle
              </button>
            )
          )}
        </div>

        {errorMsg && (
          <div className="p-2.5 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Modal Actions */}
        <div className="flex justify-end gap-2.5 pt-3 border-t border-stone-200">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-bold transition cursor-pointer"
          >
            Fermer
          </button>
          <button
            type="button"
            onClick={handleSaveSignature}
            disabled={isSaving || !hasDrawn}
            className="px-5 py-2 bg-[#541515] hover:bg-[#6e1c1c] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md"
          >
            <Check className="w-4 h-4" />
            {isSaving ? 'Enregistrement...' : 'Valider & Apposer sur le Badge'}
          </button>
        </div>

      </div>
    </div>
  );
}
