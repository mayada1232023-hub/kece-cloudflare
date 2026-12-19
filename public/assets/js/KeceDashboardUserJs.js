/*
FILE        : KeceDashboardUserJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 19-12-2026
JAM REV     : 20:45 WIB
DESKRIPSI   : Konversi ke Cloudflare Workers: ganti fetch Netlify dengan kecePanggil (api.js); id_kel dari alamat, sessionStorage, atau hidden input; redirect ke login bila id_kel tidak ada; linkLogout menghapus sessionStorage; alur render Dashboard dipertahankan.
BACKEND     : getDashboardUserData melalui Worker (proxy /api/getDashboardUserData).
*/
const KeceDashboardUserJs = {
  state: { idKel: '', initialized: false, loading: false },
  el: {},
  init() {
    if (this.state.initialized) return;
    this.cacheDom();
    if (!this.loadStateFromGlobal()) return;
    this.bindNavigation();
    this.state.initialized = true;
    this.loadDashboardData();
  },
  cacheDom() {
    const ids = ['id_kel', 'labelUangMasuk', 'labelUangKeluar', 'labelSisaUang', 'labelTargetKeluarga', 'labelTabunganKeluarga', 'namaLembaga', 'totDonasiLembaga', 'namaKeluargaDonasi', 'totDonasiKeluarga'];
    this.el = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
  },
  loadStateFromGlobal() {
    const element = this.el.id_kel;
    const params = new URLSearchParams(window.location.search);
    const idKel = String(params.get('id') || sessionStorage.getItem('kece_id_kel') || (element && element.value) || '').trim();
    if (!element || !idKel) {
      this.handleError(new Error('[KeceDashboardUser] id_kel tidak tersedia.'));
      window.location.replace('/');
      return false;
    }
    this.state.idKel = idKel;
    element.value = idKel;
    return true;
  },
  // ============================================================
  // NAVIGASI MENU DASHBOARD
  // ============================================================
  bindNavigation() {
    document.addEventListener('click', event => {
      const anchor = event.target.closest('a[href]');
      if (!anchor) return;
      if (anchor.id === 'linkLogout') { sessionStorage.removeItem('kece_id_kel'); sessionStorage.removeItem('kece_nama_kel'); return; }
      const href = anchor.getAttribute('href') || '';
      if (!href || href === '#' || href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
      try {
        const url = new URL(href, window.location.href);
        if (url.origin !== window.location.origin) return;
        if (!this.state.idKel) { event.preventDefault(); alert('ID Keluarga tidak ditemukan.'); return; }
        url.searchParams.set('id', this.state.idKel);
        anchor.href = url.toString();
      } catch (error) {
        this.handleError(error);
      }
    }, true);
  },
  // ============================================================
  // LOAD DATA DASHBOARD
  // ============================================================
  async loadDashboardData() {
    if (this.state.loading) return;
    this.state.loading = true;
    this.renderLoading();
    try {
      const data = await kecePanggil('getDashboardUserData', { id_kel: this.state.idKel });
      this.renderDashboard(data);
    } catch (error) {
      this.renderError();
      this.handleError(error);
    } finally {
      this.state.loading = false;
    }
  },
  renderLoading() {
    this.setText('labelUangMasuk', '...Sedang memuat...');
    this.setText('labelUangKeluar', '...Sedang memuat...');
    this.setText('labelSisaUang', '...Sedang memuat...');
    this.setText('labelTargetKeluarga', '...Sedang memuat target...');
    this.setText('labelTabunganKeluarga', '...Memuat tabungan keluarga...');
    this.setText('namaLembaga', '...Memuat nama lembaga...');
    this.setText('totDonasiLembaga', '...Memuat total donasi...');
    this.setText('namaKeluargaDonasi', 'Total Infaq/Donasi dari ...');
    this.setText('totDonasiKeluarga', '...Memuat total donasi...');
  },
  renderDashboard(response) {
    if (!response || response.success !== true) {
      throw new Error(response && response.message ? response.message : '[KeceDashboardUser] Data dashboard gagal dimuat.');
    }
    if (String(response.id_kel || '').trim() !== this.state.idKel) {
      throw new Error('[KeceDashboardUser] Context id_kel tidak sesuai.');
    }
    const uangMasuk = this.validateNumber(response.realisasi_hasil, 'realisasi_hasil');
    const uangKeluar = this.validateNumber(response.tot_keluar, 'tot_keluar');
    const sisaUang = this.validateNumber(response.saldo_akhir, 'saldo_akhir');
    const tabunganKeluarga = this.validateNumber(response.sudah_terkumpul, 'sudah_terkumpul');
    this.setText('labelUangMasuk', this.formatRupiah(uangMasuk));
    this.setText('labelUangKeluar', this.formatRupiah(uangKeluar));
    this.setText('labelSisaUang', this.formatRupiah(sisaUang));
    this.setText('labelTabunganKeluarga', this.formatRupiah(tabunganKeluarga));
    this.renderTarget(response.nama_target);
    this.renderHeader(response);
  },
  renderHeader(response) {
    const namaLembaga = String(response.nama_lembaga || '').trim();
    const namaKeluarga = String(response.nama_keluarga || '').trim();
    this.setText('namaLembaga', namaLembaga || 'Nama Masjid/Lembaga belum tersedia.');
    this.setText('namaKeluargaDonasi', 'Total Infaq/Donasi dari ' + (namaKeluarga || 'Nama keluarga belum tersedia.'));
    this.setText('totDonasiLembaga', this.formatHeaderTotal(response.tot_donasi_lembaga));
    this.setText('totDonasiKeluarga', this.formatHeaderTotal(response.tot_donasi_keluarga));
  },
  formatHeaderTotal(value) {
    if (value === null || value === undefined || value === '') return 'Data donasi belum tersedia.';
    const number = Number(value);
    if (!Number.isFinite(number)) return 'Data donasi belum tersedia.';
    return this.formatRupiah(number);
  },
  renderTarget(value) {
    let target = '';
    if (Array.isArray(value)) {
      target = value.map(item => String(item || '').trim()).filter(Boolean).join(', ');
    } else {
      target = String(value || '').trim();
    }
    this.setText('labelTargetKeluarga', target || 'Belum ada target untuk ditampilkan.');
  },
  validateNumber(value, fieldName) {
    if (value === null || value === undefined || value === '') {
      throw new Error('[KeceDashboardUser] Data ' + fieldName + ' tidak tersedia.');
    }
    const number = Number(value);
    if (!Number.isFinite(number)) {
      throw new Error('[KeceDashboardUser] Data ' + fieldName + ' tidak valid.');
    }
    return number;
  },
  formatRupiah(value) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  },
  setText(id, value) {
    if (this.el[id]) this.el[id].textContent = value;
  },
  renderError() {
    this.setText('labelUangMasuk', 'Data belum ada, silakan input');
    this.setText('labelUangKeluar', 'Data belum ada, silakan input');
    this.setText('labelSisaUang', 'Data belum ada, silakan input');
    this.setText('labelTargetKeluarga', 'Impian Keluarga belum ada, silakan input .');
    this.setText('labelTabunganKeluarga', 'Data tabungan keluarga belum tersedia.');
    this.setText('namaLembaga', 'Data nama Masjid/Lembaga belum tersedia.');
    this.setText('totDonasiLembaga', 'Data donasi belum tersedia.');
    this.setText('namaKeluargaDonasi', 'Total Infaq/Donasi dari: Data keluarga belum tersedia.');
    this.setText('totDonasiKeluarga', 'Data donasi belum tersedia.');
  },
  handleError(error) {
    console.error('[KeceDashboardUser Error]:', error);
  }
};
(function initKeceDashboardUser() {
  const start = () => KeceDashboardUserJs.init();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
