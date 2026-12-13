import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Images,
  Loader2,
  Moon,
  Smartphone,
  Sun,
} from 'lucide-react';
import { CctvViewport, CctvViewportHandle } from './components/CctvViewport';
import { ControlDock, DockTab } from './components/ControlDock';
import { PhoneNotificationPanel } from './components/PhoneNotificationPanel';
import { ReferenceModal } from './components/ReferenceModal';
import { GlbExportResult } from './three/exportGlb';
import { playNotificationChime } from './utils/alertSound';
import {
  CameraViewPreset,
  createMotionAlert,
  DEFAULT_LENS_ANGLES,
  formatByteSize,
  LensAngles,
  LensZone,
  MotionAlert,
} from './utils/cctvLogic';

export default function App() {
  const viewportRef = useRef<CctvViewportHandle | null>(null);

  // 3D lens & mode state
  const [lensAngles, setLensAngles] = useState<LensAngles>(DEFAULT_LENS_ANGLES);
  const [autoPatrol, setAutoPatrol] = useState(false);
  const [isNightMode, setIsNightMode] = useState(false);
  const [irStrength, setIrStrength] = useState(0.85);
  const [showIrCones, setShowIrCones] = useState(true);
  const [wireframe, setWireframe] = useState(false);

  // Camera view presets
  const [cameraPreset, setCameraPreset] = useState<CameraViewPreset>('perspective');
  const [presetTriggerId, setPresetTriggerId] = useState(0);

  // Motion detection & phone notifications
  const [motionArmed, setMotionArmed] = useState(true);
  const [autoTrack, setAutoTrack] = useState(true);
  const [motionSimRunning, setMotionSimRunning] = useState(false);
  const [alerts, setAlerts] = useState<MotionAlert[]>([]);
  const [latestToast, setLatestToast] = useState<MotionAlert | null>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Dock & modal state
  const [activeTab, setActiveTab] = useState<DockTab>('lenses');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [referenceOpen, setReferenceOpen] = useState(false);

  // GLB export status
  const [exporting, setExporting] = useState(false);
  const [exportResult, setExportResult] = useState<GlbExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [modelStats, setModelStats] = useState<{
    meshCount: number;
    triangleCount: number;
  } | null>(null);

  // Sync Tailwind dark class with Night IR Mode
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isNightMode);
  }, [isNightMode]);

  // Keyboard shortcuts: H toggles HUD, N toggles Day/Night IR, M triggers motion simulation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'h') {
        setDockCollapsed((prev) => !prev);
      } else if (key === 'n') {
        setIsNightMode((prev) => !prev);
      } else if (key === 'm' && motionArmed && !motionSimRunning) {
        viewportRef.current?.triggerMotionSimulation();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [motionArmed, motionSimRunning]);

  // Auto-hide push toast after 7 seconds
  useEffect(() => {
    if (!latestToast) return;
    const timer = window.setTimeout(() => setLatestToast(null), 7000);
    return () => window.clearTimeout(timer);
  }, [latestToast]);

  // Auto-hide GLB export confirmation after 6 seconds
  useEffect(() => {
    if (!exportResult) return;
    const timer = window.setTimeout(() => setExportResult(null), 6000);
    return () => window.clearTimeout(timer);
  }, [exportResult]);

  const handleUpdateAngles = useCallback((patch: Partial<LensAngles>) => {
    setAutoPatrol(false);
    setLensAngles((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetAngles = useCallback(() => {
    setAutoPatrol(false);
    setLensAngles(DEFAULT_LENS_ANGLES);
  }, []);

  const handleSelectCameraPreset = useCallback((preset: CameraViewPreset) => {
    setCameraPreset(preset);
    setPresetTriggerId((id) => id + 1);
  }, []);

  const handleMotionDetected = useCallback(
    (payload: { zone: LensZone; panAngle: number; tiltAngle: number }) => {
      const alert = createMotionAlert({
        id: `alert-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        zone: payload.zone,
        panAngle: payload.panAngle,
        tiltAngle: payload.tiltAngle,
        isNightMode,
      });

      setAlerts((prev) => [alert, ...prev].slice(0, 20));
      setLatestToast(alert);
      if (soundEnabled) {
        playNotificationChime();
      }
    },
    [isNightMode, soundEnabled],
  );

  const handleOpenPhone = useCallback(() => {
    setPhoneOpen((prev) => {
      const next = !prev;
      if (next) {
        setLatestToast(null);
        setAlerts((items) => items.map((a) => ({ ...a, read: true })));
      }
      return next;
    });
  }, []);

  const handleOpenPhoneFromToast = useCallback(() => {
    setLatestToast(null);
    setPhoneOpen(true);
    setAlerts((items) => items.map((a) => ({ ...a, read: true })));
  }, []);

  const handleFocusAlertAngle = useCallback((alert: MotionAlert) => {
    setAutoPatrol(false);
    setLensAngles((prev) => {
      if (alert.zone === 'Lensa Kiri') {
        return { ...prev, leftPan: alert.panAngle, leftTilt: alert.tiltAngle };
      }
      if (alert.zone === 'Lensa Kanan') {
        return { ...prev, rightPan: alert.panAngle, rightTilt: alert.tiltAngle };
      }
      return { ...prev, centerPan: alert.panAngle, centerTilt: alert.tiltAngle };
    });
  }, []);

  const handleExportGlb = useCallback(async () => {
    if (!viewportRef.current || exporting) return;
    setExporting(true);
    setExportError(null);
    try {
      const result = await viewportRef.current.exportGlb();
      setExportResult(result);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Gagal mengekspor file GLB.',
      );
    } finally {
      setExporting(false);
    }
  }, [exporting]);

  const unreadAlerts = alerts.filter((a) => !a.read).length;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#eef1f5] text-slate-900 transition-colors duration-300 dark:bg-[#090d16] dark:text-slate-100">
      {/* Full-Viewport 3D Scene (100% unobstructed center) */}
      <main className="h-full w-full">
        <CctvViewport
          ref={viewportRef}
          lensAngles={lensAngles}
          autoPatrol={autoPatrol}
          isNightMode={isNightMode}
          irStrength={irStrength}
          showIrCones={showIrCones}
          motionArmed={motionArmed}
          autoTrack={autoTrack}
          wireframe={wireframe}
          cameraPreset={cameraPreset}
          presetTriggerId={presetTriggerId}
          onLiveAnglesChange={setLensAngles}
          onMotionDetected={handleMotionDetected}
          onMotionSimChange={setMotionSimRunning}
          onModelReady={setModelStats}
        />
      </main>

      {/* Clean Single-Row 3-Zone Top Bar */}
      <header className="fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200/80 bg-white/92 px-4 py-3 sm:px-6 dark:border-slate-800/80 dark:bg-slate-950/92">
        {/* Zone 1: Single-line Wordmark */}
        <div className="pointer-events-auto flex items-center gap-3">
          <h1 className="whitespace-nowrap text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-white">
            CCTV 3D Studio
          </h1>
          {modelStats && (
            <span className="font-mono-num hidden text-xs text-slate-500 lg:inline dark:text-slate-400">
              {modelStats.meshCount} bagian · {(modelStats.triangleCount / 1000).toFixed(1)}k poli
            </span>
          )}
        </div>

        {/* Zone 2: Concise Functional Controls */}
        <nav
          aria-label="Navigasi Utama"
          className="pointer-events-auto hidden items-center gap-6 text-xs font-medium text-slate-700 md:flex dark:text-slate-300"
        >
          <button
            type="button"
            onClick={() => setReferenceOpen(true)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap transition-colors hover:text-slate-950 hover:underline dark:hover:text-white"
          >
            <Images className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Referensi Mockup</span>
          </button>

          <button
            type="button"
            onClick={() => setIsNightMode((prev) => !prev)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap transition-colors hover:text-slate-950 hover:underline dark:hover:text-white"
          >
            {isNightMode ? (
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isNightMode ? 'Beralih ke Siang' : 'Mode Malam IR'}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenPhone}
            className="inline-flex items-center gap-1.5 whitespace-nowrap transition-colors hover:text-slate-950 hover:underline dark:hover:text-white"
          >
            <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Ponsel{unreadAlerts > 0 ? ` (${unreadAlerts})` : ''}
            </span>
          </button>
        </nav>

        {/* Zone 3: Single Primary Action (Download Real .GLB) */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOpenPhone}
            aria-label="Buka Notifikasi Ponsel"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-700 shadow-sm transition-colors hover:bg-slate-50 md:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Smartphone className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleExportGlb}
            disabled={exporting}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{exporting ? 'Mengekspor GLB...' : 'Unduh .GLB'}</span>
          </button>
        </div>
      </header>

      {/* GLB Export Confirmation / Error Feedback */}
      {(exportResult || exportError) && (
        <div
          role="status"
          data-testid="glb-export-status"
          className={`fixed top-16 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium shadow-lg ${
            exportError
              ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200'
              : 'border-emerald-300 bg-white text-slate-800 dark:border-emerald-800 dark:bg-slate-900 dark:text-slate-100'
          }`}
        >
          {!exportError && (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          )}
          <span className="font-mono-num">
            {exportError
              ? exportError
              : `${exportResult?.filename} (${formatByteSize(
                  exportResult?.byteLength ?? 0,
                )}) · ${exportResult?.meshCount} mesh berhasil diekspor`}
          </span>
        </div>
      )}

      {/* Interactive Smartphone Motion Notification Toast & Drawer */}
      <PhoneNotificationPanel
        open={phoneOpen}
        onClose={() => setPhoneOpen(false)}
        alerts={alerts}
        latestToast={latestToast}
        onDismissToast={() => setLatestToast(null)}
        onOpenFromToast={handleOpenPhoneFromToast}
        onClearAlerts={() => setAlerts([])}
        onFocusAlertAngle={handleFocusAlertAngle}
        onTriggerTestAlert={() => viewportRef.current?.triggerMotionSimulation()}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((prev) => !prev)}
        motionArmed={motionArmed}
        isNightMode={isNightMode}
      />

      {/* Unified Collapsible Bottom Control Dock */}
      <ControlDock
        activeTab={activeTab}
        onTabChange={setActiveTab}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
        lensAngles={lensAngles}
        onUpdateAngles={handleUpdateAngles}
        onResetAngles={handleResetAngles}
        autoPatrol={autoPatrol}
        onToggleAutoPatrol={() => setAutoPatrol((prev) => !prev)}
        isNightMode={isNightMode}
        onToggleNightMode={setIsNightMode}
        irStrength={irStrength}
        onIrStrengthChange={setIrStrength}
        showIrCones={showIrCones}
        onToggleIrCones={() => setShowIrCones((prev) => !prev)}
        motionArmed={motionArmed}
        onToggleMotionArmed={() => setMotionArmed((prev) => !prev)}
        autoTrack={autoTrack}
        onToggleAutoTrack={() => setAutoTrack((prev) => !prev)}
        motionSimRunning={motionSimRunning}
        onTriggerMotionSim={() => viewportRef.current?.triggerMotionSimulation()}
        onOpenPhone={handleOpenPhone}
        unreadAlerts={unreadAlerts}
        cameraPreset={cameraPreset}
        onSelectCameraPreset={handleSelectCameraPreset}
        wireframe={wireframe}
        onToggleWireframe={() => setWireframe((prev) => !prev)}
      />

      {/* Reference 6-View Mockup Modal */}
      <ReferenceModal
        open={referenceOpen}
        onClose={() => setReferenceOpen(false)}
        onJumpToView={handleSelectCameraPreset}
      />
    </div>
  );
}
