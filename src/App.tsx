import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { AddTimeModal } from './components/AddTimeModal';
import { BoothControls } from './components/BoothControls';
import { CameraStage } from './components/CameraStage';
import { CashierView } from './components/CashierView';
import { FramePickerView } from './components/FramePickerView';
import { GalleryView } from './components/GalleryView';
import { GuideView } from './components/GuideView';
import { OfflineBanner } from './components/OfflineBanner';
import { PaymentGate } from './components/PaymentGate';
import { PreviewPanel } from './components/PreviewPanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  type DriveUploadState,
  SessionCompleteView,
} from './components/SessionCompleteView';
import { SessionRoll, type SessionShotItem } from './components/SessionRoll';
import { SlotStrip } from './components/SlotStrip';
import { Toast, type ToastMessage } from './components/Toast';
import {
  type AppView,
  type BoothPreferences,
  type FilterId,
  type FrameStyleId,
  type LayoutId,
  type PrintFormatId,
  type SavedStrip,
  type ThemeId,
  getFilterOption,
  getLayoutOption,
  isStripLayout,
} from './types/booth';
import {
  BUILT_IN_FRAMES,
  type CustomSavedFrame,
  type FrameTemplate,
  type FrameTemplateId,
} from './types/frames';
import {
  type ActivePaidSession,
  type AddTimeOption,
  type PaymentConfig,
  type PaymentTransaction,
  type VoucherCode,
  formatRupiah,
} from './types/payment';
import { playCountdownBeep, playShutterSound } from './utils/audio';
import {
  captureRawShotFromVideo,
  createThumbnailDataUrl,
  downloadTransparentTemplate,
  formatIndonesianDate,
  loadImageFileToCanvas,
  loadOverlayFrameImage,
  renderPhotoFrame,
} from './utils/canvasRenderer';
import {
  clearCachedToken,
  formatGoogleAuthError,
  getAccessToken,
  googleSignIn,
  initAuth,
  logoutGoogle,
} from './utils/firebaseAuth';
import {
  MAX_CUSTOM_FRAMES_PER_LAYOUT,
  countCustomFramesForLayout,
  deleteCustomFrameAsync,
  loadCustomFrames,
  loadCustomFramesAsync,
  loadImageFromDataUrl,
  saveCustomFrameAsync,
} from './utils/frameStorage';
import {
  DriveAuthError,
  type DriveFolderInfo,
  createFolder,
  deleteDriveFile,
  getOrCreateFolder,
  listSessionFolders,
  makeFolderShareable,
  uploadBlobToDriveFolder,
} from './utils/googleDrive';
import {
  loadPaymentConfig,
  loadTransactions,
  loadVouchers,
  persistPaymentConfig,
  persistTransactions,
  persistVouchers,
} from './utils/paymentStorage';
import {
  loadBoothPreferences,
  loadSavedStrips,
  persistBoothPreferences,
  persistSavedStrips,
} from './utils/storage';

interface RawShotEntry {
  id: string;
  canvas: HTMLCanvasElement;
}

const INITIAL_DRIVE_UPLOAD_STATE: DriveUploadState = {
  status: 'idle',
  progressCurrent: 0,
  progressTotal: 0,
  folderUrl: null,
  folderName: null,
  errorMessage: null,
};

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Gagal mengonversi foto.'));
      },
      mimeType,
      quality
    );
  });
}

function renderFilteredJpegCanvas(
  source: HTMLCanvasElement,
  filterCss: string
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = source.width;
  out.height = source.height;
  const ctx = out.getContext('2d');
  if (ctx) {
    ctx.filter = filterCss;
    ctx.drawImage(source, 0, 0, out.width, out.height);
  }
  return out;
}

function formatFolderTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(
    date.getHours()
  )}-${pad(date.getMinutes())}`;
}

export default function App() {
  const [view, setView] = useState<AppView>('studio');
  const [prefs, setPrefs] = useState<BoothPreferences>(() => loadBoothPreferences());
  const [savedStrips, setSavedStrips] = useState<SavedStrip[]>(() => loadSavedStrips());
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig>(() => loadPaymentConfig());
  const [transactions, setTransactions] = useState<PaymentTransaction[]>(() => loadTransactions());
  const [vouchers, setVouchers] = useState<VoucherCode[]>(() => loadVouchers());
  const [customFrames, setCustomFrames] = useState<CustomSavedFrame[]>(() => loadCustomFrames());
  const [activeSession, setActiveSession] = useState<ActivePaidSession | null>(null);
  const [frameTemplateId, setFrameTemplateId] = useState<FrameTemplateId>('classic-white');
  const [activeCustomFrameId, setActiveCustomFrameId] = useState<string | null>(null);
  const [needsFrameSelection, setNeedsFrameSelection] = useState(false);
  const [browseFramesOpen, setBrowseFramesOpen] = useState(false);
  const [sessionCompleteOpen, setSessionCompleteOpen] = useState(false);
  const [addTimeOpen, setAddTimeOpen] = useState(false);
  const [stripPreviewDataUrl, setStripPreviewDataUrl] = useState<string | null>(null);

  // 7-minute session timer state
  const [sessionDeadlineMs, setSessionDeadlineMs] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  // Unlimited photo roll + selected slot IDs for the composed photostrip
  const [sessionShots, setSessionShots] = useState<SessionShotItem[]>([]);
  const [stripSlotIds, setStripSlotIds] = useState<(string | null)[]>([]);

  // Google Drive Auth & State
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [driveFolders, setDriveFolders] = useState<DriveFolderInfo[]>([]);
  const [driveRootUrl, setDriveRootUrl] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [isLoadingDriveFolders, setIsLoadingDriveFolders] = useState(false);
  const [driveUploadState, setDriveUploadState] = useState<DriveUploadState>(
    INITIAL_DRIVE_UPLOAD_STATE
  );

  // Camera & UI State
  const [cameraState, setCameraState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [flashKey, setFlashKey] = useState(0);
  const [isCapturing, setIsCapturing] = useState(false);
  const [activeSlotIndex, setActiveSlotIndex] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState('Kamera siap');
  const [renderVersion, setRenderVersion] = useState(0);
  const [isSavedCurrent, setIsSavedCurrent] = useState(false);
  const [printImageSrc, setPrintImageSrc] = useState<string>('');
  const [clockText, setClockText] = useState('');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [customFrameName, setCustomFrameName] = useState<string | null>(null);
  const [showFooterWithOverlay, setShowFooterWithOverlay] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const allShotsRef = useRef<RawShotEntry[]>([]);
  const customFrameRef = useRef<HTMLImageElement | null>(null);
  const sessionTokenRef = useRef(0);
  const shotCounterRef = useRef(0);
  const toastIdRef = useRef(0);
  const warned30sRef = useRef(false);
  const uploadedFolderRef = useRef<DriveFolderInfo | null>(null);

  const layoutInfo = getLayoutOption(prefs.layout);
  const totalShots = layoutInfo.shots;
  const maxSessionMinutes = paymentConfig.sessionMinutes ?? 5;

  // Derived photostrip thumbnails for SlotStrip
  const slotThumbnails: (string | null)[] = Array.from({ length: totalShots }, (_, idx) => {
    const id = stripSlotIds[idx];
    if (!id) return null;
    return sessionShots.find((item) => item.id === id)?.thumbUrl ?? null;
  });

  const capturedCount = slotThumbnails.filter(Boolean).length;
  const hasAnyPhoto = capturedCount > 0;
  const isSessionComplete = capturedCount >= totalShots;
  const isBoothUnlocked = !paymentConfig.enabled || activeSession !== null;
  const activeFrameName = activeCustomFrameId
    ? customFrames.find((f) => f.id === activeCustomFrameId)?.name ?? customFrameName ?? 'Frame PNG'
    : customFrameName
      ? customFrameName
      : BUILT_IN_FRAMES.find((f) => f.id === frameTemplateId)?.name ?? 'Putih Klasik';

  const showToast = useCallback((text: string, tone: 'info' | 'success' = 'info') => {
    toastIdRef.current += 1;
    setToast({ id: toastIdRef.current, text, tone });
  }, []);

  // Initialize Firebase Auth listener (in-memory token only)
  const refreshDriveFolders = useCallback(
    async (explicitToken?: string) => {
      const token = explicitToken ?? getAccessToken();
      if (!token) return;
      setIsLoadingDriveFolders(true);
      setDriveError(null);
      try {
        const res = await listSessionFolders(
          token,
          paymentConfig.driveRootFolderName || 'Zufa Studio Photos'
        );
        setDriveRootUrl(res.rootFolder?.webViewLink ?? null);
        setDriveFolders(res.sessions);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearCachedToken();
          setGoogleUser(null);
          setDriveFolders([]);
          setDriveRootUrl(null);
          setDriveError(err.message);
          showToast(err.message);
        } else {
          const msg =
            err instanceof Error
              ? err.message
              : 'Gagal memuat daftar folder Google Drive.';
          setDriveError(msg);
          showToast(msg);
        }
      } finally {
        setIsLoadingDriveFolders(false);
      }
    },
    [paymentConfig.driveRootFolderName, showToast]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        void refreshDriveFolders(token);
      },
      () => {
        setGoogleUser(null);
        setDriveFolders([]);
        setDriveRootUrl(null);
        setDriveError(null);
      }
    );
    return unsubscribe;
  }, [refreshDriveFolders]);

  // Load custom PNG frames from IndexedDB (migrating legacy localStorage automatically)
  useEffect(() => {
    let active = true;
    void loadCustomFramesAsync().then((loaded) => {
      if (active) setCustomFrames(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist user booth preferences
  useEffect(() => {
    persistBoothPreferences(prefs);
  }, [prefs]);

  // Live Indonesian clock
  useEffect(() => {
    const updateClock = () => {
      setClockText(
        new Date().toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      );
    };
    updateClock();
    const timer = window.setInterval(updateClock, 15000);
    return () => window.clearInterval(timer);
  }, []);

  // Helper to get raw HTMLCanvasElement array for the active photostrip slots
  const getStripRawCanvases = useCallback((): (HTMLCanvasElement | null)[] => {
    return Array.from({ length: totalShots }, (_, idx) => {
      const id = stripSlotIds[idx];
      if (!id) return null;
      return allShotsRef.current.find((item) => item.id === id)?.canvas ?? null;
    });
  }, [stripSlotIds, totalShots]);

  // Re-render printable photostrip canvas whenever preferences/slots/frame change
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderPhotoFrame(canvas, {
      layout: prefs.layout,
      theme: prefs.theme,
      filter: prefs.filter,
      frameStyle: prefs.frameStyle,
      printFormat: prefs.printFormat,
      photos: getStripRawCanvases(),
      customCaption: prefs.customCaption,
      frameTemplateId,
      customFrameOverlay: customFrameRef.current,
      showFooterWithOverlay,
    });
  }, [
    prefs.layout,
    prefs.theme,
    prefs.filter,
    prefs.frameStyle,
    prefs.printFormat,
    prefs.customCaption,
    getStripRawCanvases,
    frameTemplateId,
    showFooterWithOverlay,
  ]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas, renderVersion]);

  useEffect(() => {
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => redrawCanvas());
    }
  }, [redrawCanvas]);

  // Sync camera stream
  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = all.filter((d) => d.kind === 'videoinput');
      setDevices(videoInputs);
      if (videoInputs.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(videoInputs[0].deviceId);
      }
    } catch {
      // ignore
    }
  }, [selectedDeviceId]);

  const initCamera = useCallback(
    async (deviceId?: string) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraState('error');
        setCameraError(
          'Browser ini tidak mendukung akses kamera. Anda tetap bisa mengunggah foto dari perangkat.'
        );
        return;
      }

      stopCameraStream();
      setCameraState('loading');
      setCameraError(null);

      try {
        const videoConstraints: MediaTrackConstraints = {
          width: { ideal: 1280 },
          height: { ideal: 960 },
        };
        if (deviceId) {
          videoConstraints.deviceId = { exact: deviceId };
        } else {
          videoConstraints.facingMode = 'user';
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        setCameraState('ready');
        setStatusMessage(`Kamera siap · Bebas ambil foto (${maxSessionMinutes} menit)`);
        await refreshDevices();
      } catch (err) {
        setCameraState('error');
        const message =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Izin kamera ditolak. Aktifkan izin kamera pada browser lalu klik Coba Lagi.'
            : err instanceof DOMException && err.name === 'NotFoundError'
              ? 'Kamera tidak ditemukan pada perangkat ini. Anda bisa mengunggah foto langsung.'
              : 'Tidak dapat mengakses kamera saat ini. Pastikan tidak dipakai aplikasi lain.';
        setCameraError(message);
      }
    },
    [maxSessionMinutes, refreshDevices, stopCameraStream]
  );

  useEffect(() => {
    void initCamera();
    return () => {
      sessionTokenRef.current += 1;
      stopCameraStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update idle status text
  useEffect(() => {
    if (!isCapturing) {
      if (sessionShots.length > 0) {
        setStatusMessage(
          `${sessionShots.length} foto diambil · ${capturedCount}/${totalShots} di photostrip`
        );
      } else {
        setStatusMessage(`Kamera siap · Sesi maks. ${maxSessionMinutes} menit`);
      }
    }
  }, [capturedCount, isCapturing, maxSessionMinutes, sessionShots.length, totalShots]);

  // Upload all session photos + final photostrip to Google Drive folder & return share URL
  const uploadSessionToDrive = useCallback(
    async (explicitToken?: string) => {
      const token = explicitToken ?? getAccessToken();
      if (!token) {
        setDriveUploadState({
          ...INITIAL_DRIVE_UPLOAD_STATE,
          status: 'needs-auth',
        });
        return;
      }

      if (uploadedFolderRef.current) {
        setDriveUploadState({
          status: 'done',
          progressCurrent: 1,
          progressTotal: 1,
          folderUrl: uploadedFolderRef.current.webViewLink,
          folderName: uploadedFolderRef.current.name,
          errorMessage: null,
        });
        return;
      }

      const canvas = canvasRef.current;
      const allShots = allShotsRef.current;
      const isDual4R = prefs.printFormat === 'dual-4r' && isStripLayout(prefs.layout);
      const totalFiles =
        (canvas && hasAnyPhoto ? (isDual4R ? 2 : 1) : 0) + allShots.length;

      if (totalFiles === 0) {
        setDriveUploadState({
          status: 'error',
          progressCurrent: 0,
          progressTotal: 0,
          folderUrl: null,
          folderName: null,
          errorMessage: 'Tidak ada foto untuk diunggah.',
        });
        return;
      }

      setDriveUploadState({
        status: 'uploading',
        progressCurrent: 0,
        progressTotal: totalFiles,
        folderUrl: null,
        folderName: null,
        errorMessage: null,
      });

      try {
        setDriveError(null);
        const rootName = paymentConfig.driveRootFolderName.trim() || 'Zufa Studio Photos';
        const rootFolder = await getOrCreateFolder(token, rootName);

        const sessionFolderName = `Zufa-${formatFolderTimestamp()}_${layoutInfo.shortLabel.replace(
          /\s+/g,
          ''
        )}`;
        const sessionFolder = await createFolder(token, sessionFolderName, rootFolder.id);
        const shareResult = await makeFolderShareable(token, sessionFolder.id);

        let uploaded = 0;

        // 1. Upload final composed photostrip / 4R sheet PNG
        if (canvas && hasAnyPhoto) {
          redrawCanvas();
          const mainBlob = await canvasToBlob(canvas, 'image/png');
          await uploadBlobToDriveFolder(
            token,
            sessionFolder.id,
            isDual4R ? '00-Cetak-4R-2Strip-Zufa-Studio.png' : '00-Photostrip-Zufa-Studio.png',
            mainBlob,
            'image/png'
          );
          uploaded += 1;
          setDriveUploadState((prev) => ({ ...prev, progressCurrent: uploaded }));

          // Also include a clean single vertical strip when dual-4r is selected
          if (isDual4R) {
            const singleCanvas = document.createElement('canvas');
            renderPhotoFrame(singleCanvas, {
              layout: prefs.layout,
              theme: prefs.theme,
              filter: prefs.filter,
              frameStyle: prefs.frameStyle,
              printFormat: 'single-strip',
              photos: getStripRawCanvases(),
              customCaption: prefs.customCaption,
              frameTemplateId,
              customFrameOverlay: customFrameRef.current,
              showFooterWithOverlay,
            });
            const singleBlob = await canvasToBlob(singleCanvas, 'image/png');
            await uploadBlobToDriveFolder(
              token,
              sessionFolder.id,
              '00-Strip-Satuan-Zufa-Studio.png',
              singleBlob,
              'image/png'
            );
            uploaded += 1;
            setDriveUploadState((prev) => ({ ...prev, progressCurrent: uploaded }));
          }
        }

        // 2. Upload every individual captured photo (with active filter applied)
        const filterCss = getFilterOption(prefs.filter).css;
        for (let i = 0; i < allShots.length; i++) {
          const entry = allShots[i];
          const filteredCanvas =
            filterCss && filterCss !== 'none'
              ? renderFilteredJpegCanvas(entry.canvas, filterCss)
              : entry.canvas;
          const jpgBlob = await canvasToBlob(filteredCanvas, 'image/jpeg', 0.9);
          const num = String(i + 1).padStart(2, '0');
          await uploadBlobToDriveFolder(
            token,
            sessionFolder.id,
            `${num}-Foto-Zufa.jpg`,
            jpgBlob,
            'image/jpeg'
          );
          uploaded += 1;
          setDriveUploadState((prev) => ({ ...prev, progressCurrent: uploaded }));
        }

        uploadedFolderRef.current = sessionFolder;
        setDriveUploadState({
          status: 'done',
          progressCurrent: uploaded,
          progressTotal: totalFiles,
          folderUrl: sessionFolder.webViewLink,
          folderName: sessionFolder.name,
          errorMessage: null,
          shareWarning: shareResult.shared ? null : shareResult.error ?? 'Tautan publik perlu diaktifkan manual di Google Drive.',
        });
        showToast(
          shareResult.shared
            ? 'Semua foto tersimpan di Google Drive!'
            : 'Foto tersimpan! Aktifkan berbagi link folder di Google Drive.',
          'success'
        );
        void refreshDriveFolders(token);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearCachedToken();
          setGoogleUser(null);
          setDriveFolders([]);
          setDriveRootUrl(null);
          setDriveError(err.message);
          setDriveUploadState({
            ...INITIAL_DRIVE_UPLOAD_STATE,
            status: 'needs-auth',
            errorMessage: err.message,
          });
          showToast(err.message);
        } else {
          const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto.';
          setDriveError(msg);
          setDriveUploadState({
            status: 'error',
            progressCurrent: 0,
            progressTotal: totalFiles,
            folderUrl: null,
            folderName: null,
            errorMessage: msg,
          });
        }
      }
    },
    [
      frameTemplateId,
      getStripRawCanvases,
      hasAnyPhoto,
      layoutInfo.shortLabel,
      paymentConfig.driveRootFolderName,
      prefs.customCaption,
      prefs.filter,
      prefs.frameStyle,
      prefs.layout,
      prefs.printFormat,
      prefs.theme,
      redrawCanvas,
      refreshDriveFolders,
      showFooterWithOverlay,
      showToast,
    ]
  );

  // Triggered when 7-minute timer hits 00:00 OR user clicks "Selesai & Kode QR"
  const openSessionComplete = useCallback(
    (autoUpload = true) => {
      sessionTokenRef.current += 1;
      setCountdown(null);
      setIsCapturing(false);
      setActiveSlotIndex(null);
      setNeedsFrameSelection(false);
      setBrowseFramesOpen(false);
      setSessionDeadlineMs(null);
      setRemainingSeconds(null);

      // Snapshot final composed strip PNG for display
      redrawCanvas();
      if (canvasRef.current && hasAnyPhoto) {
        setStripPreviewDataUrl(canvasRef.current.toDataURL('image/png'));
      } else {
        setStripPreviewDataUrl(null);
      }

      setSessionCompleteOpen(true);
      setView('studio');

      if (autoUpload && (allShotsRef.current.length > 0 || hasAnyPhoto)) {
        if (getAccessToken()) {
          void uploadSessionToDrive();
        } else {
          setDriveUploadState({
            ...INITIAL_DRIVE_UPLOAD_STATE,
            status: 'needs-auth',
          });
        }
      }
    },
    [hasAnyPhoto, redrawCanvas, uploadSessionToDrive]
  );

  // 7-minute session countdown loop
  useEffect(() => {
    if (!sessionDeadlineMs || sessionCompleteOpen) return;

    const tick = () => {
      const diffSec = Math.max(0, Math.ceil((sessionDeadlineMs - Date.now()) / 1000));
      setRemainingSeconds(diffSec);

      if (diffSec === 30 && !warned30sRef.current) {
        warned30sRef.current = true;
        if (prefs.soundEnabled) playCountdownBeep(true);
        showToast('Sisa waktu sesi tinggal 30 detik!');
      }

      if (diffSec === 0) {
        showToast('Waktu sesi selesai! Menyiapkan kode QR unduhan…');
        openSessionComplete(true);
      }
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [openSessionComplete, prefs.soundEnabled, sessionCompleteOpen, sessionDeadlineMs, showToast]);

  const startSessionTimerIfNeeded = useCallback(() => {
    if (!sessionDeadlineMs && !sessionCompleteOpen) {
      warned30sRef.current = false;
      const ms = maxSessionMinutes * 60 * 1000;
      setSessionDeadlineMs(Date.now() + ms);
      setRemainingSeconds(maxSessionMinutes * 60);
    }
  }, [maxSessionMinutes, sessionCompleteOpen, sessionDeadlineMs]);

  // Append a newly captured/loaded raw canvas to the unlimited session roll
  const appendShotToRoll = useCallback(
    (shotCanvas: HTMLCanvasElement, targetSlotIndex?: number) => {
      shotCounterRef.current += 1;
      const id = `shot-${Date.now()}-${shotCounterRef.current}`;
      const thumbUrl = shotCanvas.toDataURL('image/jpeg', 0.72);

      allShotsRef.current = [...allShotsRef.current, { id, canvas: shotCanvas }];
      setSessionShots((prev) => [...prev, { id, thumbUrl }]);

      setStripSlotIds((prev) => {
        const next = Array.from({ length: totalShots }, (_, idx) => prev[idx] ?? null);
        if (typeof targetSlotIndex === 'number' && targetSlotIndex < totalShots) {
          next[targetSlotIndex] = id;
        } else {
          const firstEmpty = next.findIndex((item) => !item);
          if (firstEmpty !== -1) {
            next[firstEmpty] = id;
          }
        }
        return next;
      });

      uploadedFolderRef.current = null;
      setIsSavedCurrent(false);
      setRenderVersion((v) => v + 1);
      startSessionTimerIfNeeded();
    },
    [startSessionTimerIfNeeded, totalShots]
  );

  // Toggle a shot from the unlimited roll into/out of the photostrip slots
  const handleToggleShotInStrip = useCallback(
    (shotId: string) => {
      setStripSlotIds((prev) => {
        const next = Array.from({ length: totalShots }, (_, idx) => prev[idx] ?? null);
        const existingIdx = next.findIndex((id) => id === shotId);
        if (existingIdx !== -1) {
          next[existingIdx] = null;
        } else {
          const emptyIdx = next.findIndex((id) => !id);
          if (emptyIdx !== -1) {
            next[emptyIdx] = shotId;
          } else {
            // Replace last slot if all slots are already full
            next[totalShots - 1] = shotId;
          }
        }
        return next;
      });
      uploadedFolderRef.current = null;
      setIsSavedCurrent(false);
      setRenderVersion((v) => v + 1);
    },
    [totalShots]
  );

  const handleDeleteShotFromRoll = useCallback(
    (shotId: string) => {
      allShotsRef.current = allShotsRef.current.filter((item) => item.id !== shotId);
      setSessionShots((prev) => prev.filter((item) => item.id !== shotId));
      setStripSlotIds((prev) => prev.map((id) => (id === shotId ? null : id)));
      uploadedFolderRef.current = null;
      setIsSavedCurrent(false);
      setRenderVersion((v) => v + 1);
    },
    []
  );

  // Cancelable countdown timer
  const runCountdown = useCallback(
    (seconds: number, token: number): Promise<boolean> => {
      return new Promise((resolve) => {
        let remaining = seconds;
        setCountdown(remaining);
        if (prefs.soundEnabled) playCountdownBeep(remaining === 1);

        const interval = window.setInterval(() => {
          if (sessionTokenRef.current !== token) {
            window.clearInterval(interval);
            setCountdown(null);
            resolve(false);
            return;
          }
          remaining -= 1;
          if (remaining > 0) {
            setCountdown(remaining);
            if (prefs.soundEnabled) playCountdownBeep(remaining === 1);
          } else {
            window.clearInterval(interval);
            setCountdown(null);
            resolve(true);
          }
        }, 1000);
      });
    },
    [prefs.soundEnabled]
  );

  const captureFromVideoAndAdd = useCallback(
    (targetSlotIndex?: number) => {
      const video = videoRef.current;
      if (!video || !video.videoWidth) return false;
      if (prefs.soundEnabled) playShutterSound();
      setFlashKey((k) => k + 1);
      const shotCanvas = captureRawShotFromVideo(video, prefs.mirrored);
      appendShotToRoll(shotCanvas, targetSlotIndex);
      return true;
    },
    [appendShotToRoll, prefs.mirrored, prefs.soundEnabled]
  );

  // Auto-strip: captures `totalShots` back-to-back into the unlimited roll + fills strip slots
  const startAutoStrip = useCallback(async () => {
    if (!isBoothUnlocked || sessionCompleteOpen) {
      showToast('Selesaikan pembayaran QRIS terlebih dahulu.');
      return;
    }
    if (cameraState !== 'ready' || isCapturing) return;
    setView('studio');
    startSessionTimerIfNeeded();

    const token = sessionTokenRef.current + 1;
    sessionTokenRef.current = token;
    setIsCapturing(true);

    for (let i = 0; i < totalShots; i++) {
      if (sessionTokenRef.current !== token) break;
      setActiveSlotIndex(i);
      setStatusMessage(`Auto-Strip · Bersiap foto ${i + 1} dari ${totalShots}`);

      const completed = await runCountdown(prefs.countdownSeconds, token);
      if (!completed || sessionTokenRef.current !== token) break;

      captureFromVideoAndAdd(i);

      if (i < totalShots - 1) {
        await new Promise((res) => window.setTimeout(res, 650));
      }
    }

    if (sessionTokenRef.current === token) {
      setIsCapturing(false);
      setActiveSlotIndex(null);
      showToast('Auto-Strip selesai! Anda masih bisa foto lagi selama waktu tersisa.', 'success');
    }
  }, [
    cameraState,
    captureFromVideoAndAdd,
    isBoothUnlocked,
    isCapturing,
    prefs.countdownSeconds,
    runCountdown,
    sessionCompleteOpen,
    showToast,
    startSessionTimerIfNeeded,
    totalShots,
  ]);

  const cancelSession = useCallback(() => {
    sessionTokenRef.current += 1;
    setCountdown(null);
    setIsCapturing(false);
    setActiveSlotIndex(null);
    setStatusMessage('Hitung mundur dibatalkan');
  }, []);

  // Unlimited free capture: takes 1 photo and appends it to the unlimited roll
  const captureFreeShot = useCallback(async () => {
    if (!isBoothUnlocked || sessionCompleteOpen || cameraState !== 'ready' || isCapturing) return;
    startSessionTimerIfNeeded();

    const token = sessionTokenRef.current + 1;
    sessionTokenRef.current = token;
    setIsCapturing(true);
    setStatusMessage(`Bersiap mengambil foto #${allShotsRef.current.length + 1}`);

    const completed = await runCountdown(prefs.countdownSeconds, token);
    if (completed && sessionTokenRef.current === token) {
      captureFromVideoAndAdd();
      showToast(`Foto #${allShotsRef.current.length} tersimpan ke rol sesi.`, 'success');
    }

    if (sessionTokenRef.current === token) {
      setIsCapturing(false);
    }
  }, [
    cameraState,
    captureFromVideoAndAdd,
    isBoothUnlocked,
    isCapturing,
    prefs.countdownSeconds,
    runCountdown,
    sessionCompleteOpen,
    showToast,
    startSessionTimerIfNeeded,
  ]);

  const retakeSlot = useCallback(
    async (slotIndex: number) => {
      if (!isBoothUnlocked || sessionCompleteOpen || cameraState !== 'ready' || isCapturing) return;
      startSessionTimerIfNeeded();

      const token = sessionTokenRef.current + 1;
      sessionTokenRef.current = token;
      setIsCapturing(true);
      setActiveSlotIndex(slotIndex);
      setStatusMessage(`Foto ulang slot ${slotIndex + 1}`);

      const completed = await runCountdown(prefs.countdownSeconds, token);
      if (completed && sessionTokenRef.current === token) {
        captureFromVideoAndAdd(slotIndex);
        showToast(`Slot ${slotIndex + 1} diperbarui.`, 'success');
      }

      if (sessionTokenRef.current === token) {
        setIsCapturing(false);
        setActiveSlotIndex(null);
      }
    },
    [
      cameraState,
      captureFromVideoAndAdd,
      isBoothUnlocked,
      isCapturing,
      prefs.countdownSeconds,
      runCountdown,
      sessionCompleteOpen,
      showToast,
      startSessionTimerIfNeeded,
    ]
  );

  const handleUploadFiles = useCallback(
    async (files: FileList) => {
      const list = Array.from(files);
      if (list.length === 0) return;

      try {
        const loaded = await Promise.all(list.map((file) => loadImageFileToCanvas(file)));
        loaded.forEach((canvasImg) => appendShotToRoll(canvasImg));
        showToast(`${loaded.length} foto ditambahkan ke rol sesi.`, 'success');
      } catch {
        showToast('Gagal memuat salah satu file gambar.');
      }
    },
    [appendShotToRoll, showToast]
  );

  const handleUploadToSlot = useCallback(
    async (slotIndex: number, file: File) => {
      try {
        const canvasImg = await loadImageFileToCanvas(file);
        appendShotToRoll(canvasImg, slotIndex);
        showToast(`Slot ${slotIndex + 1} diperbarui dari file.`, 'success');
      } catch {
        showToast('Gagal membaca file gambar.');
      }
    },
    [appendShotToRoll, showToast]
  );

  const handleUploadFrame = useCallback(
    async (file: File) => {
      if (!file.type.includes('png')) {
        showToast('Gunakan file PNG transparan untuk frame overlay.');
        return;
      }
      try {
        const img = await loadOverlayFrameImage(file);
        customFrameRef.current = img;
        setCustomFrameName(file.name);
        setActiveCustomFrameId(null);
        setShowFooterWithOverlay(false);
        setIsSavedCurrent(false);

        const aspect = img.naturalWidth / img.naturalHeight;
        if (aspect >= 0.3 && aspect <= 0.42 && prefs.layout !== 'jepreto3') {
          setPrefs((prev) => ({ ...prev, layout: 'jepreto3' }));
          showToast('Frame PNG diterapkan · Layout disesuaikan ke Strip PNG (600×1650).', 'success');
        } else {
          setRenderVersion((v) => v + 1);
          showToast('Frame PNG transparan berhasil diterapkan.', 'success');
        }
      } catch {
        showToast('Gagal memuat file frame PNG.');
      }
    },
    [prefs.layout, showToast]
  );

  const handleRemoveFrame = useCallback(() => {
    customFrameRef.current = null;
    setCustomFrameName(null);
    setActiveCustomFrameId(null);
    setShowFooterWithOverlay(false);
    setIsSavedCurrent(false);
    setRenderVersion((v) => v + 1);
    showToast('Frame PNG kustom dilepas.');
  }, [showToast]);

  const handleSelectBuiltInFrame = useCallback((template: FrameTemplate) => {
    customFrameRef.current = null;
    setCustomFrameName(null);
    setActiveCustomFrameId(null);
    setShowFooterWithOverlay(false);
    setFrameTemplateId(template.id);
    setPrefs((prev) => ({
      ...prev,
      theme: template.theme,
      frameStyle: template.frameStyle,
    }));
    setIsSavedCurrent(false);
    setRenderVersion((v) => v + 1);
  }, []);

  const handleSelectCustomSavedFrame = useCallback(
    async (frame: CustomSavedFrame) => {
      try {
        const img = await loadImageFromDataUrl(frame.dataUrl);
        customFrameRef.current = img;
        setCustomFrameName(frame.name);
        setActiveCustomFrameId(frame.id);
        setShowFooterWithOverlay(false);
        setIsSavedCurrent(false);
        if (frame.layoutHint !== 'any' && !paymentConfig.enabled) {
          setPrefs((prev) => ({ ...prev, layout: frame.layoutHint as LayoutId }));
        }
        setRenderVersion((v) => v + 1);
      } catch {
        showToast('Gagal memuat frame kustom tersebut.');
      }
    },
    [paymentConfig.enabled, showToast]
  );

  const handleAddCustomFrame = useCallback(
    async (frame: CustomSavedFrame): Promise<boolean> => {
      if (countCustomFramesForLayout(customFrames, frame.layoutHint) >= MAX_CUSTOM_FRAMES_PER_LAYOUT) {
        return false;
      }
      const ok = await saveCustomFrameAsync(frame);
      if (ok) {
        setCustomFrames((prev) => [frame, ...prev]);
      }
      return ok;
    },
    [customFrames]
  );

  const handleDeleteCustomFrame = useCallback(
    (id: string) => {
      setCustomFrames((prev) => prev.filter((item) => item.id !== id));
      void deleteCustomFrameAsync(id);
      if (activeCustomFrameId === id) {
        customFrameRef.current = null;
        setCustomFrameName(null);
        setActiveCustomFrameId(null);
        setRenderVersion((v) => v + 1);
      }
    },
    [activeCustomFrameId]
  );

  const handleDownloadTemplate = useCallback(() => {
    downloadTransparentTemplate(prefs.layout, prefs.theme);
    showToast('Template PNG transparan diunduh.', 'success');
  }, [prefs.layout, prefs.theme, showToast]);

  const resetAllPhotosAndState = useCallback(() => {
    allShotsRef.current = [];
    setSessionShots([]);
    setStripSlotIds([]);
    customFrameRef.current = null;
    setCustomFrameName(null);
    setActiveCustomFrameId(null);
    setShowFooterWithOverlay(false);
    setStripPreviewDataUrl(null);
    uploadedFolderRef.current = null;
    setDriveUploadState(INITIAL_DRIVE_UPLOAD_STATE);
    setIsSavedCurrent(false);
    setRenderVersion((v) => v + 1);
  }, []);

  const handleClearSession = useCallback(() => {
    resetAllPhotosAndState();
    setPrefs((prev) => ({ ...prev, filter: 'normal' }));
    showToast('Foto sesi dibersihkan.');
  }, [resetAllPhotosAndState, showToast]);

  const handleLayoutChange = useCallback((layout: LayoutId) => {
    setPrefs((prev) => ({ ...prev, layout }));
    uploadedFolderRef.current = null;
    setIsSavedCurrent(false);
  }, []);

  const handleThemeChange = useCallback((theme: ThemeId) => {
    setPrefs((prev) => ({ ...prev, theme }));
    uploadedFolderRef.current = null;
    setIsSavedCurrent(false);
  }, []);

  const handleFilterChange = useCallback((filter: FilterId) => {
    setPrefs((prev) => ({ ...prev, filter }));
    uploadedFolderRef.current = null;
    setIsSavedCurrent(false);
  }, []);

  const handleFrameStyleChange = useCallback((frameStyle: FrameStyleId) => {
    setPrefs((prev) => ({ ...prev, frameStyle }));
    uploadedFolderRef.current = null;
    setIsSavedCurrent(false);
  }, []);

  const handlePrintFormatChange = useCallback((printFormat: PrintFormatId) => {
    setPrefs((prev) => ({ ...prev, printFormat }));
    uploadedFolderRef.current = null;
    setIsSavedCurrent(false);
  }, []);

  const handleDownload = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !hasAnyPhoto) {
      showToast('Ambil atau unggah foto terlebih dahulu.');
      return;
    }
    const link = document.createElement('a');
    link.download = `Zufa-Studio-${prefs.layout}-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast('File PNG siap diunduh.', 'success');
  }, [hasAnyPhoto, prefs.layout, showToast]);

  const printDataUrl = useCallback((dataUrl: string) => {
    setPrintImageSrc(dataUrl);
    window.setTimeout(() => window.print(), 120);
  }, []);

  const handlePrintCurrent = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !hasAnyPhoto) {
      showToast('Ambil atau unggah foto terlebih dahulu.');
      return;
    }
    printDataUrl(canvas.toDataURL('image/png'));
  }, [hasAnyPhoto, printDataUrl, showToast]);

  const handleSaveToGallery = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !hasAnyPhoto) {
      showToast('Ambil foto terlebih dahulu sebelum menyimpan.');
      return;
    }
    const dataUrl = createThumbnailDataUrl(canvas);
    const newStrip: SavedStrip = {
      id: `${Date.now()}`,
      createdAt: new Date().toISOString(),
      layout: prefs.layout,
      theme: prefs.theme,
      filter: prefs.filter,
      frameStyle: prefs.frameStyle,
      caption: prefs.customCaption.trim() || formatIndonesianDate(),
      imageDataUrl: dataUrl,
      width: canvas.width,
      height: canvas.height,
    };

    const next = [newStrip, ...savedStrips];
    const result = persistSavedStrips(next);
    if (result.ok) {
      setSavedStrips(loadSavedStrips());
      setIsSavedCurrent(true);
      showToast(
        result.trimmed
          ? 'Tersimpan. Foto terlama dihapus karena ruang penyimpanan penuh.'
          : 'Foto disimpan ke Galeri Lokal.',
        'success'
      );
    } else {
      showToast('Penyimpanan browser penuh. Hapus beberapa foto di Galeri.');
    }
  }, [
    hasAnyPhoto,
    prefs.customCaption,
    prefs.filter,
    prefs.frameStyle,
    prefs.layout,
    prefs.theme,
    savedStrips,
    showToast,
  ]);

  const handleDeleteStrip = useCallback(
    (id: string) => {
      const next = savedStrips.filter((item) => item.id !== id);
      setSavedStrips(next);
      persistSavedStrips(next);
      showToast('Foto dihapus dari galeri.');
    },
    [savedStrips, showToast]
  );

  const handleClearGallery = useCallback(() => {
    setSavedStrips([]);
    persistSavedStrips([]);
    showToast('Semua foto di galeri lokal dihapus.');
  }, [showToast]);

  const handleUpdatePaymentConfig = useCallback((next: PaymentConfig) => {
    setPaymentConfig(next);
    persistPaymentConfig(next);
  }, []);

  const handleUnlockWithPin = useCallback(
    (layout: LayoutId) => {
      const amount = paymentConfig.prices[layout] ?? 0;
      const nowIso = new Date().toISOString();
      const id = `${Date.now()}`;
      const nextTx: PaymentTransaction[] = [
        { id, createdAt: nowIso, layout, amount, method: 'pin' },
        ...transactions,
      ];
      setTransactions(nextTx);
      persistTransactions(nextTx);

      resetAllPhotosAndState();
      setPrefs((prev) => ({ ...prev, layout }));
      setActiveSession({ id, layout, amount, startedAt: nowIso, method: 'pin' });
      setSessionCompleteOpen(false);
      setSessionDeadlineMs(null);
      setRemainingSeconds(null);
      setNeedsFrameSelection(true);
      setView('studio');
      showToast('Pembayaran dikonfirmasi. Silakan pilih frame foto!', 'success');
    },
    [paymentConfig.prices, resetAllPhotosAndState, showToast, transactions]
  );

  const handleUnlockWithVoucher = useCallback(
    (voucher: VoucherCode) => {
      const amount = paymentConfig.prices[voucher.layout] ?? 0;
      const nowIso = new Date().toISOString();
      const id = `${Date.now()}`;

      const nextVouchers = vouchers.map((v) =>
        v.code === voucher.code ? { ...v, used: true, usedAt: nowIso } : v
      );
      setVouchers(nextVouchers);
      persistVouchers(nextVouchers);

      const nextTx: PaymentTransaction[] = [
        {
          id,
          createdAt: nowIso,
          layout: voucher.layout,
          amount,
          method: 'voucher',
          reference: voucher.code,
        },
        ...transactions,
      ];
      setTransactions(nextTx);
      persistTransactions(nextTx);

      resetAllPhotosAndState();
      setPrefs((prev) => ({ ...prev, layout: voucher.layout }));
      setActiveSession({ id, layout: voucher.layout, amount, startedAt: nowIso, method: 'voucher' });
      setSessionCompleteOpen(false);
      setSessionDeadlineMs(null);
      setRemainingSeconds(null);
      setNeedsFrameSelection(true);
      setView('studio');
      showToast(`Voucher ${voucher.code} aktif! Pilih frame favoritmu.`, 'success');
    },
    [paymentConfig.prices, resetAllPhotosAndState, showToast, transactions, vouchers]
  );

  const handleFinishAndLock = useCallback(() => {
    cancelSession();
    resetAllPhotosAndState();
    setNeedsFrameSelection(false);
    setBrowseFramesOpen(false);
    setSessionCompleteOpen(false);
    setSessionDeadlineMs(null);
    setRemainingSeconds(null);
    setActiveSession(null);
    showToast(
      paymentConfig.enabled
        ? 'Sesi selesai. Layar kembali terkunci untuk pelanggan berikutnya.'
        : 'Sesi baru siap dimulai.'
    );
  }, [cancelSession, paymentConfig.enabled, resetAllPhotosAndState, showToast]);

  const handleAddVoucher = useCallback(
    (voucher: VoucherCode) => {
      const next = [voucher, ...vouchers];
      setVouchers(next);
      persistVouchers(next);
    },
    [vouchers]
  );

  const handleDeleteVoucher = useCallback(
    (code: string) => {
      const next = vouchers.filter((v) => v.code !== code);
      setVouchers(next);
      persistVouchers(next);
    },
    [vouchers]
  );

  const handleClearTransactions = useCallback(() => {
    setTransactions([]);
    persistTransactions([]);
    showToast('Riwayat transaksi dihapus.');
  }, [showToast]);

  const handleQuickStartFree = useCallback(() => {
    const nowIso = new Date().toISOString();
    resetAllPhotosAndState();
    setActiveSession({
      id: `${Date.now()}`,
      layout: prefs.layout,
      amount: 0,
      startedAt: nowIso,
      method: 'pin',
    });
    setSessionCompleteOpen(false);
    setSessionDeadlineMs(null);
    setRemainingSeconds(null);
    setNeedsFrameSelection(true);
    setView('studio');
    showToast('1 sesi dibuka tanpa kunci pembayaran.', 'success');
  }, [prefs.layout, resetAllPhotosAndState, showToast]);

  const handleConfirmAddTime = useCallback(
    (pkg: AddTimeOption) => {
      const now = Date.now();
      const baseMs = sessionDeadlineMs && sessionDeadlineMs > now ? sessionDeadlineMs : now;
      const nextDeadline = baseMs + pkg.minutes * 60 * 1000;
      const nextRemainingSec = Math.ceil((nextDeadline - now) / 1000);

      warned30sRef.current = false;
      setSessionDeadlineMs(nextDeadline);
      setRemainingSeconds(nextRemainingSec);
      setAddTimeOpen(false);
      setSessionCompleteOpen(false);
      uploadedFolderRef.current = null;
      setDriveUploadState(INITIAL_DRIVE_UPLOAD_STATE);
      setView('studio');

      if (paymentConfig.enabled) {
        const newTx: PaymentTransaction = {
          id: `${now}`,
          createdAt: new Date(now).toISOString(),
          layout: prefs.layout,
          amount: pkg.price,
          method: 'pin',
          kind: 'add_time',
          addTimeMinutes: pkg.minutes,
        };
        const nextTx = [newTx, ...transactions];
        setTransactions(nextTx);
        persistTransactions(nextTx);
      }

      showToast(`Waktu ditambah +${pkg.minutes} menit! Silakan lanjut berfoto.`, 'success');
    },
    [paymentConfig.enabled, prefs.layout, sessionDeadlineMs, showToast, transactions]
  );

  // Google Sign-In & account switching handler
  const handleGoogleSignIn = useCallback(
    async (uploadAfterLogin = false, forceResetFolder = false) => {
      setIsGoogleSigningIn(true);
      setDriveError(null);
      try {
        const result = await googleSignIn({ forceConsent: true });
        if (result) {
          if (forceResetFolder) {
            uploadedFolderRef.current = null;
          }
          setGoogleUser(result.user);
          setDriveFolders([]);
          setDriveRootUrl(null);
          showToast(`Terhubung ke Google Drive (${result.user.email})`, 'success');
          if (uploadAfterLogin) {
            void uploadSessionToDrive(result.accessToken);
          } else {
            void refreshDriveFolders(result.accessToken);
          }
        }
      } catch (err) {
        const msg = formatGoogleAuthError(err);
        setDriveError(msg);
        if (uploadAfterLogin) {
          setDriveUploadState((prev) => ({
            ...prev,
            status: prev.status === 'done' ? 'done' : 'needs-auth',
            errorMessage: msg,
          }));
        }
        showToast(msg);
      } finally {
        setIsGoogleSigningIn(false);
      }
    },
    [refreshDriveFolders, showToast, uploadSessionToDrive]
  );

  const handleGoogleLogout = useCallback(async () => {
    await logoutGoogle();
    uploadedFolderRef.current = null;
    setGoogleUser(null);
    setDriveFolders([]);
    setDriveRootUrl(null);
    setDriveError(null);
    showToast('Koneksi Google Drive diputuskan.');
  }, [showToast]);

  const handleDeleteDriveFolder = useCallback(
    async (folder: DriveFolderInfo) => {
      const token = getAccessToken();
      if (!token) {
        showToast('Masuk ulang ke Google Drive terlebih dahulu.');
        return;
      }
      try {
        await deleteDriveFile(token, folder.id);
        setDriveFolders((prev) => prev.filter((item) => item.id !== folder.id));
        showToast(`Folder "${folder.name}" dihapus dari Google Drive.`, 'success');
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearCachedToken();
          setGoogleUser(null);
          setDriveError(err.message);
          showToast(err.message);
        } else {
          const msg = err instanceof Error ? err.message : 'Gagal menghapus folder di Google Drive.';
          setDriveError(msg);
          showToast(msg);
        }
      }
    },
    [showToast]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        view !== 'studio' ||
        !isBoothUnlocked ||
        needsFrameSelection ||
        browseFramesOpen ||
        sessionCompleteOpen
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (e.code === 'Space') {
        e.preventDefault();
        if (!isCapturing && cameraState === 'ready') {
          void captureFreeShot();
        }
      } else if (key === 'a' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        void startAutoStrip();
      } else if (key === 'm') {
        setPrefs((prev) => ({ ...prev, mirrored: !prev.mirrored }));
      } else if (key === 'g') {
        setPrefs((prev) => ({ ...prev, showGrid: !prev.showGrid }));
      } else if (key === 'r' && !e.metaKey && !e.ctrlKey && !isCapturing && hasAnyPhoto) {
        handleClearSession();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    browseFramesOpen,
    cameraState,
    captureFreeShot,
    handleClearSession,
    hasAnyPhoto,
    isBoothUnlocked,
    isCapturing,
    needsFrameSelection,
    sessionCompleteOpen,
    startAutoStrip,
    view,
  ]);

  const formatTopTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <>
      <div className="studio-app min-h-screen flex flex-col bg-[#0b0b0d] text-[#f4f4f5]">
        {/* Top Bar Contract: 3 zones separated by gap-8 */}
        <header className="sticky top-0 z-30 bg-[#0b0b0d]/92 backdrop-blur-md border-b border-white/8">
          <div className="max-w-7xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => setView('studio')}
              className="font-[var(--font-display)] text-lg font-extrabold tracking-tight text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Zufa Studio
            </button>

            <nav aria-label="Navigasi utama" className="flex items-center gap-6 text-sm font-medium">
              <button
                type="button"
                onClick={() => setView('studio')}
                className={`py-1 transition-colors border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'studio'
                    ? 'text-white border-amber-400'
                    : 'text-zinc-400 border-transparent hover:text-zinc-100'
                }`}
              >
                Studio
              </button>
              <button
                type="button"
                onClick={() => setView('gallery')}
                className={`py-1 transition-colors border-b-2 whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  view === 'gallery'
                    ? 'text-white border-amber-400'
                    : 'text-zinc-400 border-transparent hover:text-zinc-100'
                }`}
              >
                Galeri{savedStrips.length > 0 ? ` (${savedStrips.length})` : ''}
              </button>
              <button
                type="button"
                onClick={() => setView('cashier')}
                className={`py-1 transition-colors border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'cashier'
                    ? 'text-white border-amber-400'
                    : 'text-zinc-400 border-transparent hover:text-zinc-100'
                }`}
              >
                Kasir
              </button>
              <button
                type="button"
                onClick={() => setView('guide')}
                className={`py-1 transition-colors border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'guide'
                    ? 'text-white border-amber-400'
                    : 'text-zinc-400 border-transparent hover:text-zinc-100'
                }`}
              >
                Panduan
              </button>
            </nav>

            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <PWAInstallButton />
              {view === 'studio' ? (
                <button
                  type="button"
                  disabled={
                    !isBoothUnlocked ||
                    needsFrameSelection ||
                    browseFramesOpen ||
                    sessionCompleteOpen ||
                    cameraState !== 'ready' ||
                    isCapturing
                  }
                  onClick={() => void captureFreeShot()}
                  className="px-4 py-2 rounded-lg bg-amber-500 text-zinc-950 text-xs font-bold hover:bg-amber-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {!isBoothUnlocked
                    ? 'Terkunci'
                    : needsFrameSelection
                      ? 'Pilih Frame'
                      : sessionCompleteOpen
                        ? 'Sesi Selesai'
                        : 'Ambil Foto'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setView('studio')}
                  className="px-4 py-2 rounded-lg bg-amber-500 text-zinc-950 text-xs font-bold hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Buka Studio
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Payment Gate */}
        {view === 'studio' && !isBoothUnlocked && (
          <main className="flex-1">
            <PaymentGate
              config={paymentConfig}
              vouchers={vouchers}
              initialLayout={prefs.layout}
              onUnlockWithPin={handleUnlockWithPin}
              onUnlockWithVoucher={handleUnlockWithVoucher}
              onOpenCashier={() => setView('cashier')}
            />
          </main>
        )}

        {/* Frame Picker (Post-payment OR Browse) */}
        {view === 'studio' &&
          isBoothUnlocked &&
          !sessionCompleteOpen &&
          (needsFrameSelection || browseFramesOpen) && (
            <main className="flex-1">
              <FramePickerView
                layout={prefs.layout}
                printFormat={prefs.printFormat}
                paidAmount={activeSession ? activeSession.amount : null}
                activeTemplateId={frameTemplateId}
                activeCustomFrameId={activeCustomFrameId}
                customFrames={customFrames}
                mode={needsFrameSelection ? 'post-payment' : 'browse'}
                onPrintFormatChange={handlePrintFormatChange}
                onSelectBuiltIn={handleSelectBuiltInFrame}
                onSelectCustom={(frame) => void handleSelectCustomSavedFrame(frame)}
                onContinue={() => {
                  const wasPostPayment = needsFrameSelection;
                  setNeedsFrameSelection(false);
                  setBrowseFramesOpen(false);
                  if (wasPostPayment) {
                    warned30sRef.current = false;
                    setSessionDeadlineMs(Date.now() + maxSessionMinutes * 60 * 1000);
                    setRemainingSeconds(maxSessionMinutes * 60);
                    showToast(
                      `Timer ${maxSessionMinutes} menit dimulai! Bebas ambil foto sebanyaknya.`,
                      'success'
                    );
                  } else {
                    showToast(`Frame "${activeFrameName}" siap digunakan.`, 'success');
                  }
                }}
                onClose={
                  browseFramesOpen && !needsFrameSelection
                    ? () => setBrowseFramesOpen(false)
                    : undefined
                }
              />
            </main>
          )}

        {/* Session Complete & QR Code Download Screen */}
        {view === 'studio' && isBoothUnlocked && sessionCompleteOpen && (
          <main className="flex-1">
            <SessionCompleteView
              totalRawPhotos={sessionShots.length}
              stripPreviewDataUrl={stripPreviewDataUrl}
              driveState={driveUploadState}
              googleUserEmail={googleUser?.email ?? null}
              isSigningIn={isGoogleSigningIn}
              isKioskMode={paymentConfig.enabled}
              onSignInAndUpload={() => void handleGoogleSignIn(true, false)}
              onSwitchAccountAndUpload={() => void handleGoogleSignIn(true, true)}
              onRetryUpload={() => void uploadSessionToDrive()}
              onDownloadStrip={handleDownload}
              onPrintStrip={handlePrintCurrent}
              onBackToStudio={() => {
                setSessionCompleteOpen(false);
                if (remainingSeconds === null || remainingSeconds <= 0) {
                  setSessionDeadlineMs(null);
                  setRemainingSeconds(null);
                }
              }}
              onOpenAddTime={() => setAddTimeOpen(true)}
              onFinishSession={handleFinishAndLock}
              onNotify={showToast}
            />
          </main>
        )}

        {/* Main Studio View — kept mounted so webcam stream stays live */}
        <main
          className={
            view === 'studio' &&
            isBoothUnlocked &&
            !needsFrameSelection &&
            !browseFramesOpen &&
            !sessionCompleteOpen
              ? 'flex-1'
              : 'hidden'
          }
        >
          <div className="max-w-7xl mx-auto px-5 md:px-8 py-6 md:py-8 space-y-5">
            {/* Active Session Bar with 7-min countdown & quick finish */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#141417] border border-white/10">
              <p className="text-sm text-zinc-200 tabular-nums">
                {activeSession ? (
                  <>
                    Sesi aktif ·{' '}
                    <span className="font-semibold text-white">
                      {getLayoutOption(activeSession.layout).shortLabel}
                    </span>
                    {activeSession.amount > 0 && (
                      <>
                        {' · '}
                        <span className="text-amber-400 font-semibold">
                          {formatRupiah(activeSession.amount)}
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  <span>Mode Studio Bebas · Maks. {maxSessionMinutes} menit per sesi</span>
                )}
                {remainingSeconds !== null && (
                  <>
                    {' · '}
                    <span
                      className={`font-mono font-semibold ${
                        remainingSeconds <= 30
                          ? 'text-red-400'
                          : remainingSeconds <= 120
                            ? 'text-amber-400'
                            : 'text-zinc-100'
                      }`}
                    >
                      Sisa {formatTopTimer(remainingSeconds)}
                    </span>
                  </>
                )}
                {' · '}
                <span className="text-zinc-400">
                  {googleUser ? 'Google Drive terhubung' : 'Google Drive belum terhubung'}
                </span>
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAddTimeOpen(true)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#1e1e24] border border-white/12 text-zinc-100 text-xs font-semibold hover:bg-[#27272f] transition-colors cursor-pointer whitespace-nowrap"
                >
                  + Tambah Waktu
                </button>
                {sessionShots.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openSessionComplete(true)}
                    className="px-3.5 py-1.5 rounded-lg bg-amber-500 text-zinc-950 text-xs font-bold hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Selesai & Kode QR
                  </button>
                )}
                {paymentConfig.enabled && activeSession && (
                  <button
                    type="button"
                    onClick={handleFinishAndLock}
                    className="px-3.5 py-1.5 rounded-lg bg-white/10 text-zinc-100 text-xs font-semibold hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Kunci Ulang
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              {/* Left Column: Live Camera Stage + Unlimited Controls + Roll */}
              <section className="lg:col-span-7 xl:col-span-8 space-y-6">
                <div className="rounded-2xl bg-[#141417] border border-white/8 p-4 md:p-5 space-y-5">
                  <CameraStage
                    videoRef={videoRef}
                    cameraState={cameraState}
                    cameraError={cameraError}
                    mirrored={prefs.mirrored}
                    showGrid={prefs.showGrid}
                    filter={prefs.filter}
                    countdown={countdown}
                    flashKey={flashKey}
                    statusMessage={statusMessage}
                    isCapturing={isCapturing}
                    remainingSeconds={remainingSeconds}
                    totalShotsTaken={sessionShots.length}
                    onRetryCamera={() => void initCamera(selectedDeviceId || undefined)}
                    onUploadFiles={(files) => void handleUploadFiles(files)}
                  />

                  <BoothControls
                    prefs={prefs}
                    devices={devices}
                    selectedDeviceId={selectedDeviceId}
                    cameraReady={cameraState === 'ready'}
                    isCapturing={isCapturing}
                    hasCapturedPhotos={hasAnyPhoto || sessionShots.length > 0}
                    isSessionComplete={isSessionComplete}
                    customFrameName={customFrameName}
                    activeFrameName={activeFrameName}
                    showFooterWithOverlay={showFooterWithOverlay}
                    onOpenFramePicker={() => setBrowseFramesOpen(true)}
                    onLayoutChange={handleLayoutChange}
                    onThemeChange={handleThemeChange}
                    onFilterChange={handleFilterChange}
                    onCountdownChange={(seconds) =>
                      setPrefs((prev) => ({ ...prev, countdownSeconds: seconds }))
                    }
                    onToggleMirror={() =>
                      setPrefs((prev) => ({ ...prev, mirrored: !prev.mirrored }))
                    }
                    onToggleSound={() =>
                      setPrefs((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                    }
                    onToggleGrid={() =>
                      setPrefs((prev) => ({ ...prev, showGrid: !prev.showGrid }))
                    }
                    onCaptionChange={(customCaption) => {
                      setPrefs((prev) => ({ ...prev, customCaption }));
                      setIsSavedCurrent(false);
                    }}
                    onDeviceChange={(deviceId) => {
                      setSelectedDeviceId(deviceId);
                      void initCamera(deviceId);
                    }}
                    onStartSession={() => void startAutoStrip()}
                    onCancelSession={cancelSession}
                    onCaptureSingle={() => void captureFreeShot()}
                    onClearSession={handleClearSession}
                    onUploadFiles={(files) => void handleUploadFiles(files)}
                    onUploadFrame={(file) => void handleUploadFrame(file)}
                    onRemoveFrame={handleRemoveFrame}
                    onToggleFooterWithOverlay={() => {
                      setShowFooterWithOverlay((v) => !v);
                      setIsSavedCurrent(false);
                    }}
                    onDownloadTemplate={handleDownloadTemplate}
                  />

                  <SessionRoll
                    shots={sessionShots}
                    selectedIds={stripSlotIds}
                    totalSlots={totalShots}
                    filter={prefs.filter}
                    onToggleShotInStrip={handleToggleShotInStrip}
                    onDeleteShot={handleDeleteShotFromRoll}
                  />

                  <SlotStrip
                    totalShots={totalShots}
                    thumbnails={slotThumbnails}
                    filter={prefs.filter}
                    activeSlotIndex={activeSlotIndex}
                    cameraReady={cameraState === 'ready'}
                    isCapturing={isCapturing}
                    onRetakeSlot={(idx) => void retakeSlot(idx)}
                    onUploadToSlot={(idx, file) => void handleUploadToSlot(idx, file)}
                  />
                </div>
              </section>

              {/* Right Column: Live Print Preview */}
              <div className="lg:col-span-5 xl:col-span-4">
                <PreviewPanel
                  canvasRef={canvasRef}
                  layout={prefs.layout}
                  frameStyle={prefs.frameStyle}
                  printFormat={prefs.printFormat}
                  capturedCount={capturedCount}
                  totalSessionShots={sessionShots.length}
                  hasAnyPhoto={hasAnyPhoto}
                  isSavedCurrent={isSavedCurrent}
                  customFrameName={customFrameName}
                  onFrameStyleChange={handleFrameStyleChange}
                  onPrintFormatChange={handlePrintFormatChange}
                  onRemoveFrame={handleRemoveFrame}
                  onDownload={handleDownload}
                  onPrint={handlePrintCurrent}
                  onSaveToGallery={handleSaveToGallery}
                  onFinishToQr={() => openSessionComplete(true)}
                />
              </div>
            </div>
          </div>
        </main>

        {/* Gallery View */}
        {view === 'gallery' && (
          <main className="flex-1">
            <GalleryView
              strips={savedStrips}
              onDeleteStrip={handleDeleteStrip}
              onClearAll={handleClearGallery}
              onPrintDataUrl={printDataUrl}
              onGoToStudio={() => setView('studio')}
            />
          </main>
        )}

        {/* Cashier & QRIS + Google Drive Settings View */}
        {view === 'cashier' && (
          <main className="flex-1">
            <CashierView
              config={paymentConfig}
              transactions={transactions}
              vouchers={vouchers}
              customFrames={customFrames}
              onUpdateConfig={handleUpdatePaymentConfig}
              onAddVoucher={handleAddVoucher}
              onDeleteVoucher={handleDeleteVoucher}
              onAddCustomFrame={handleAddCustomFrame}
              onDeleteCustomFrame={handleDeleteCustomFrame}
              onClearTransactions={handleClearTransactions}
              onQuickStartFree={handleQuickStartFree}
              onNotify={showToast}
              googleUserEmail={googleUser?.email ?? null}
              isGoogleSigningIn={isGoogleSigningIn}
              driveFolders={driveFolders}
              driveRootUrl={driveRootUrl}
              driveError={driveError}
              isLoadingDriveFolders={isLoadingDriveFolders}
              onGoogleSignIn={() => void handleGoogleSignIn(false, true)}
              onGoogleLogout={() => void handleGoogleLogout()}
              onRefreshDriveFolders={() => void refreshDriveFolders()}
              onDeleteDriveFolder={handleDeleteDriveFolder}
            />
          </main>
        )}

        {/* Guide View */}
        {view === 'guide' && (
          <main className="flex-1">
            <GuideView onGoToStudio={() => setView('studio')} />
          </main>
        )}

        {/* Quiet Footer */}
        <footer className="border-t border-white/8 mt-auto">
          <div className="max-w-7xl mx-auto px-5 md:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
            <div className="flex items-center gap-3">
              <span>Zufa Studio · Self Photo Booth</span>
              <span className="sm:hidden">
                <PWAInstallButton />
              </span>
            </div>
            <span className="tabular-nums">{clockText}</span>
          </div>
        </footer>

        <Toast toast={toast} onDismiss={() => setToast(null)} />
        <OfflineBanner />
        <AddTimeModal
          open={addTimeOpen}
          config={paymentConfig}
          remainingSeconds={remainingSeconds}
          onConfirmAddTime={handleConfirmAddTime}
          onClose={() => setAddTimeOpen(false)}
        />
      </div>

      {/* Dedicated print-only target */}
      <div id="print-target" aria-hidden="true">
        {printImageSrc && <img src={printImageSrc} alt="Hasil cetak Zufa Studio" />}
      </div>
    </>
  );
}
