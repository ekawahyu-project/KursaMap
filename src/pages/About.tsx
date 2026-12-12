import { Link } from 'react-router-dom';
import { FeasibilityBadge } from '../components/FeasibilityBadge';
import { t } from '../i18n/id';

export function About() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 py-2">
      {/* Intro */}
      <header className="space-y-3 border-b border-[#D4D2CC] pb-6">
        <h1 className="text-3xl font-bold tracking-tight text-[#18181B]">{t.about.title}</h1>
        <p className="text-base leading-relaxed text-[#52525B]">
          KursaMap adalah layanan peta dan navigasi ramah kursi roda yang membantu Anda memilih
          jalur berdasarkan keamanan dan kenyamanan lintasan, bukan sekadar jarak terdekat.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-[#0F5C52] px-4 text-sm font-semibold text-white hover:bg-[#0B473F]"
          >
            Buka Peta Rute
          </Link>
          <Link
            to="/lapor"
            className="inline-flex min-h-[44px] items-center rounded-lg border border-[#71717A] bg-white px-4 text-sm font-semibold text-[#18181B] hover:bg-[#F2F0EB]"
          >
            Laporkan Kondisi Jalur
          </Link>
        </div>
      </header>

      {/* Why KursaMap */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#18181B]">Mengapa tidak cukup mengandalkan jarak terdekat?</h2>
        <p className="text-sm leading-relaxed text-[#52525B]">
          Aplikasi peta umum sering mengarahkan pejalan kaki melewati tangga, trotoar sempit, atau
          tanjakan curam. Di KursaMap, setiap ruas jalan dinilai berdasarkan empat kondisi utama:
          kemiringan, lebar efektif lintasan, jenis permukaan, serta keberadaan hambatan seperti
          lubang, pekerjaan jalan, atau anak tangga.
        </p>
        <p className="text-sm leading-relaxed text-[#52525B]">
          Standar kelayakan jalur kami mengacu pada ketentuan teknis aksesibilitas bangunan gedung
          dan lingkungan dalam <strong>Permen PUPR No. 14/PRT/M/2017</strong>, dengan penyesuaian
          untuk pengguna kursi roda manual, kursi roda elektrik, maupun pengguna dengan pendamping.
        </p>
      </section>

      {/* Status Legend Explanation */}
      <section className="space-y-3 rounded-xl border border-[#D4D2CC] bg-white p-5">
        <h2 className="text-lg font-bold text-[#18181B]">Arti warna dan status jalur di peta</h2>
        <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
          <div className="space-y-1.5 rounded-lg border border-[#E5E3DD] bg-[#FAF9F6] p-3">
            <FeasibilityBadge status="ok" compact />
            <p className="text-xs leading-relaxed text-[#52525B]">
              Permukaan rata, lebar memadai, dan kemiringan masih aman dilalui sesuai profil Anda.
            </p>
          </div>
          <div className="space-y-1.5 rounded-lg border border-[#E5E3DD] bg-[#FAF9F6] p-3">
            <FeasibilityBadge status="difficult" compact />
            <p className="text-xs leading-relaxed text-[#52525B]">
              Masih bisa dilewati dengan kehati-hatian, misalnya terdapat tanjakan sedang, paving
              tidak rata, atau hambatan sebagian.
            </p>
          </div>
          <div className="space-y-1.5 rounded-lg border border-[#E5E3DD] bg-[#FAF9F6] p-3">
            <FeasibilityBadge status="impassable" compact />
            <p className="text-xs leading-relaxed text-[#52525B]">
              Memiliki tangga, lebar di bawah batas aman, kemiringan berlebih, atau jalan sedang
              tertutup total. Rute tidak akan melewati jalur ini.
            </p>
          </div>
          <div className="space-y-1.5 rounded-lg border border-[#E5E3DD] bg-[#FAF9F6] p-3">
            <FeasibilityBadge status="unknown" compact />
            <p className="text-xs leading-relaxed text-[#52525B]">
              Kondisi fisik ruas ini belum tercatat lengkap. Anda dapat membantu melengkapi datanya
              lewat menu Lapor Kondisi.
            </p>
          </div>
        </div>
      </section>

      {/* Community & Collaboration */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#18181B]">Pemetaan bersama komunitas</h2>
        <p className="text-sm leading-relaxed text-[#52525B]">
          Kondisi jalur pejalan kaki dapat berubah sewaktu-waktu akibat perbaikan trotoar, proyek
          saluran air, atau parkir liar. Pengguna dapat melaporkan kondisi terbaru melalui halaman{' '}
          <Link to="/lapor" className="font-medium text-[#0F5C52] underline">
            Lapor Kondisi
          </Link>
          . Laporan yang masuk akan dikonfirmasi terlebih dahulu oleh pengguna lain atau moderator
          sebelum memperbarui peta rute.
        </p>
        <p className="text-sm leading-relaxed text-[#52525B]">
          Selain membantu mobilitas harian, kumpulan data titik bermasalah juga dirangkum untuk
          membantu pengelola kawasan menentukan prioritas perbaikan fasilitas publik agar lebih
          ramah bagi semua orang, sejalan dengan target ruang publik inklusif pada SDGs 11.7.
        </p>
      </section>

      {/* Disclaimer & Preview Note */}
      <footer className="space-y-2 rounded-xl border border-[#D4D2CC] bg-[#F2F0EB] p-5 text-xs leading-relaxed text-[#52525B]">
        <p className="font-semibold text-[#18181B]">Catatan penggunaan &amp; penafian</p>
        <p>{t.disclaimer}</p>
        <p>
          Versi pratinjau kawasan Universitas Brawijaya saat ini menggunakan data simulasi yang
          disimpan secara lokal di browser perangkat Anda untuk keperluan pengujian dan demonstrasi.
        </p>
      </footer>
    </article>
  );
}
