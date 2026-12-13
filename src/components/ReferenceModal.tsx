import { X } from 'lucide-react';
import { CameraViewPreset } from '../utils/cctvLogic';

interface ReferenceModalProps {
  open: boolean;
  onClose: () => void;
  onJumpToView: (preset: CameraViewPreset) => void;
}

const REFERENCE_VIEWS: {
  label: string;
  preset: CameraViewPreset;
  src: string;
}[] = [
  {
    label: 'Sisi Depan (Front)',
    preset: 'front',
    src: '/assets/aistudio/1797160781560_4a10ce90.jpg',
  },
  {
    label: 'Sisi Belakang (Back)',
    preset: 'back',
    src: '/assets/aistudio/1797160791812_7cd550b7.jpg',
  },
  {
    label: 'Sisi Samping Kiri (Left)',
    preset: 'left',
    src: '/assets/aistudio/1797160788390_87e55976.jpg',
  },
  {
    label: 'Sisi Samping Kanan (Right)',
    preset: 'right',
    src: '/assets/aistudio/1797160785173_ceb5591d.jpg',
  },
  {
    label: 'Sisi Atas (Top)',
    preset: 'top',
    src: '/assets/aistudio/1797160793940_d91d5fe8.jpg',
  },
  {
    label: 'Sisi Bawah (Bottom)',
    preset: 'bottom',
    src: '/assets/aistudio/1797160797477_6fca458c.jpg',
  },
];

export function ReferenceModal({
  open,
  onClose,
  onJumpToView,
}: ReferenceModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Referensi Mockup 6 Sisi CCTV"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold">Referensi Mockup 6 Sisi</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Klik salah satu sisi untuk memutar kamera 3D ke sudut pembanding yang sama.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Referensi Mockup"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 overflow-y-auto p-5 sm:grid-cols-3">
          {REFERENCE_VIEWS.map((item) => (
            <button
              key={item.preset}
              type="button"
              onClick={() => {
                onJumpToView(item.preset);
                onClose();
              }}
              className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left transition-colors hover:border-sky-500 dark:border-slate-800 dark:bg-slate-950"
            >
              <div className="aspect-square w-full overflow-hidden bg-white">
                <img
                  src={item.src}
                  alt={item.label}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain p-1 transition-transform duration-200 group-hover:scale-105"
                />
              </div>
              <div className="flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                <span>{item.label}</span>
                <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                  Lihat 3D
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
