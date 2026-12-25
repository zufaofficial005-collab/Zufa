import { LAYOUT_OPTIONS } from '../types/booth';

interface GuideViewProps {
  onGoToStudio: () => void;
}

const SHORTCUTS = [
  { key: 'Space', desc: 'Mulai sesi foto otomatis' },
  { key: 'S', desc: 'Ambil 1 foto manual ke slot kosong berikutnya' },
  { key: 'M', desc: 'Aktifkan / matikan mode cermin kamera' },
  { key: 'G', desc: 'Tampilkan / sembunyikan grid bantu sepertiga' },
  { key: 'R', desc: 'Bersihkan foto sesi saat ini' },
];

const STEPS = [
  {
    num: '01',
    title: 'Atur posisi & pencahayaan',
    detail:
      'Gunakan grid bantu agar wajah berada di sepertiga atas frame. Cahaya menghadap ke wajah akan menghasilkan warna kulit yang jauh lebih merata.',
  },
  {
    num: '02',
    title: 'Pilih layout & durasi hitung mundur',
    detail:
      'Tersedia Strip 3, Grid 2×2, Strip 4, atau Portrait tunggal. Gunakan hitung mundur 5 atau 10 detik untuk sesi grup agar lebih santai.',
  },
  {
    num: '03',
    title: 'Ganti filter & tema setelah memotret',
    detail:
      'Semua jepretan disimpan sementara dalam kualitas mentah selama sesi aktif. Anda bebas mengganti filter, warna frame, tipografi, dan teks kustom tanpa mengulang foto.',
  },
  {
    num: '04',
    title: 'Unduh atau cetak langsung',
    detail:
      'Tombol Cetak Foto otomatis mengisolasi hasil kanvas agar pas di kertas foto 4R atau 2×6 inci tanpa ikut mencetak tombol antarmuka.',
  },
];

export function GuideView({ onGoToStudio }: GuideViewProps) {
  return (
    <section className="max-w-5xl mx-auto px-5 md:px-8 py-8 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/8">
        <div className="space-y-1.5">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-zinc-100 font-[var(--font-display)]">
            Panduan Self Photo Booth
          </h1>
          <p className="text-sm text-zinc-400 max-w-xl">
            Referensi cepat untuk hasil cetak yang tajam, pengaturan kertas printer, dan pintasan keyboard saat mode kiosk.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToStudio}
          className="px-5 py-2.5 rounded-xl bg-amber-500 text-zinc-950 text-sm font-semibold hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          Kembali ke Studio
        </button>
      </div>

      {/* Steps */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
        {STEPS.map((step) => (
          <div key={step.num} className="space-y-2 pb-6 border-b border-white/8">
            <span className="text-xs font-mono text-amber-400 tabular-nums">{step.num}.</span>
            <h2 className="text-lg font-semibold text-zinc-100 font-[var(--font-display)]">
              {step.title}
            </h2>
            <p className="text-sm text-zinc-400 leading-relaxed">{step.detail}</p>
          </div>
        ))}
      </div>

      {/* Print Specs & Keyboard Shortcuts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-zinc-100 font-[var(--font-display)]">
            Ukuran Layout & Cetak
          </h2>
          <div className="divide-y divide-white/8 border-t border-b border-white/8">
            {LAYOUT_OPTIONS.map((item) => (
              <div
                key={item.id}
                className="py-3.5 flex items-center justify-between gap-4 text-sm"
              >
                <div>
                  <p className="font-medium text-zinc-100">{item.label}</p>
                  <p className="text-xs text-zinc-400 tabular-nums">{item.shots} foto per frame</p>
                </div>
                <span className="text-xs text-zinc-300 whitespace-nowrap">{item.printHint}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-zinc-100 font-[var(--font-display)]">
            Pintasan Keyboard
          </h2>
          <div className="divide-y divide-white/8 border-t border-b border-white/8">
            {SHORTCUTS.map((item) => (
              <div
                key={item.key}
                className="py-3.5 flex items-center justify-between gap-4 text-sm"
              >
                <span className="text-zinc-300">{item.desc}</span>
                <kbd className="px-2.5 py-1 rounded-md bg-[#18181c] border border-white/12 text-xs font-mono text-zinc-100 whitespace-nowrap shrink-0">
                  {item.key}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
