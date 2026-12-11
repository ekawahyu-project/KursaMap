import { Link } from 'react-router-dom';
import { t } from '../i18n/id';

export function About() {
  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <header className="border-b border-[#D4D2CC] pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-[#18181B]">{t.about.title}</h1>
        <p className="mt-2 text-sm text-[#52525B]">
          Platform navigasi adaptif berbasis crowdsourced accessibility mapping untuk membantu pengguna
          kursi roda merencanakan perjalanan berdasarkan kelayakan jalur, bukan sekadar jarak terpendek.
        </p>
      </header>

      <section className="rounded-md border border-[#0F5C52] bg-[#E6F2F0] p-5 text-sm text-[#18181B]">
        <h2 className="text-base font-bold text-[#0F5C52]">Status prototipe: simulasi frontend-only</h2>
        <p className="mt-2 leading-relaxed">
          Aplikasi ini adalah <strong>simulasi prototipe frontend-only pada area uji terbatas</strong>{' '}
          berukuran sekitar 500 m × 500 m dengan data jalur sintetis. Tidak ada server atau database di
          balik layar. Seluruh data perubahan disimpan sementara di browser perangkat ini (localStorage).
          Aspek multi-pengguna (konfirmasi antar pengguna, moderasi, dan waktu simulasi) disimulasikan
          melalui Panel Demo untuk menunjukkan bahwa model data, verifikasi, dan perhitungan ulang rute
          adaptif dapat berjalan secara konseptual.
        </p>
      </section>

      <section className="space-y-2 rounded-md border border-[#D4D2CC] bg-white p-5 text-sm text-[#18181B]">
        <h2 className="text-base font-bold">Cara berkontribusi</h2>
        <ol className="list-decimal space-y-1.5 pl-5 text-[#52525B]">
          <li>
            Pilih segmen jalur pada halaman{' '}
            <Link to="/lapor" className="font-medium text-[#0F5C52] underline">
              Lapor
            </Link>{' '}
            lalu isi kondisi kemiringan, lebar, permukaan, atau hambatan.
          </li>
          <li>
            Pengguna lain mengonfirmasi laporan pada halaman detail segmen atau melalui Panel Demo.
          </li>
          <li>
            Setelah laporan terverifikasi (2 konfirmasi independen, pelapor bereputasi tinggi dengan
            foto, atau persetujuan moderator), atribut segmen diperbarui dan rute aktif dihitung ulang
            secara otomatis.
          </li>
        </ol>
      </section>

      <section className="space-y-2 rounded-md border border-[#D4D2CC] bg-white p-5 text-sm text-[#18181B]">
        <h2 className="text-base font-bold">Kaitan dengan SDGs 11.7</h2>
        <p className="leading-relaxed text-[#52525B]">
          Target 11.7 Tujuan Pembangunan Berkelanjutan (SDGs) mendorong penyediaan ruang publik yang
          aman, inklusif, dan mudah diakses bagi semua orang, khususnya penyandang disabilitas. Dengan
          memetakan kelayakan jalur secara partisipatif serta menyediakan ringkasan prioritas perbaikan
          bagi pengelola kawasan, KursaMap mendukung transparansi kondisi aksesibilitas ruang publik.
        </p>
      </section>

      <section className="rounded-md border border-[#D4D2CC] bg-[#F2F0EB] p-5 text-sm text-[#18181B]">
        <h2 className="text-base font-bold">Penafian</h2>
        <p className="mt-1.5 leading-relaxed text-[#52525B]">{t.disclaimer}</p>
        <p className="mt-2 text-xs text-[#52525B]">
          Catatan konfigurasi: seluruh ambang kemiringan, lebar, dan bobot penalti pada simulasi ini
          merupakan asumsi awal yang perlu divalidasi terhadap standar resmi sebelum digunakan di luar
          simulasi.
        </p>
      </section>
    </article>
  );
}
