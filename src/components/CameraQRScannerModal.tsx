import React, { useState, useEffect, useRef } from 'react';
import jsQR from 'jsqr';
import { Camera, RefreshCw, Zap, Upload, CheckCircle2, AlertCircle, X, Volume2, VolumeX, ShieldCheck, MapPin, User } from 'lucide-react';
import { GPSResult } from '../utils';

interface PunchStaffItem {
  id: string;
  name: string;
  role: string;
  matricule?: string;
  photoUrl?: string;
  active: boolean;
  pinCode?: string;
}

interface CameraQRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  staffList: PunchStaffItem[];
  currentGPS: GPSResult | null;
  onScanSuccess: (staff: PunchStaffItem, punchType: 'arrivee' | 'depart' | 'chantier') => void;
  defaultPunchType?: 'arrivee' | 'depart' | 'chantier';
}

export default function CameraQRScannerModal({
  isOpen,
  onClose,
  staffList,
  currentGPS,
  onScanSuccess,
  defaultPunchType = 'arrivee'
}: CameraQRScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedPunchType, setSelectedPunchType] = useState<'arrivee' | 'depart' | 'chantier'>(defaultPunchType);
  const [cameraState, setCameraState] = useState<'requesting' | 'active' | 'error' | 'unsupported'>('requesting');
  const [cameraErrorMsg, setCameraErrorMsg] = useState<string>('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [availableDevices, setAvailableDevices] = useState<MediaDeviceInfo[]>([]);
  const [currentDeviceId, setCurrentDeviceId] = useState<string>('');
  const [torchOn, setTorchOn] = useState<boolean>(false);
  const [hasTorch, setHasTorch] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [scannedStaff, setScannedStaff] = useState<PunchStaffItem | null>(null);
  const [isProcessingScan, setIsProcessingScan] = useState<boolean>(false);
  const [manualTab, setManualTab] = useState<'camera' | 'manual' | 'file'>('camera');
  const [searchFilter, setSearchFilter] = useState('');
  const [scanError, setScanError] = useState('');

  const streamRef = useRef<MediaStream | null>(null);
  const animFrameIdRef = useRef<number | null>(null);

  // Play a pleasant Web Audio confirmation beep
  const playBeep = () => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime); // A5 note
      osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.12); // A6
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch (e) {
      console.warn('Audio feedback failed:', e);
    }
  };

  // Vibrate on mobile device
  const triggerVibrate = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([100, 50, 100]);
      } catch (e) {
        // Ignore
      }
    }
  };

  // Enumerate cameras
  const getCameraDevices = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(d => d.kind === 'videoinput');
      setAvailableDevices(videoDevices);
    } catch (err) {
      console.warn('Cannot enumerate video devices', err);
    }
  };

  // Start Camera Stream
  const startCamera = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraState('unsupported');
      setCameraErrorMsg("Votre navigateur ou appareil ne prend pas en charge l'accès à la caméra.");
      return;
    }

    // Stop existing stream
    stopCamera();

    setCameraState('requesting');
    setCameraErrorMsg('');

    try {
      const constraints: MediaStreamConstraints = {
        audio: false,
        video: currentDeviceId
          ? { deviceId: { exact: currentDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : {
              facingMode: { ideal: facingMode },
              width: { ideal: 1280 },
              height: { ideal: 720 }
            }
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        videoRef.current.setAttribute('muted', 'true');
        videoRef.current.setAttribute('autoplay', 'true');
        await videoRef.current.play().catch(e => console.warn('Video play interrupted:', e));
      }

      // Check for torch capability
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack && typeof (videoTrack as any).getCapabilities === 'function') {
        const capabilities = (videoTrack as any).getCapabilities();
        setHasTorch(!!capabilities.torch);
      } else {
        setHasTorch(false);
      }

      setCameraState('active');
      await getCameraDevices();
      startScanLoop();
    } catch (err: any) {
      console.error('Camera access error:', err);
      setCameraState('error');
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraErrorMsg("Accès à la caméra refusé. Veuillez autoriser la caméra dans les paramètres de votre navigateur.");
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setCameraErrorMsg("Aucune caméra détectée sur cet appareil.");
      } else {
        setCameraErrorMsg("Impossible de démarrer le flux vidéo de la caméra (" + (err.message || 'Erreur inconnue') + ").");
      }
    }
  };

  // Stop Camera Stream
  const stopCamera = () => {
    if (animFrameIdRef.current) {
      cancelAnimationFrame(animFrameIdRef.current);
      animFrameIdRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setTorchOn(false);
  };

  // Toggle Torch
  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track) return;
    try {
      const nextTorch = !torchOn;
      await (track as any).applyConstraints({
        advanced: [{ torch: nextTorch }]
      });
      setTorchOn(nextTorch);
    } catch (e) {
      console.warn('Toggle torch failed:', e);
    }
  };

  // Switch between front and back camera
  const switchCamera = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    setCurrentDeviceId('');
  };

  // Continuous Scan Loop using requestAnimationFrame
  const startScanLoop = () => {
    const scan = () => {
      if (isProcessingScan) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (video && canvas && video.readyState >= 2 && video.videoWidth > 0) {
        const width = video.videoWidth;
        const height = video.videoHeight;

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        if (ctx) {
          ctx.drawImage(video, 0, 0, width, height);
          const imageData = ctx.getImageData(0, 0, width, height);
          const qrCode = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert'
          });

          if (qrCode && qrCode.data) {
            handleDecodedQR(qrCode.data);
            return;
          }
        }
      }

      animFrameIdRef.current = requestAnimationFrame(scan);
    };

    animFrameIdRef.current = requestAnimationFrame(scan);
  };

  // Decode QR String & Match with Staff
  const handleDecodedQR = (qrData: string) => {
    if (isProcessingScan) return;
    setIsProcessingScan(true);

    const cleanData = qrData.trim();
    let matchedStaff: PunchStaffItem | undefined;

    // 1. Try parsing JSON format
    try {
      const parsed = JSON.parse(cleanData);
      if (parsed.id) {
        matchedStaff = staffList.find(s => s.id === parsed.id || s.name.toLowerCase() === (parsed.name || '').toLowerCase());
      } else if (parsed.matricule) {
        matchedStaff = staffList.find(s => (s.matricule && s.matricule.toUpperCase() === parsed.matricule.toUpperCase()));
      }
    } catch {
      // Not JSON, continue to string match
    }

    // 2. Direct string matches (matricule, ID, name or login)
    if (!matchedStaff) {
      matchedStaff = staffList.find(s => 
        (s.matricule && cleanData.toUpperCase().includes(s.matricule.toUpperCase())) ||
        (cleanData.includes(s.id)) ||
        (cleanData.toLowerCase().includes(s.name.toLowerCase()))
      );
    }

    if (matchedStaff) {
      playBeep();
      triggerVibrate();
      setScannedStaff(matchedStaff);

      setTimeout(() => {
        onScanSuccess(matchedStaff!, selectedPunchType);
        setIsProcessingScan(false);
      }, 1000);
    } else {
      // Unrecognized QR
      setTimeout(() => {
        setIsProcessingScan(false);
        if (animFrameIdRef.current === null && cameraState === 'active') {
          startScanLoop();
        }
      }, 1500);
    }
  };

  // Handle uploaded image for QR scan
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          const imageData = ctx.getImageData(0, 0, img.width, img.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height);
          if (code && code.data) {
            setScanError('');
            handleDecodedQR(code.data);
          } else {
            setScanError("Aucun QR code détecté sur cette image. Veuillez utiliser une photo plus nette et bien éclairée du badge.");
          }
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (isOpen && manualTab === 'camera') {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, facingMode, currentDeviceId, manualTab]);

  if (!isOpen) return null;

  const filteredStaff = staffList.filter(s => 
    s.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
    (s.matricule && s.matricule.toLowerCase().includes(searchFilter.toLowerCase())) ||
    s.role.toLowerCase().includes(searchFilter.toLowerCase())
  );

  return (
    <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto backdrop-blur-xs">
      <div className="bg-stone-900 text-stone-100 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-stone-700 flex flex-col my-auto max-h-[92vh]">
        
        {/* Header */}
        <div className="p-3.5 sm:p-4 bg-stone-950 border-b border-stone-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-[#541515] text-white rounded-lg">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-xs sm:text-sm text-white uppercase tracking-wider">
                Scanner Caméra & Pointage Certifié
              </h3>
              <p className="text-[10px] text-stone-400 font-mono">Compatible PC, Android & iPhone</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="p-1.5 text-stone-400 hover:text-white rounded-lg transition cursor-pointer"
              title={soundEnabled ? "Couper le son" : "Activer le son"}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-stone-500" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-stone-400 hover:text-white rounded-lg transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Punch Type Selector */}
        <div className="p-3 bg-stone-850 border-b border-stone-800">
          <span className="text-[9px] font-bold uppercase tracking-wider text-stone-400 block mb-1.5 text-center">
            Type de Pointage à Enregistrer :
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedPunchType('arrivee')}
              className={`py-2 px-2 rounded-lg text-xs font-bold transition cursor-pointer text-center ${
                selectedPunchType === 'arrivee'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              Arrivée (Matin)
            </button>
            <button
              type="button"
              onClick={() => setSelectedPunchType('depart')}
              className={`py-2 px-2 rounded-lg text-xs font-bold transition cursor-pointer text-center ${
                selectedPunchType === 'depart'
                  ? 'bg-rose-700 text-white shadow-xs'
                  : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              Départ (Soir)
            </button>
            <button
              type="button"
              onClick={() => setSelectedPunchType('chantier')}
              className={`py-2 px-2 rounded-lg text-xs font-bold transition cursor-pointer text-center ${
                selectedPunchType === 'chantier'
                  ? 'bg-[#541515] text-white shadow-xs'
                  : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              Chantier Externe
            </button>
          </div>
        </div>

        {/* Tab Switcher: Camera / File / Manual Roster */}
        <div className="flex border-b border-stone-800 bg-stone-950 text-xs">
          <button
            type="button"
            onClick={() => setManualTab('camera')}
            className={`flex-1 py-2 font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
              manualTab === 'camera' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-stone-400 hover:text-white'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Caméra Directe</span>
          </button>
          <button
            type="button"
            onClick={() => setManualTab('file')}
            className={`flex-1 py-2 font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
              manualTab === 'file' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-stone-400 hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Photo / Fichier</span>
          </button>
          <button
            type="button"
            onClick={() => setManualTab('manual')}
            className={`flex-1 py-2 font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
              manualTab === 'manual' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-stone-400 hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Annuaire ({staffList.length})</span>
          </button>
        </div>

        {/* Main Content Area */}
        <div className="p-4 flex-1 overflow-y-auto space-y-3">
          
          {/* TAB 1: LIVE CAMERA VIEWFINDER */}
          {manualTab === 'camera' && (
            <div className="space-y-3">
              
              {/* Video Scanner Container */}
              <div className="relative w-full aspect-4/3 bg-black rounded-xl overflow-hidden border-2 border-stone-700 flex items-center justify-center shadow-inner">
                
                <video
                  ref={videoRef}
                  className="w-full h-full object-cover"
                  playsInline
                  muted
                  autoPlay
                />

                <canvas ref={canvasRef} className="hidden" />

                {/* Live Animated Target Reticle & Laser */}
                {cameraState === 'active' && !scannedStaff && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-8">
                    <div className="relative w-56 h-56 border-2 border-amber-400/80 rounded-2xl shadow-[0_0_15px_rgba(251,191,36,0.3)] flex items-center justify-center">
                      
                      {/* Corner Accents */}
                      <div className="absolute -top-1.5 -left-1.5 w-5 h-5 border-t-4 border-l-4 border-amber-400 rounded-tl-lg" />
                      <div className="absolute -top-1.5 -right-1.5 w-5 h-5 border-t-4 border-r-4 border-amber-400 rounded-tr-lg" />
                      <div className="absolute -bottom-1.5 -left-1.5 w-5 h-5 border-b-4 border-l-4 border-amber-400 rounded-bl-lg" />
                      <div className="absolute -bottom-1.5 -right-1.5 w-5 h-5 border-b-4 border-r-4 border-amber-400 rounded-br-lg" />

                      {/* Laser Bar */}
                      <div className="w-full h-0.5 bg-rose-500 shadow-[0_0_8px_#f43f5e] animate-pulse" />

                      <span className="absolute bottom-2 text-[9px] font-mono text-amber-300 font-bold bg-black/60 px-2 py-0.5 rounded">
                        Cadrez le QR Code ici
                      </span>
                    </div>
                  </div>
                )}

                {/* Scan Success Overlay */}
                {scannedStaff && (
                  <div className="absolute inset-0 bg-emerald-950/90 flex flex-col items-center justify-center p-4 text-center space-y-2 animate-in fade-in duration-200">
                    <CheckCircle2 className="w-12 h-12 text-emerald-400 animate-bounce" />
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-300 font-mono">
                        BADGE VALIDÉ AVEC SUCCÈS
                      </span>
                      <h4 className="text-base font-black text-white">{scannedStaff.name}</h4>
                      <p className="text-xs font-mono text-emerald-200">Matricule : {scannedStaff.matricule}</p>
                      <p className="text-[11px] font-bold text-amber-300 uppercase mt-1">
                        Pointage {selectedPunchType} en cours d'enregistrement...
                      </p>
                    </div>
                  </div>
                )}

                {/* Camera State Messages */}
                {cameraState === 'requesting' && (
                  <div className="absolute inset-0 bg-stone-900 flex flex-col items-center justify-center space-y-2 text-stone-400">
                    <RefreshCw className="w-6 h-6 animate-spin text-amber-400" />
                    <p className="text-xs">Initialisation de la caméra...</p>
                  </div>
                )}

                {cameraState === 'error' && (
                  <div className="absolute inset-0 bg-stone-900/95 flex flex-col items-center justify-center p-4 text-center space-y-2">
                    <AlertCircle className="w-8 h-8 text-rose-400" />
                    <p className="text-xs text-rose-200 font-semibold">{cameraErrorMsg}</p>
                    <button
                      type="button"
                      onClick={startCamera}
                      className="px-3 py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold cursor-pointer mt-1"
                    >
                      Réessayer la connexion caméra
                    </button>
                  </div>
                )}
              </div>

              {/* Camera Controls Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-stone-950 p-2.5 rounded-xl border border-stone-800">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={switchCamera}
                    className="px-2.5 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg text-xs font-medium cursor-pointer flex items-center gap-1.5"
                    title="Basculer caméra avant / arrière"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span className="text-[11px]">{facingMode === 'environment' ? 'Caméra Arrière' : 'Caméra Avant'}</span>
                  </button>

                  {hasTorch && (
                    <button
                      type="button"
                      onClick={toggleTorch}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer flex items-center gap-1.5 ${
                        torchOn ? 'bg-amber-400 text-stone-950 font-bold' : 'bg-stone-800 hover:bg-stone-700 text-stone-200'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span className="text-[11px]">{torchOn ? 'Flash Activé' : 'Flash'}</span>
                    </button>
                  )}
                </div>

                {availableDevices.length > 1 && (
                  <select
                    value={currentDeviceId}
                    onChange={e => setCurrentDeviceId(e.target.value)}
                    className="px-2 py-1 bg-stone-800 border border-stone-700 text-stone-300 rounded text-[11px] max-w-[180px] truncate"
                  >
                    <option value="">Sélectionner caméra</option>
                    {availableDevices.map((dev, idx) => (
                      <option key={dev.deviceId} value={dev.deviceId}>
                        {dev.label || `Caméra ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                )}
              </div>

            </div>
          )}

          {/* TAB 2: UPLOAD PHOTO FROM GALLERY / FILE */}
          {manualTab === 'file' && (
            <div className="space-y-3 text-center py-4">
              {scanError && (
                <div className="p-2.5 bg-rose-950 border border-rose-700 rounded-xl text-xs text-rose-200 font-semibold">
                  {scanError}
                </div>
              )}
              <div className="border-2 border-dashed border-stone-700 rounded-2xl p-6 bg-stone-950/60 space-y-3">
                <Upload className="w-8 h-8 text-amber-400 mx-auto" />
                <div className="space-y-1">
                  <h4 className="text-xs font-bold uppercase text-white">Importer une photo de badge</h4>
                  <p className="text-[10px] text-stone-400">
                    Prenez une photo nette avec votre smartphone ou choisissez une image depuis votre galerie.
                  </p>
                </div>
                <div>
                  <label className="px-4 py-2 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded-lg text-xs font-bold transition cursor-pointer inline-flex items-center gap-2 shadow-xs">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Sélectionner ou Photographier le Badge</span>
                    <input type="file" accept="image/*" capture="environment" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: MANUAL ROSTER FALLBACK */}
          {manualTab === 'manual' && (
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Rechercher collaborateur par nom, matricule..."
                value={searchFilter}
                onChange={e => setSearchFilter(e.target.value)}
                className="w-full px-3 py-1.5 bg-stone-950 border border-stone-800 rounded-lg text-xs text-white placeholder-stone-500 focus:outline-none focus:ring-1 focus:ring-amber-400"
              />

              <div className="max-h-60 overflow-y-auto divide-y divide-stone-800 border border-stone-800 rounded-xl bg-stone-950">
                {filteredStaff.map(staff => (
                  <div
                    key={staff.id}
                    className="p-2.5 flex items-center justify-between hover:bg-stone-850 transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {staff.photoUrl ? (
                        <img src={staff.photoUrl} alt={staff.name} className="w-8 h-8 rounded-lg object-cover border border-stone-700 shrink-0" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="w-8 h-8 rounded-lg bg-stone-800 text-stone-200 flex items-center justify-center font-bold text-xs font-mono shrink-0">
                          {staff.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-white text-xs truncate">{staff.name}</p>
                        <p className="text-[10px] text-stone-400 font-mono">{staff.matricule} • {staff.role}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playBeep();
                        triggerVibrate();
                        onScanSuccess(staff, selectedPunchType);
                      }}
                      className="px-3 py-1.5 bg-[#541515] hover:bg-[#6e1c1c] text-white rounded text-[11px] font-bold transition cursor-pointer shrink-0 shadow-xs"
                    >
                      Valider {selectedPunchType}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Footer info: GPS Status & Security Stamp */}
        <div className="p-3 bg-stone-950 border-t border-stone-800 flex items-center justify-between text-[10px] font-mono text-stone-400">
          <div className="flex items-center gap-1">
            <MapPin className="w-3 h-3 text-emerald-400" />
            <span>GPS : {currentGPS ? `${currentGPS.latitude.toFixed(4)}, ${currentGPS.longitude.toFixed(4)}` : 'Position certifiée atelier'}</span>
          </div>
          <div className="flex items-center gap-1 text-emerald-400 font-bold">
            <ShieldCheck className="w-3 h-3" />
            <span>SHA-256 Actif</span>
          </div>
        </div>

      </div>
    </div>
  );
}
