import {
  Bell,
  Compass,
  Moon,
  ShieldAlert,
  Smartphone,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MotionAlert } from '../utils/cctvLogic';

interface PhoneNotificationPanelProps {
  open: boolean;
  onClose: () => void;
  alerts: MotionAlert[];
  latestToast: MotionAlert | null;
  onDismissToast: () => void;
  onOpenFromToast: () => void;
  onClearAlerts: () => void;
  onFocusAlertAngle: (alert: MotionAlert) => void;
  onTriggerTestAlert: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  motionArmed: boolean;
  isNightMode: boolean;
}

export function PhoneNotificationPanel({
  open,
  onClose,
  alerts,
  latestToast,
  onDismissToast,
  onOpenFromToast,
  onClearAlerts,
  onFocusAlertAngle,
  onTriggerTestAlert,
  soundEnabled,
  onToggleSound,
  motionArmed,
  isNightMode,
}: PhoneNotificationPanelProps) {
  return (
    <>
      {/* Incoming Smartphone Push Banner Toast (only appears briefly when motion triggers while drawer is closed) */}
      {latestToast && !open && (
        <div
          role="status"
          aria-live="polite"
          data-testid="motion-push-toast"
          className="fixed top-18 right-4 z-30 w-[330px] max-w-[calc(100vw-2rem)] rounded-2xl border border-amber-300 bg-white p-3.5 text-slate-900 shadow-2xl dark:border-amber-700/80 dark:bg-slate-900 dark:text-slate-100"
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400">
              <Bell className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  Notifikasi Ponsel · V380 Pro
                </span>
                <span className="font-mono-num">{latestToast.timestamp}</span>
              </div>
              <p className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-white">
                {latestToast.title}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {latestToast.message}
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenFromToast}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                >
                  Buka Layar Ponsel
                </button>
                <button
                  type="button"
                  onClick={onDismissToast}
                  className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Smartphone Simulator Drawer (Opens cleanly on demand) */}
      {open && (
        <aside
          aria-label="Simulasi Notifikasi Ponsel"
          data-testid="phone-simulator-panel"
          className="fixed top-18 right-4 z-30 flex max-h-[calc(100vh-11rem)] w-[336px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[28px] border-[5px] border-slate-800 bg-slate-950 text-slate-100 shadow-2xl dark:border-slate-700"
        >
          {/* Smartphone Top Notch & Status Strip */}
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span className="text-xs font-semibold tracking-tight text-white">
                V380 Pro Mobile
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleSound}
                aria-label={soundEnabled ? 'Matikan suara notifikasi' : 'Nyalakan suara notifikasi'}
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup Panel Ponsel"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Connected Camera Summary */}
          <div className="border-b border-slate-800/80 bg-slate-900/60 px-4 py-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-100">Kamera Teras Depan (3-Lensa)</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-300">
                {isNightMode ? (
                  <>
                    <Moon className="h-3 w-3 text-rose-400" aria-hidden="true" />
                    <span>IR Malam</span>
                  </>
                ) : (
                  <>
                    <Sun className="h-3 w-3 text-amber-400" aria-hidden="true" />
                    <span>Siang</span>
                  </>
                )}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
              <span>Sensor Gerak: {motionArmed ? 'Siaga' : 'Nonaktif'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{alerts.length} notifikasi</span>
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={onTriggerTestAlert}
                disabled={!motionArmed}
                className="flex-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Simulasi Gerakan Baru
              </button>
              {alerts.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAlerts}
                  aria-label="Hapus semua notifikasi"
                  className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Push Alert History List */}
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
            {alerts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <ShieldAlert className="h-7 w-7 text-slate-600" aria-hidden="true" />
                <p className="mt-2 text-xs font-medium text-slate-300">
                  Belum ada deteksi gerakan
                </p>
                <p className="mt-1 max-w-[230px] text-[11px] leading-relaxed text-slate-500">
                  Tekan &ldquo;Simulasi Gerakan Baru&rdquo; untuk menguji deteksi dan pelacakan lensa otomatis.
                </p>
              </div>
            ) : (
              alerts.map((alert) => (
                <div
                  key={alert.id}
                  className="rounded-xl border border-slate-800 bg-slate-900 p-3"
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-semibold text-amber-400">{alert.zone}</span>
                    <span className="font-mono-num">{alert.timestamp}</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-white">{alert.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                    {alert.message}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between border-t border-slate-800 pt-2 text-[11px] text-slate-400">
                    <span className="font-mono-num">
                      Akurasi {alert.confidence}% · {alert.panAngle}°
                    </span>
                    <button
                      type="button"
                      onClick={() => onFocusAlertAngle(alert)}
                      className="inline-flex items-center gap-1 font-semibold text-sky-400 transition-colors hover:text-sky-300"
                    >
                      <Compass className="h-3 w-3" aria-hidden="true" />
                      <span>Arahkan Lensa</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      )}
    </>
  );
}
