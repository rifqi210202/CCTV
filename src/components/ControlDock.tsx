import {
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  Moon,
  Play,
  Radar,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  Smartphone,
  Sun,
} from 'lucide-react';
import {
  CAMERA_PRESET_POSITIONS,
  CameraViewPreset,
  LensAngles,
} from '../utils/cctvLogic';

export type DockTab = 'lenses' | 'night' | 'motion' | 'camera';

interface ControlDockProps {
  activeTab: DockTab;
  onTabChange: (tab: DockTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  lensAngles: LensAngles;
  onUpdateAngles: (patch: Partial<LensAngles>) => void;
  onResetAngles: () => void;
  autoPatrol: boolean;
  onToggleAutoPatrol: () => void;
  isNightMode: boolean;
  onToggleNightMode: (night: boolean) => void;
  irStrength: number;
  onIrStrengthChange: (val: number) => void;
  showIrCones: boolean;
  onToggleIrCones: () => void;
  motionArmed: boolean;
  onToggleMotionArmed: () => void;
  autoTrack: boolean;
  onToggleAutoTrack: () => void;
  motionSimRunning: boolean;
  onTriggerMotionSim: () => void;
  onOpenPhone: () => void;
  unreadAlerts: number;
  cameraPreset: CameraViewPreset;
  onSelectCameraPreset: (preset: CameraViewPreset) => void;
  wireframe: boolean;
  onToggleWireframe: () => void;
}

const QUICK_ANGLES = [0, 90, 180, 270] as const;

const VIEW_ORDER: CameraViewPreset[] = [
  'perspective',
  'front',
  'back',
  'left',
  'right',
  'top',
  'bottom',
];

export function ControlDock({
  activeTab,
  onTabChange,
  collapsed,
  onToggleCollapse,
  lensAngles,
  onUpdateAngles,
  onResetAngles,
  autoPatrol,
  onToggleAutoPatrol,
  isNightMode,
  onToggleNightMode,
  irStrength,
  onIrStrengthChange,
  showIrCones,
  onToggleIrCones,
  motionArmed,
  onToggleMotionArmed,
  autoTrack,
  onToggleAutoTrack,
  motionSimRunning,
  onTriggerMotionSim,
  onOpenPhone,
  unreadAlerts,
  cameraPreset,
  onSelectCameraPreset,
  wireframe,
  onToggleWireframe,
}: ControlDockProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex flex-col items-center px-3 sm:bottom-5 sm:px-4">
      {/* Collapse / Expand Handle (Zen Mode Toggle) */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Tampilkan Panel Kontrol' : 'Sembunyikan Panel Kontrol'}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tampilkan Kontrol</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sembunyikan Kontrol</span>
          </>
        )}
      </button>

