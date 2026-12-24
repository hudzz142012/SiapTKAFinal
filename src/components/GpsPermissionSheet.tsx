import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Lock,
  MapPin,
  Navigation,
  ShieldCheck,
} from 'lucide-react';

interface GpsPermissionSheetProps {
  open: boolean;
  onClose: () => void;
  onConfirmLockCity: (city: string) => Promise<void> | void;
}

type SheetStep = 'prompt' | 'locating' | 'confirm' | 'error';

interface DetectedLocation {
  city: string;
  province: string;
}

export const GpsPermissionSheet: React.FC<GpsPermissionSheetProps> = ({
  open,
  onClose,
  onConfirmLockCity,
}) => {
  const [step, setStep] = useState<SheetStep>('prompt');
  const [detected, setDetected] = useState<DetectedLocation | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [locking, setLocking] = useState(false);

  useEffect(() => {
    if (open) {
      setStep('prompt');
      setDetected(null);
      setErrorMsg('');
      setLocking(false);
    }
  }, [open]);

  if (!open) return null;

  const requestGpsLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorMsg(
        'Browser atau perangkat ini tidak mendukung GPS. Coba buka aplikasi lewat Chrome/Safari terbaru.'
      );
      setStep('error');
      return;
    }

    setStep('locating');
    setErrorMsg('');

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const res = await fetch('/api/location/reverse-geocode', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lat: latitude, lng: longitude }),
          });
          const data = (await res.json()) as {
            city?: string;
            province?: string;
            error?: string;
          };

          if (!res.ok || !data.city) {
            setErrorMsg(
              data.error ||
                'Nama kota belum berhasil terbaca dari sinyal GPS. Coba lagi sebentar.'
            );
            setStep('error');
            return;
          }

          setDetected({
            city: data.city.trim().slice(0, 60),
            province: (data.province || '').trim().slice(0, 60),
          });
          setStep('confirm');
        } catch {
          setErrorMsg(
            'Koneksi terputus saat membaca nama kota dari GPS. Periksa internetmu lalu coba lagi.'
          );
          setStep('error');
        }
      },
      (geoErr) => {
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setErrorMsg(
            'Izin lokasi ditolak. Aktifkan izin Lokasi untuk situs ini di pengaturan browser (ikon gembok di kolom alamat), lalu tekan Coba Lagi.'
          );
        } else if (geoErr.code === geoErr.POSITION_UNAVAILABLE) {
          setErrorMsg(
            'Sinyal GPS perangkat tidak tersedia. Pastikan GPS/Lokasi di HP atau laptop sudah aktif.'
          );
        } else {
          setErrorMsg(
            'Waktu pencarian GPS habis. Coba pindah ke area dengan sinyal lebih baik lalu ulangi.'
          );
        }
        setStep('error');
      },
      {
        enableHighAccuracy: false,
        timeout: 15000,
        maximumAge: 60000,
      }
    );
  };

  const handleLockForever = async () => {
    if (!detected?.city || locking) return;
    setLocking(true);
    try {
      await onConfirmLockCity(detected.city);
      onClose();
    } catch {
      setErrorMsg('Gagal mengunci kota ke server. Coba lagi sebentar.');
      setStep('error');
    } finally {
      setLocking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gps-permission-title"
    >
      <div className="w-full max-w-[340px] rounded-[28px] bg-white shadow-2xl border border-slate-200/80 overflow-hidden animate-soft-enter">
        {step === 'prompt' && (
          <div className="p-6 space-y-5">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-sky-100 text-[#0284C7] flex items-center justify-center">
                <MapPin className="w-6 h-6" />
              </div>
              <h2
                id="gps-permission-title"
                className="text-[17px] font-semibold text-[#0F172A] leading-snug"
              >
                Izinkan <span className="font-bold">SiapTKA</span> mengakses lokasi perangkat ini?
              </h2>
              <p className="text-xs text-[#475569] leading-relaxed">
                Hanya nama <strong className="text-[#0F172A]">kota/kabupaten</strong> yang diambil langsung dari GPS untuk peringkat lokal. Titik koordinat tidak disimpan.
              </p>
            </div>

            {/* Android-style Approximate Location Visual */}
            <div className="flex items-center justify-center gap-6 py-1">
              <div className="flex flex-col items-center gap-1.5 opacity-45">
                <div className="w-14 h-14 rounded-full border-2 border-slate-300 bg-slate-50 flex items-center justify-center">
                  <Navigation className="w-5 h-5 text-slate-500" />
                </div>
                <span className="text-[11px] text-[#64748B]">Akurat</span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-14 h-14 rounded-full border-2 border-[#0284C7] bg-sky-50 flex items-center justify-center ring-4 ring-sky-100">
                  <div className="w-7 h-7 rounded-full border-2 border-dashed border-[#0284C7] bg-sky-200/60" />
                </div>
                <span className="text-[11px] font-semibold text-[#0284C7]">Perkiraan (Kota)</span>
              </div>
            </div>

            <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2.5 flex items-start gap-2 text-[11px] text-amber-900 leading-relaxed">
              <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
              <span>
                Input lokasi hanya boleh <strong>1 kali</strong> dan <strong>tidak bisa diubah lagi</strong> setelah dikunci.
              </span>
            </div>

            {/* Android Stacked Action Buttons */}
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={requestGpsLocation}
                className="w-full h-11 rounded-full bg-[#0284C7] hover:bg-[#0369A1] active:scale-[0.99] text-white text-sm font-semibold transition-all cursor-pointer"
              >
                Saat aplikasi digunakan
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full h-11 rounded-full bg-slate-100 hover:bg-slate-200/80 text-[#0F172A] text-sm font-medium transition-colors cursor-pointer"
              >
                Jangan izinkan
              </button>
            </div>
          </div>
        )}

        {step === 'locating' && (
          <div className="p-7 flex flex-col items-center text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-sky-50 border border-sky-200 flex items-center justify-center text-[#0284C7]">
              <Loader2 className="w-7 h-7 animate-spin" />
            </div>
            <div className="space-y-1">
              <h2
                id="gps-permission-title"
                className="text-base font-semibold text-[#0F172A]"
              >
                Membaca sinyal GPS…
              </h2>
              <p className="text-xs text-[#475569] leading-relaxed">
                Izinkan pop-up lokasi dari browser jika muncul. Kami sedang mendeteksi nama kotamu.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer pt-1"
            >
              Batalkan
            </button>
          </div>
        )}

        {step === 'confirm' && detected && (
          <div className="p-6 space-y-5">
            <div className="flex flex-col items-center text-center space-y-2.5">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-[#059669] flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h2
                id="gps-permission-title"
                className="text-base font-semibold text-[#0F172A]"
              >
                Kota Terdeteksi dari GPS
              </h2>
              <div className="w-full rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3.5 mt-1">
                <p className="text-lg font-bold text-[#0F172A]">{detected.city}</p>
                {detected.province && (
                  <p className="text-xs text-[#64748B] mt-0.5">{detected.province}</p>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2.5 flex items-start gap-2 text-[11px] text-amber-900 leading-relaxed">
              <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
              <span>
                Pastikan kota ini benar. Setelah menekan tombol di bawah, <strong>kota akan terkunci permanen</strong> dan tidak bisa diganti lagi.
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={locking}
                onClick={() => void handleLockForever()}
                className="w-full h-11 rounded-full bg-[#059669] hover:bg-emerald-700 disabled:opacity-55 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {locking ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Mengunci Permanen…
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    Kunci Kota Permanen
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={locking}
                onClick={onClose}
                className="w-full h-11 rounded-full bg-slate-100 hover:bg-slate-200/80 text-[#0F172A] text-sm font-medium transition-colors cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        )}

        {step === 'error' && (
          <div className="p-6 space-y-5">
            <div className="flex flex-col items-center text-center space-y-2.5">
              <div className="w-12 h-12 rounded-full bg-red-100 text-[#DC2626] flex items-center justify-center">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h2
                id="gps-permission-title"
                className="text-base font-semibold text-[#0F172A]"
              >
                Gagal Mendapatkan Lokasi
              </h2>
              <p className="text-xs text-[#475569] leading-relaxed">{errorMsg}</p>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={requestGpsLocation}
                className="w-full h-11 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Coba Lagi
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full h-11 rounded-full bg-slate-100 hover:bg-slate-200/80 text-[#0F172A] text-sm font-medium transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
