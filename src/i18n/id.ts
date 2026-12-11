// All UI text (Bahasa Indonesia) lives here.
import type { Feasibility, Obstacle, PoiCategory, ReportStatus, Role, Surface, WheelchairProfile } from '../types';

const fmtDecimal = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 1 });

export const t = {
  appName: 'KursaMap',
  logoPlaceholder: '[LOGO]',
  simulatedData: 'Data simulasi',
  skipToContent: 'Lewati ke konten utama',
  disclaimer:
    'KursaMap adalah alat bantu perencanaan berbasis data kontribusi pengguna dan tidak menjamin kondisi jalur di lapangan. Tetap perhatikan kondisi sekitar saat bepergian.',

  nav: {
    label: 'Navigasi utama',
    map: 'Peta',
    report: 'Lapor',
    myReports: 'Laporan Saya',
    moderation: 'Moderasi',
    manager: 'Pengelola',
    about: 'Tentang',
    openMenu: 'Buka menu',
    closeMenu: 'Tutup menu',
    role: 'Peran',
    demoPanel: 'Panel Demo',
  },

  roles: { user: 'Pengguna', moderator: 'Moderator', manager: 'Pengelola' } satisfies Record<Role, string>,

  profiles: {
    manual: 'Kursi roda manual',
    electric: 'Kursi roda elektrik',
    assisted: 'Dengan pendamping',
  } satisfies Record<WheelchairProfile, string>,

  feasibility: {
    impassable: { icon: '✕', text: 'Tidak dapat dilalui' },
    difficult: { icon: '⚠', text: 'Sulit' },
    ok: { icon: '✓', text: 'Layak' },
    unknown: { icon: '?', text: 'Data belum lengkap' },
  } satisfies Record<Feasibility, { icon: string; text: string }>,

  surface: {
    smooth: 'Mulus',
    paved: 'Berlapis (paving)',
    cracked: 'Retak',
    uneven: 'Tidak rata',
    gravel: 'Kerikil',
    sand_mud: 'Pasir / lumpur',
    broken: 'Rusak',
    unknown: 'Belum diketahui',
  } satisfies Record<Surface, string>,

  obstacle: {
    none: 'Tidak ada',
    partial_temporary: 'Sebagian, sementara',
    partial_permanent: 'Sebagian, permanen',
    blocked: 'Tertutup total',
    stairs: 'Tangga',
  } satisfies Record<Obstacle, string>,

  poiCategory: {
    ramp: 'Ramp',
    elevator: 'Lift',
    accessible_toilet: 'Toilet disabilitas',
    accessible_parking: 'Parkir aksesibel',
    destination: 'Destinasi',
  } satisfies Record<PoiCategory, string>,

  reportStatus: {
    pending: 'Menunggu verifikasi',
    verified: 'Terverifikasi',
    rejected: 'Ditolak',
    expired: 'Kedaluwarsa',
  } satisfies Record<ReportStatus, string>,

  reasons: {
    uphill: (pct: number, m: number) => `Tanjakan ${fmtDecimal(pct)}% sepanjang ${m} m`,
    downhill: (pct: number, m: number) => `Turunan ${fmtDecimal(pct)}% sepanjang ${m} m`,
    slopeUnknown: (m: number) => `Kemiringan belum diketahui sepanjang ${m} m`,
    narrow: (cm: number | null, m: number) => `Lebar ${cm ?? '?'} cm sepanjang ${m} m`,
    surface: (label: string, m: number) => `Permukaan ${label.toLowerCase()} sepanjang ${m} m`,
    obstacle: (label: string) => `Hambatan: ${label.toLowerCase()}`,
  },

  units: {
    meters: (m: number) => `${Math.round(m).toLocaleString('id-ID')} m`,
    minutes: (n: number) => `${n} menit`,
    percent: (n: number) => `${fmtDecimal(n)}%`,
    cm: (n: number) => `${n} cm`,
  },

  loading: {
    seed: 'Memuat data area uji…',
    map: 'Memuat peta…',
  },
  errors: {
    seedTitle: 'Data area uji tidak dapat dimuat',
    seedBody: 'File data simulasi gagal dibaca atau tidak valid. Coba muat ulang halaman.',
    reload: 'Muat ulang',
    mapTitle: 'Peta tidak dapat ditampilkan',
    mapBody:
      'Browser ini tidak mendukung WebGL, jadi peta interaktif tidak tampil. Fitur lain tetap bisa dipakai lewat daftar.',
    tilesFailed: 'Tile peta dasar gagal dimuat. Jalur tetap ditampilkan di atas latar polos.',
    notFound: 'Halaman tidak ditemukan.',
    backToMap: 'Kembali ke peta',
  },

  home: {
    title: 'Cari rute yang bisa dilalui kursi roda',
    intro: 'Rute dipilih berdasarkan kemiringan, lebar, permukaan, dan hambatan jalur, bukan jarak terpendek.',
    origin: 'Asal',
    destination: 'Tujuan',
    choosePoi: 'Pilih titik',
    pickOnMap: 'Pilih di peta',
    pickingHint: (which: string) => `Klik peta untuk menetapkan ${which.toLowerCase()}. Tekan Esc untuk batal.`,
    cancelPick: 'Batal',
    pointOnMap: 'Titik di peta',
    profile: 'Profil kursi roda',
    findRoute: 'Cari rute',
    clearRoute: 'Hapus rute',
    needBoth: 'Pilih asal dan tujuan dulu.',
    resultsTitle: 'Pilihan rute',
    emptyResults: 'Belum ada rute. Pilih asal dan tujuan, lalu tekan "Cari rute".',
    selectRoute: (label: string) => `Pilih rute ${label}`,
    selected: 'Dipilih',
    distance: 'Jarak',
    duration: 'Perkiraan waktu',
    score: 'Skor aksesibilitas',
    scoreOf: (n: number) => `${n}/100`,
    difficultPoints: 'Titik sulit',
    noDifficult: 'Tidak ada titik sulit di rute ini.',
    unverified: (n: number) => `${n} segmen belum terverifikasi`,
    legend: 'Legenda kelayakan jalur',
    legendRoute: 'Rute terpilih',
    segmentLink: 'Lihat detail segmen',
    errorsByCode: {
      NO_ACCESSIBLE_ROUTE: 'Tidak ada rute yang layak untuk profil ini.',
      ORIGIN_OUT_OF_AREA: 'Titik asal berada di luar area uji.',
      DESTINATION_OUT_OF_AREA: 'Titik tujuan berada di luar area uji.',
      SAME_POINT: 'Asal dan tujuan berada di titik yang sama.',
    },
    blockingTitle: 'Segmen yang memutus jalur:',
    tryOtherProfile: 'Coba profil lain atau pilih titik berbeda.',
    mapLabel: 'Peta area uji dengan jalur berwarna sesuai kelayakan',
  },

  banner: {
    title: 'Kondisi jalur berubah. Rute diperbarui.',
    compare: (oldD: string, newD: string, oldS: number, newS: number) =>
      `Jarak ${oldD} menjadi ${newD}, skor ${oldS} menjadi ${newS}.`,
    noRoute: 'Rute sebelumnya tidak lagi layak dan tidak ada pengganti.',
    dismiss: 'Tutup pemberitahuan',
  },

  segment: {
    title: (id: string) => `Segmen ${id}`,
    attributes: 'Atribut efektif',
    length: 'Panjang',
    slope: 'Kemiringan',
    slopeHint: '(+ naik dari ujung awal ke ujung akhir)',
    width: 'Lebar',
    surface: 'Permukaan',
    obstacle: 'Hambatan',
    stairs: 'Ada tangga',
    yes: 'Ya',
    no: 'Tidak',
    unknownValue: 'Belum diketahui',
    obstacleUntil: (d: string) => `berlaku sampai ${d}`,
    statusFor: (profile: string) => `Status untuk ${profile.toLowerCase()}`,
    lastVerified: (d: string) => `Terakhir diverifikasi ${d}`,
    stale: 'Data sudah lebih dari 90 hari',
    notVerified: 'Belum terverifikasi',
    audit: 'Riwayat perubahan',
    auditEmpty: 'Belum ada perubahan dari laporan terverifikasi.',
    auditChange: (field: string, from: string, to: string) => `${field}: ${from} menjadi ${to}`,
    pending: 'Laporan menunggu konfirmasi',
    pendingEmpty: 'Tidak ada laporan yang menunggu konfirmasi di segmen ini.',
    agree: 'Sesuai kondisi',
    disagree: 'Tidak sesuai',
    votesSummary: (a: number, d: number) => `${a} setuju, ${d} membantah`,
    voteAs: (name: string) => `Anda memberi suara sebagai ${name}.`,
    report: 'Laporkan kondisi segmen ini',
    notFound: 'Segmen tidak ditemukan di data area uji.',
    source: 'Sumber: data simulasi',
  },

  voteErrors: {
    OWN_REPORT: 'Anda tidak bisa mengonfirmasi laporan sendiri.',
    ALREADY_VOTED: 'Pengguna ini sudah memberi suara pada laporan ini.',
    NOT_PENDING: 'Laporan ini sudah tidak menunggu verifikasi.',
  },
  voteDone: (status: string) => `Suara tercatat. Status laporan: ${status.toLowerCase()}.`,

  report: {
    title: 'Laporkan kondisi jalur',
    intro: 'Laporan diverifikasi dulu lewat konfirmasi pengguna lain atau moderator sebelum mengubah data rute.',
    asUser: (name: string) => `Melapor sebagai ${name}.`,
    segment: 'Segmen',
    segmentHint: 'Klik jalur di peta atau pilih dari daftar.',
    segmentPlaceholder: 'Pilih segmen',
    slope: 'Kemiringan (%)',
    slopeHint: 'Positif bila menanjak dari ujung awal ke ujung akhir segmen.',
    width: 'Lebar jalur (cm)',
    surface: 'Kondisi permukaan',
    obstacle: 'Hambatan',
    notFilled: 'Tidak diisi',
    temporary: 'Hambatan ini sementara',
    expiresAt: 'Berlaku sampai',
    expiresHint: (days: number) => `Kosongkan untuk memakai ${days} hari sejak diverifikasi.`,
    photos: 'Foto (maks. 3)',
    photosHint: 'Foto hanya dipratinjau di perangkat ini dan tidak disimpan.',
    privacy: 'Hindari memotret wajah orang atau pelat nomor kendaraan.',
    removePhoto: (name: string) => `Hapus foto ${name}`,
    note: 'Catatan',
    noteCount: (n: number, max: number) => `${n}/${max} karakter`,
    submit: 'Kirim laporan',
    success: 'Laporan terkirim dan menunggu verifikasi.',
    viewSegment: 'Lihat segmen',
    errors: {
      NO_SEGMENT: 'Pilih segmen yang dilaporkan.',
      NO_ATTRIBUTE: 'Isi minimal satu: kemiringan, lebar, permukaan, atau hambatan.',
      TOO_MANY_PHOTOS: 'Maksimal 3 foto.',
      NOTE_TOO_LONG: 'Catatan maksimal 500 karakter.',
      DUPLICATE_REPORT: 'Anda sudah melaporkan segmen ini dalam 48 jam terakhir.',
      INVALID_NUMBER: 'Masukkan angka yang valid.',
    },
    mapLabel: 'Peta untuk memilih segmen yang dilaporkan',
  },

  myReports: {
    title: 'Laporan saya',
    reputation: (n: number) => `Reputasi: ${n}`,
    reputationHint: 'Reputasi naik 2 saat laporan terverifikasi dan turun 3 saat ditolak.',
    empty: 'Belum ada laporan dari pengguna ini.',
    makeReport: 'Buat laporan pertama',
    created: 'Dibuat',
    changes: 'Isi laporan',
    review: 'Catatan moderator',
  },

  moderation: {
    title: 'Antrean moderasi',
    intro: 'Laporan yang menunggu verifikasi. Keputusan moderator mengesampingkan hasil konfirmasi.',
    empty: 'Antrean kosong. Semua laporan sudah diproses.',
    author: 'Pelapor',
    note: 'Catatan moderasi (opsional)',
    approve: 'Setujui',
    reject: 'Tolak',
    approved: 'Laporan disetujui dan data segmen diperbarui.',
    rejected: 'Laporan ditolak.',
    photos: (n: number) => `${n} foto (pratinjau tidak disimpan)`,
  },

  manager: {
    title: 'Dasbor pengelola',
    intro: 'Ringkasan kondisi area uji dari data simulasi. Hanya baca.',
    heatmap: 'Sebaran titik bermasalah',
    heatmapHint: 'Makin pekat, makin banyak segmen sulit, tidak dapat dilalui, atau laporan di sekitarnya.',
    stats: 'Statistik',
    totalSegments: 'Total segmen',
    pendingReports: 'Laporan menunggu',
    verifiedReports: 'Laporan terverifikasi',
    staleOrUnverified: 'Segmen basi atau belum terverifikasi',
    priority: 'Segmen prioritas perbaikan',
    priorityHint: 'Diurutkan dari status terburuk dan jumlah laporan terbanyak (profil kursi roda manual).',
    colId: 'ID',
    colStatus: 'Status',
    colReports: 'Laporan',
    colVerified: 'Terakhir diverifikasi',
    exportCsv: 'Unduh CSV',
    exportGeoJson: 'Unduh GeoJSON',
    mapLabel: 'Peta sebaran titik bermasalah',
  },

  about: {
    title: 'Tentang KursaMap',
  },

  demo: {
    title: 'Panel Demo',
    close: 'Tutup Panel Demo',
    intro: 'Alat untuk mensimulasikan banyak pengguna di satu perangkat.',
    activeUser: 'Pengguna aktif',
    userOption: (name: string, rep: number) => `${name} (reputasi ${rep})`,
    loadScenario: 'Muat skenario demo A→B',
    scenarioLoaded: 'Skenario A→B dimuat di peta.',
    simulateVote: 'Simulasikan konfirmasi',
    pendingReport: 'Laporan pending',
    noPending: 'Tidak ada laporan pending.',
    voter: 'Pengguna simulasi',
    voteType: 'Jenis suara',
    agree: 'Setuju',
    disagree: 'Membantah',
    sendVote: 'Kirim suara',
    time: 'Waktu simulasi',
    timeNow: (d: string) => `Sekarang: ${d}`,
    timeOffset: (days: number) => (days === 0 ? 'Belum dimajukan' : `Dimajukan ${days} hari`),
    advance: (d: number) => `+${d} hari`,
    advanceLabel: 'Majukan waktu:',
    reset: 'Reset data demo',
    resetConfirmTitle: 'Reset semua data demo?',
    resetConfirmBody: 'Laporan, suara, perubahan segmen, reputasi, dan waktu simulasi kembali ke kondisi awal.',
    resetConfirm: 'Ya, reset',
    cancel: 'Batal',
    resetDone: 'Data demo sudah dikembalikan ke kondisi awal.',
    reportOption: (id: string, seg: string, author: string) => `${id} · ${seg} · oleh ${author}`,
  },

  roleGate: {
    title: (role: string) => `Halaman ini untuk peran ${role}`,
    body: (role: string) => `Ganti peran ke ${role} untuk membuka halaman ini.`,
    switch: (role: string) => `Beralih ke ${role}`,
  },

  common: {
    close: 'Tutup',
  },

  auditFields: {
    slopePct: 'Kemiringan',
    widthCm: 'Lebar',
    surface: 'Permukaan',
    obstacle: 'Hambatan',
    lastVerifiedAt: 'Terakhir diverifikasi',
    obstacleExpiresAt: 'Hambatan berlaku sampai',
  } as Record<string, string>,

  csvHeaders: [
    'id',
    'kemiringan_pct',
    'lebar_cm',
    'permukaan',
    'hambatan',
    'status',
    'jumlah_laporan',
    'terakhir_diverifikasi',
  ],
};

export function formatDate(iso: string | number): string {
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string | number): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