      {/* Unified Collapsible Bottom Dock — solid/high-opacity surface (no backdrop-blur over WebGL) */}
      <div
        className={`pointer-events-auto w-full max-w-[920px] overflow-hidden rounded-2xl border border-slate-200 bg-white/98 text-slate-900 shadow-xl transition-all duration-200 dark:border-slate-800 dark:bg-slate-900/98 dark:text-slate-100 ${
          collapsed
            ? 'pointer-events-none max-h-0 translate-y-6 border-transparent opacity-0'
            : 'max-h-[420px] translate-y-0 opacity-100'
        }`}
      >
        {/* Tab Row */}
        <div
          role="tablist"
          aria-label="Kontrol CCTV 3D"
          className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 px-3 py-2 dark:border-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'lenses'}
            onClick={() => onTabChange('lenses')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'lenses'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
            }`}
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lensa 360°</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'night'}
            onClick={() => onTabChange('night')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'night'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
            }`}
          >
            {isNightMode ? (
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Malam &amp; Infrared</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'motion'}
            onClick={() => onTabChange('motion')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'motion'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
            }`}
          >
            <Radar className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Deteksi Gerakan</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'camera'}
            onClick={() => onTabChange('camera')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'camera'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
            }`}
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sudut Tampilan</span>
          </button>

          <div className="ml-auto hidden items-center gap-3 pl-3 text-xs text-slate-500 sm:flex dark:text-slate-400">
            <span className="whitespace-nowrap">
              Mode: <strong className="font-semibold text-slate-700 dark:text-slate-200">{isNightMode ? 'Malam IR' : 'Siang'}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num whitespace-nowrap">
              Kiri {lensAngles.leftPan}° / Kanan {lensAngles.rightPan}°
            </span>
          </div>
        </div>

        {/* Tab Content Panels */}
        <div className="p-3.5 sm:px-5 sm:py-4">
          {activeTab === 'lenses' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
                {/* Small Black Left Lens (360°) */}
                <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="slider-left-pan"
                      className="text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      Lensa Kecil Kiri (360°)
                    </label>
                    <span className="font-mono-num text-xs font-semibold text-sky-600 dark:text-sky-400">
                      {lensAngles.leftPan}°
                    </span>
                  </div>
                  <input
                    id="slider-left-pan"
                    type="range"
                    min={0}
                    max={360}
                    step={1}
                    value={lensAngles.leftPan}
                    onChange={(e) => onUpdateAngles({ leftPan: Number(e.target.value) })}
                    className="cctv-slider w-full bg-slate-200 dark:bg-slate-800"
                  />
                  <div className="flex items-center justify-between gap-1">
                    {QUICK_ANGLES.map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        onClick={() => onUpdateAngles({ leftPan: deg })}
                        aria-label={`Putar Lensa Kiri ke ${deg} derajat`}
                        className={`font-mono-num flex-1 rounded-md py-1 text-[11px] font-medium transition-colors ${
                          lensAngles.leftPan === deg
                            ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                            : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>
                </div>

                {/* Small Black Right Lens (360°) */}
                <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="slider-right-pan"
                      className="text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      Lensa Kecil Kanan (360°)
                    </label>
                    <span className="font-mono-num text-xs font-semibold text-sky-600 dark:text-sky-400">
                      {lensAngles.rightPan}°
                    </span>
                  </div>
                  <input
                    id="slider-right-pan"
                    type="range"
                    min={0}
                    max={360}
                    step={1}
                    value={lensAngles.rightPan}
                    onChange={(e) => onUpdateAngles({ rightPan: Number(e.target.value) })}
                    className="cctv-slider w-full bg-slate-200 dark:bg-slate-800"
                  />
                  <div className="flex items-center justify-between gap-1">
                    {QUICK_ANGLES.map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        onClick={() => onUpdateAngles({ rightPan: deg })}
                        aria-label={`Putar Lensa Kanan ke ${deg} derajat`}
                        className={`font-mono-num flex-1 rounded-md py-1 text-[11px] font-medium transition-colors ${
                          lensAngles.rightPan === deg
                            ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                            : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>
                </div>

                {/* Main Center Black PTZ Dome (360°) */}
                <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="slider-center-pan"
                      className="text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      Kubah PTZ Utama (360°)
                    </label>
                    <span className="font-mono-num text-xs font-semibold text-sky-600 dark:text-sky-400">
                      {lensAngles.centerPan}°
                    </span>
                  </div>
                  <input
                    id="slider-center-pan"
                    type="range"
                    min={0}
                    max={360}
                    step={1}
                    value={lensAngles.centerPan}
                    onChange={(e) => onUpdateAngles({ centerPan: Number(e.target.value) })}
                    className="cctv-slider w-full bg-slate-200 dark:bg-slate-800"
                  />
                  <div className="flex items-center justify-between gap-1">
                    {QUICK_ANGLES.map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        onClick={() => onUpdateAngles({ centerPan: deg })}
                        aria-label={`Putar PTZ Utama ke ${deg} derajat`}
                        className={`font-mono-num flex-1 rounded-md py-1 text-[11px] font-medium transition-colors ${
                          lensAngles.centerPan === deg
                            ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                            : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onToggleAutoPatrol}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                      autoPatrol
                        ? 'bg-sky-600 text-white hover:bg-sky-700'
                        : 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{autoPatrol ? 'Hentikan Auto Putar 360°' : 'Auto Putar 360°'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onResetAngles}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset Sudut</span>
                  </button>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Seret layar untuk memutar kamera 3D · Gulir untuk zoom
                </p>
              </div>
            </div>
          )}

          {activeTab === 'night' && (
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-950">
                  <button
                    type="button"
                    onClick={() => onToggleNightMode(false)}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      !isNightMode
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Mode Siang</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleNightMode(true)}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      isNightMode
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Mode Malam (IR Aktif)</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-1 flex-wrap items-center gap-4 sm:justify-end">
                <div className="min-w-[180px] flex-1 sm:max-w-[220px]">
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label
                      htmlFor="slider-ir-strength"
                      className="font-medium text-slate-700 dark:text-slate-300"
                    >
                      Intensitas Infrared (850nm)
                    </label>
                    <span className="font-mono-num font-semibold text-rose-600 dark:text-rose-400">
                      {Math.round(irStrength * 100)}%
                    </span>
                  </div>
                  <input
                    id="slider-ir-strength"
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.05}
                    value={irStrength}
                    onChange={(e) => onIrStrengthChange(Number(e.target.value))}
                    className="cctv-slider w-full bg-slate-200 dark:bg-slate-800"
                  />
                </div>

                <button
                  type="button"
                  onClick={onToggleIrCones}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    showIrCones
                      ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{showIrCones ? 'Sorotan IR: Tampil' : 'Sorotan IR: Sembunyi'}</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'motion' && (
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onTriggerMotionSim}
                  disabled={!motionArmed || motionSimRunning}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {motionSimRunning ? 'Melacak Objek Bergerak...' : 'Simulasi Deteksi Gerakan'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleMotionArmed}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    motionArmed
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{motionArmed ? 'Sensor Gerak: Aktif' : 'Sensor Gerak: Nonaktif'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleAutoTrack}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    autoTrack
                      ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                      : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <span>{autoTrack ? 'Auto-Track Lensa: Aktif' : 'Auto-Track Lensa: Mati'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenPhone}
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Notifikasi Ponsel{unreadAlerts > 0 ? ` (${unreadAlerts})` : ''}
                </span>
              </button>
            </div>
          )}

          {activeTab === 'camera' && (
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {VIEW_ORDER.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onSelectCameraPreset(preset)}
                    className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      cameraPreset === preset
                        ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {CAMERA_PRESET_POSITIONS[preset].label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onToggleWireframe}
                className={`whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  wireframe
                    ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {wireframe ? 'Wireframe: Aktif' : 'Inspeksi Wireframe'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
