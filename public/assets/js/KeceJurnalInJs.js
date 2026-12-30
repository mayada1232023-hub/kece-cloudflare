/*
FILE        : KeceJurnalInJs.js
REVISI      : REV Cloudflare 1.3
TANGGAL REV : 30-12-2026
JAM REV     : 17:26 WIB
DESKRIPSI   : Setelah Simpan sukses, tombol Simpan, btnEntryUtama, dan btnEntryTambahan dihapus (safety); teks status disesuaikan. Bagian lain tidak diubah.
KONTRAK     : cekAksesPemasukan(idKel, tglJurnalIn)
              simpanJurnalPemasukan(payload) - satu jenis per payload.
STATUS      : Menunggu deploy dan pengujian.
*/
async function requestKeceJurnalIn(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
const KeceJurnalInJs = {
  state: {
    idKel: '', entryOleh: '', anggota: [], periodeUtama: '', periodeTambahan: '',
    aksesUtama: false, aksesTambahan: false, duplicateUtama: false, duplicateTambahan: false,
    periodChecked: false, checking: false, saving: false
  },
  el: {},
  init() {
    this.cacheDom();
    this.loadStateFromGlobal();
    if (!this.state.idKel) return;
    this.renderInitialData();
    this.bindEvents();
    this.loadSaldoTersedia();
    this.loadMasterDropdowns();
    this.fetchAnggota();
    this.updatePreviewPemasukan();
    this.setStatusPemeriksaan('Pilih pencatat dan tanggal transaksi.');
    this.resetAccessState();
  },
  cacheDom() {
    const ids = [
      'id_kel', 'selectEntryOleh', 'saldoValue', 'inputTanggalPemasukan', 'statusPemeriksaanPeriode',
      'labelPemasukanUtama', 'labelPemasukanTambahan', 'formPemasukanUtama', 'formPemasukanTambahan',
      'selectSumberUtama', 'sumberCustomUtamaContainer', 'inputSumberCustomUtama', 'inputNominalUtama',
      'selectSumberLain', 'sumberCustomLainContainer', 'inputSumberCustomLain', 'inputNominalLain', 'inputKet',
      'prevTanggalPemasukan', 'prevSumberUtama', 'prevNominalUtama', 'prevSumberLain', 'prevNominalLain',
      'prevPencatatPemasukan', 'btnSimpanPemasukan','btnEntryUtama', 'btnEntryTambahan', 'areaEntryPemasukan'
    ];
    this.el = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
  },
  loadStateFromGlobal() {
    const element = this.el.id_kel;
    const dariInput = element ? String(element.value || '').trim() : '';
    const idKel = dariInput || String(new URLSearchParams(window.location.search).get('id') || '').trim();
    if (!idKel) { this.handleError(new Error('[KeceJurnalIn] id_kel tidak tersedia.')); return; }
    this.state.idKel = idKel;
  },
  renderInitialData() {
    const now = new Date();
    const tanggal = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
    if (this.el.inputTanggalPemasukan && !this.el.inputTanggalPemasukan.value) { this.el.inputTanggalPemasukan.value = tanggal; }
  },
  bindEvents() {
    if (this.el.selectEntryOleh) {
      this.el.selectEntryOleh.addEventListener('change', () => {
        this.state.entryOleh = this.el.selectEntryOleh.value.trim();
        this.updatePreviewPemasukan();
        this.checkAccessWhenReady();
      });
    }
    if (this.el.inputTanggalPemasukan) {
      this.el.inputTanggalPemasukan.addEventListener('change', () => {
        this.resetAccessState();
        this.updatePreviewPemasukan();
        this.checkAccessWhenReady();
      });
    }
    this.bindSumberEvents(this.el.selectSumberUtama, this.el.sumberCustomUtamaContainer, this.el.inputSumberCustomUtama);
    this.bindSumberEvents(this.el.selectSumberLain, this.el.sumberCustomLainContainer, this.el.inputSumberCustomLain);
    this.bindAmountMasking(this.el.inputNominalUtama);
    this.bindAmountMasking(this.el.inputNominalLain);
    [this.el.inputSumberCustomUtama, this.el.inputNominalUtama, this.el.inputSumberCustomLain, this.el.inputNominalLain, this.el.inputKet].forEach(element => {
      if (!element) return;
      element.addEventListener('input', () => { this.updatePreviewPemasukan(); });
      element.addEventListener('change', () => { this.updatePreviewPemasukan(); });
    });
    if (this.el.btnSimpanPemasukan) { this.el.btnSimpanPemasukan.addEventListener('click', () => { this.handleSubmitPemasukan(); }); }
    if (this.el.btnEntryUtama) { this.el.btnEntryUtama.addEventListener('click', () => { this.pilihEntry('UTAMA'); }); }
    if (this.el.btnEntryTambahan) { this.el.btnEntryTambahan.addEventListener('click', () => { this.pilihEntry('TAMBAHAN'); }); }
  },
  checkAccessWhenReady() {
    if (!this.state.entryOleh) { this.setStatusPemeriksaan('Pilih anggota keluarga yang melakukan pencatatan.'); return; }
    const tanggal = this.el.inputTanggalPemasukan?.value || '';
    if (!tanggal) { this.setStatusPemeriksaan('Tanggal transaksi wajib dipilih.'); return; }
    this.cekAksesPemasukan();
  },
  setStatusPemeriksaan(message) {
    if (this.el.statusPemeriksaanPeriode) { this.el.statusPemeriksaanPeriode.textContent = String(message || ''); }
  },
  resetAccessState() {
    this.state.periodeUtama = '';
    this.state.periodeTambahan = '';
    this.state.aksesUtama = false;
    this.state.aksesTambahan = false;
    this.state.duplicateUtama = false;
    this.state.duplicateTambahan = false;
    this.state.periodChecked = false;
    this.setTypeAccess('UTAMA', false);
    this.setTypeAccess('TAMBAHAN', false);
    this.updateSaveButton();
    this.tampilkanEntry('');
  },
  async cekAksesPemasukan() {
    if (this.state.checking || this.state.saving) return;
    const idKel = this.state.idKel;
    const tglJurnalIn = this.el.inputTanggalPemasukan?.value.trim() || '';
    if (!idKel) { alert('Context keluarga tidak tersedia.'); return; }
    if (!this.state.entryOleh) { alert('Pilih anggota keluarga pencatat terlebih dahulu.'); this.el.selectEntryOleh?.focus(); return; }
    if (!tglJurnalIn) { alert('Tanggal pemasukan wajib diisi.'); this.el.inputTanggalPemasukan?.focus(); return; }
    this.state.checking = true;
    this.resetAccessState();
    this.setStatusPemeriksaan('Memeriksa periode dan riwayat pemasukan...');
    this.updateSaveButton();
    try {
      const result = await requestKeceJurnalIn({action:'cekAksesPemasukan',idKel:idKel,tglJurnalIn:tglJurnalIn});
      this.state.checking = false;
      if (!result || result.success !== true) {
        const message = result?.message || 'Gagal memeriksa periode pemasukan.';
        this.setStatusPemeriksaan(message); alert(message); this.updateSaveButton(); return;
      }
      // Baca hasil pemeriksaan UTAMA dan TAMBAHAN sesuai kontrak Service REV-1.3.
      this.state.periodeUtama = result.periode_utama || '';
      this.state.periodeTambahan = result.periode_tambahan || '';
      this.state.duplicateUtama = result.duplicate_utama === true;
      this.state.duplicateTambahan = result.duplicate_tambahan === true;
      this.state.aksesUtama = result.akses_utama === true;
      this.state.aksesTambahan = result.akses_tambahan === true;
      this.state.periodChecked = true;
      this.updatePeriodeAccess();
      this.updateSaveButton();
      if (!this.state.aksesUtama && !this.state.aksesTambahan) { this.setStatusPemeriksaan('Pemasukan pada periode ini sudah diinput atau tidak dapat dicatat.'); return; }
      this.setStatusPemeriksaan('Pemeriksaan selesai. Pemasukan dapat dicatat.');
    } catch (error) {
      this.state.checking = false;
      const message = error?.message || 'Gagal menghubungi pemeriksaan pemasukan.';
      this.setStatusPemeriksaan(message); alert(message);
      this.updateSaveButton();
    }
  },
  updatePeriodeAccess() {
    this.setTypeAccess('UTAMA', this.state.aksesUtama);
    this.setTypeAccess('TAMBAHAN', this.state.aksesTambahan);
  },
  setTypeAccess(jenis, enabled) {
    const isUtama = jenis === 'UTAMA';
    const label = isUtama ? this.el.labelPemasukanUtama : this.el.labelPemasukanTambahan;
    const section = isUtama ? this.el.formPemasukanUtama : this.el.formPemasukanTambahan;
    const controls = isUtama
      ? [this.el.selectSumberUtama, this.el.inputSumberCustomUtama, this.el.inputNominalUtama]
      : [this.el.selectSumberLain, this.el.inputSumberCustomLain, this.el.inputNominalLain];
    if (label) {
      label.style.opacity = enabled ? '1' : '0.5';
      label.style.pointerEvents = enabled ? 'auto' : 'none';
      label.setAttribute('aria-disabled', enabled ? 'false' : 'true');
    }
    if (section) { section.style.opacity = enabled ? '1' : '0.5'; }
    controls.forEach(element => { if (element) element.disabled = !enabled; });
  },
  updateSaveButton() {
    const button = this.el.btnSimpanPemasukan;
    if (!button) return;
    const adaAkses = this.state.aksesUtama || this.state.aksesTambahan;
    button.disabled = this.state.checking || this.state.saving || !this.state.periodChecked || !adaAkses;
  },
    pilihEntry(jenis) {
    if (!this.state.entryOleh) { alert('Pilih anggota keluarga pencatat terlebih dahulu.'); this.el.selectEntryOleh?.focus(); return; }
    if (!this.state.periodChecked) { alert('Periksa periode pemasukan terlebih dahulu.'); return; }
    const akses = jenis === 'UTAMA' ? this.state.aksesUtama : this.state.aksesTambahan;
    if (!akses) { alert(jenis === 'UTAMA' ? 'Pemasukan Utama tidak dapat dicatat pada periode ini.' : 'Pemasukan Tambahan tidak dapat dicatat pada periode ini.'); return; }
    this.tampilkanEntry(jenis);
  },
  tampilkanEntry(jenis) {
    ['UTAMA', 'TAMBAHAN'].forEach(item => {
      const section = item === 'UTAMA' ? this.el.formPemasukanUtama : this.el.formPemasukanTambahan;
      const button = item === 'UTAMA' ? this.el.btnEntryUtama : this.el.btnEntryTambahan;
      if (item === jenis) { this.showSection(section); } else { this.hideSection(section); this.kosongkanEntry(item); }
      if (button) button.classList.toggle('active', item === jenis);
    });
    if (jenis) { this.showSection(this.el.areaEntryPemasukan); } else { this.hideSection(this.el.areaEntryPemasukan); }
    this.updatePreviewPemasukan();
  },
  kosongkanEntry(jenis) {
    const utama = jenis === 'UTAMA';
    const select = utama ? this.el.selectSumberUtama : this.el.selectSumberLain;
    const custom = utama ? this.el.inputSumberCustomUtama : this.el.inputSumberCustomLain;
    const nominal = utama ? this.el.inputNominalUtama : this.el.inputNominalLain;
    const container = utama ? this.el.sumberCustomUtamaContainer : this.el.sumberCustomLainContainer;
    if (select) select.value = '';
    [custom, nominal].forEach(element => { if (element) element.value = ''; });
    if (custom) custom.required = false;
    this.hideSection(container);
  },
  async loadSaldoTersedia() {
    const element = this.el.saldoValue;
    if (!element || !this.state.idKel) return;
    element.textContent = 'Memuat saldo...';
    try {
      const response = await requestKeceJurnalIn({action:'getSaldoJurnal',idKel:this.state.idKel});
      if (!response || response.success !== true) {
        element.textContent = 'Saldo tidak tersedia';
        this.handleError(new Error(response?.message || 'Gagal membaca saldo keluarga.'));
        return;
      }
      const saldo = Number(response.saldo_akhir);
      if (!Number.isFinite(saldo)) { element.textContent = 'Saldo tidak tersedia'; this.handleError(new Error('Nilai saldo_akhir tidak valid.')); return; }
      element.textContent = this.formatRupiah(saldo);
    } catch (error) {
      element.textContent = 'Saldo tidak tersedia';
      this.handleError(error);
    }
  },
  loadMasterDropdowns() {
    this.loadDropdown(this.el.selectSumberUtama, 'SUMBER_HASIL_01', '-- Pilih Sumber Pemasukan Utama --');
    this.loadDropdown(this.el.selectSumberLain, 'SUMBER_HASIL_02', '-- Pilih Sumber Pemasukan Tambahan --');
  },
  async loadDropdown(select, kategori, placeholder) {
    if (!select) return;
    select.innerHTML = '<option value="">Memuat data...</option>';
    select.disabled = true;
    try {
      const options = await requestKeceJurnalIn({action:'getMasterDropdown',kategori:kategori});
      this.populateDropdown(select, options, placeholder);
    } catch (error) {
      select.innerHTML = '<option value="">-- Gagal memuat data --</option>';
      select.disabled = false;
      this.handleError(error);
    }
  },
  extractDropdownOptions(data, kategori) {
    if (Array.isArray(data)) {
      return data.filter(item => {
        const itemKategori = String(item?.kategori || item?.kategori_dropdown || '').toUpperCase();
        return itemKategori === kategori;
      });
    }
    if (data && typeof data === 'object') {
      const options = data[kategori] || data[kategori.toLowerCase()] || [];
      return Array.isArray(options) ? options : [];
    }
    return [];
  },
  populateDropdown(select, options, placeholder) {
    if (!select) return;
    let html = `<option value="">${this.escapeHtml(placeholder)}</option>`;
    if (Array.isArray(options)) {
      options.slice().sort((a, b) => { 
        const getK = o => String(o && typeof o === 'object' ? o.kode || o.value || '' : o || '').trim(); 
        const getL = o => String(o && typeof o === 'object' ? o.label || o.nama || o.kode || '' : o || '').trim(); 
        return (this.isLainnyaValue(getK(a)) - this.isLainnyaValue(getK(b))) || getL(a).localeCompare(getL(b), 'id'); }).forEach(item => {
        const kode = String(item && typeof item === 'object' ? item.kode || item.value || '' : item || '').trim();
        const label = String(item && typeof item === 'object' ? item.label || item.nama || item.kode || '' : item || '').trim();
        if (!kode) return;
        html += `<option value="${this.escapeHtml(kode)}">${this.escapeHtml(label)}</option>`;
      });
    }
    select.innerHTML = html;
    const isUtama = select === this.el.selectSumberUtama;
    const isTambahan = select === this.el.selectSumberLain;
    if (isUtama) { select.disabled = this.state.periodChecked && !this.state.aksesUtama; }
    else if (isTambahan) { select.disabled = this.state.periodChecked && !this.state.aksesTambahan; }
    else { select.disabled = false; }
  },
  async fetchAnggota() {
    const select = this.el.selectEntryOleh;
    if (!select) return;
    select.innerHTML = '<option value="">Memuat anggota...</option>';
    select.disabled = true;
    try {
      const anggota = await requestKeceJurnalIn({action:'getAnggotaByIdKel',idKel:this.state.idKel});
      this.state.anggota = Array.isArray(anggota) ? anggota : [];
      this.populateAnggotaDropdown();
    } catch (error) {
      select.innerHTML = '<option value="">-- Gagal memuat anggota --</option>';
      select.disabled = false;
      this.handleError(error);
    }
  },
  populateAnggotaDropdown() {
    const select = this.el.selectEntryOleh;
    if (!select) return;
    let html = '<option value="">-- Pilih siapa yang entry --</option>';
    this.state.anggota.forEach(item => {
      const nama = String(item && typeof item === 'object' ? item.nama || '' : item || '').trim();
      if (!nama) return;
      html += `<option value="${this.escapeHtml(nama)}">${this.escapeHtml(nama)}</option>`;
    });
    select.innerHTML = html;
    select.disabled = false;
  },
  bindSumberEvents(select, container, customInput) {
    if (!select) return;
    select.addEventListener('change', () => {
      const isLainnya = this.isLainnyaValue(select.value);
      if (container) { if (isLainnya) { this.showSection(container); } else { this.hideSection(container); } }
      if (customInput) { customInput.required = isLainnya; if (!isLainnya) { customInput.value = ''; } }
      this.updatePreviewPemasukan();
    });
  },
  bindAmountMasking(element) {
    if (!element) return;
    element.addEventListener('input', event => {
      const raw = event.target.value.replace(/[^\d]/g, '');
      event.target.value = raw ? Number(raw).toLocaleString('id-ID') : '';
      this.updatePreviewPemasukan();
    });
  },
  isLainnyaValue(value) {
    const val = String(value || '').trim().toLowerCase();
    return val === 'lainnya' || val === 'lainnya_';
  },
  getCleanAmount(element) {
    if (!element) return 0;
    return Number(String(element.value || '').replace(/[^\d]/g, '')) || 0;
  },
  formatRupiah(value) {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value) || 0);
  },
  getSumberLabel(select, customInput) {
    if (!select || !select.value) return '-';
    const label = select.options[select.selectedIndex]?.textContent || select.value;
    if (this.isLainnyaValue(select.value) && customInput?.value.trim()) { return `Lainnya (${customInput.value.trim()})`; }
    return label;
  },
  updatePreviewPemasukan() {
    const preview = {
      prevTanggalPemasukan: this.el.inputTanggalPemasukan?.value || '-',
      prevSumberUtama: this.getSumberLabel(this.el.selectSumberUtama, this.el.inputSumberCustomUtama),
      prevNominalUtama: this.formatRupiah(this.getCleanAmount(this.el.inputNominalUtama)),
      prevSumberLain: this.getSumberLabel(this.el.selectSumberLain, this.el.inputSumberCustomLain),
      prevNominalLain: this.formatRupiah(this.getCleanAmount(this.el.inputNominalLain)),
      prevPencatatPemasukan: this.el.selectEntryOleh?.value || '-'
    };
    Object.entries(preview).forEach(([id, value]) => {
      const element = document.getElementById(id);
      if (element) { element.textContent = value; }
    });
  },
  handleSubmitPemasukan() {
    if (this.state.saving || this.state.checking) return;
    if (!this.state.periodChecked) { alert('Periksa periode pemasukan terlebih dahulu.'); return; }
    const idKel = this.state.idKel;
    const tglJurnalIn = this.el.inputTanggalPemasukan?.value.trim() || '';
    const entryOleh = this.el.selectEntryOleh?.value.trim() || '';
    if (!idKel) { alert('Context keluarga tidak tersedia.'); return; }
    if (!tglJurnalIn) { alert('Tanggal pemasukan wajib diisi.'); this.el.inputTanggalPemasukan?.focus(); return; }
    if (!entryOleh) { alert('Pilih anggota keluarga pencatat.'); this.el.selectEntryOleh?.focus(); return; }
    const nominalUtama = this.getCleanAmount(this.el.inputNominalUtama);
    const nominalLain = this.getCleanAmount(this.el.inputNominalLain);
    const sumberUtama = this.el.selectSumberUtama?.value.trim() || '';
    const sumberLain = this.el.selectSumberLain?.value.trim() || '';
    const customUtama = this.el.inputSumberCustomUtama?.value.trim() || '';
    const customLain = this.el.inputSumberCustomLain?.value.trim() || '';
    const isiUtama = Boolean(sumberUtama) || nominalUtama > 0;
    const isiTambahan = Boolean(sumberLain) || nominalLain > 0;
    if (!isiUtama && !isiTambahan) { alert('Isi minimal satu jenis pemasukan.'); return; }
    if (isiUtama) {
      if (!this.state.aksesUtama) { alert('Pemasukan Utama tidak dapat dicatat pada periode ini.'); return; }
      if (!sumberUtama) { alert('Pilih sumber pemasukan utama.'); this.el.selectSumberUtama?.focus(); return; }
      if (this.isLainnyaValue(sumberUtama) && !customUtama) { alert('Nama sumber pemasukan utama wajib diisi.'); this.el.inputSumberCustomUtama?.focus(); return; }
      if (nominalUtama <= 0) { alert('Nilai pemasukan utama harus lebih besar dari nol.'); this.el.inputNominalUtama?.focus(); return; }
    }
    if (isiTambahan) {
      if (!this.state.aksesTambahan) { alert('Pemasukan Tambahan tidak dapat dicatat pada periode ini.'); return; }
      if (!sumberLain) { alert('Pilih sumber pemasukan tambahan.'); this.el.selectSumberLain?.focus(); return; }
      if (this.isLainnyaValue(sumberLain) && !customLain) { alert('Nama sumber pemasukan tambahan wajib diisi.'); this.el.inputSumberCustomLain?.focus(); return; }
      if (nominalLain <= 0) { alert('Nilai pemasukan tambahan harus lebih besar dari nol.'); this.el.inputNominalLain?.focus(); return; }
    }
    const payload = {
      id_kel: idKel,
      tgl_jurnal_in: tglJurnalIn,
      entry_oleh: entryOleh,
      jenis_pemasukan: 'GABUNGAN',
      sumber_hasil_utama: isiUtama ? sumberUtama : '',
      sumber_hasil_utama_custom: isiUtama ? customUtama : '',
      nilai_income_utama: isiUtama ? nominalUtama : 0,
      sumber_hasil_lain: isiTambahan ? sumberLain : '',
      sumber_hasil_lain_custom: isiTambahan ? customLain : '',
      nilai_income_lain: isiTambahan ? nominalLain : 0,
      ket: this.el.inputKet?.value.trim() || ''
    };
    this.simpanDaftarPemasukan(payload);
  },
  async simpanDaftarPemasukan(payload) {
    if (!payload || this.state.saving) return;
    this.state.saving = true;
    const button = this.el.btnSimpanPemasukan;
    if (button) { button.disabled = true; button.textContent = '...Sedang Proses menyimpan...'; }
    const selesai = () => {
      this.state.saving = false;
      if (button) button.textContent = 'Simpan';
      this.updateSaveButton();
    };
    try {
      const response = await requestKeceJurnalIn({action:'simpanJurnalPemasukan',payload:payload});
      selesai();
      if (!response || response.success !== true) { this.handleSaveRejected(response, 'GABUNGAN'); return; }
      alert('Pemasukan berhasil disimpan.');
    /*if (this.el.btnSimpanPemasukan) this.el.btnSimpanPemasukan.remove();*/
      [this.el.btnSimpanPemasukan, this.el.btnEntryUtama, this.el.btnEntryTambahan].forEach(element => { if (element) element.remove(); });
      this.loadSaldoTersedia();
      this.resetFormInputs();
      this.resetAccessState();
      this.setStatusPemeriksaan('Pemasukan tersimpan. Muat ulang halaman untuk entry berikutnya.');
    } catch (error) {
      selesai();
      this.handleSaveRejected({ message: error?.message || String(error), duplicate: false }, 'GABUNGAN');
    }
  },
  handleSaveRejected(response, jenisPemasukan) {
    const message = response?.message || 'Data pemasukan gagal disimpan.';
    alert(message);
    if (response?.period_invalid === true) { this.setStatusPemeriksaan(message); return; }
    if (response?.duplicate === true) {
      if (jenisPemasukan === 'UTAMA') { this.state.duplicateUtama = true; this.state.aksesUtama = false; }
      else { this.state.duplicateTambahan = true; this.state.aksesTambahan = false; }
      this.updatePeriodeAccess();
      this.updateSaveButton();
    }
  },
  resetFormInputs() {
    if (this.el.selectSumberUtama) { this.el.selectSumberUtama.value = ''; }
    if (this.el.selectSumberLain) { this.el.selectSumberLain.value = ''; }
    [this.el.inputSumberCustomUtama, this.el.inputSumberCustomLain, this.el.inputNominalUtama, this.el.inputNominalLain, this.el.inputKet].forEach(element => { if (element) element.value = ''; });
    this.hideSection(this.el.sumberCustomUtamaContainer);
    this.hideSection(this.el.sumberCustomLainContainer);
    if (this.el.inputSumberCustomUtama) { this.el.inputSumberCustomUtama.required = false; }
    if (this.el.inputSumberCustomLain) { this.el.inputSumberCustomLain.required = false; }
    this.updatePreviewPemasukan();
  },
  showSection(element) {
    if (!element) return;
    element.hidden = false;
    element.style.display = '';
  },
  hideSection(element) {
    if (!element) return;
    element.hidden = true;
    element.style.display = 'none';
  },
  escapeHtml(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  },
  handleError(error) {
    console.error('[KeceJurnalIn Error]:', error);
    const message = error && error.message ? error.message : String(error);
    alert('Terjadi kesalahan: ' + message);
  }
};
(function initKeceJurnalIn() {
  const start = () => KeceJurnalInJs.init();
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', start, { once: true }); } else { start(); }
})();
function returnToDashboard() {
  const idKel = KeceJurnalInJs.state.idKel;
  if (!idKel) { alert('ID Keluarga tidak ditemukan.'); return; }
  window.location.href = '/pages/KeceDashboardUser.html?id=' + encodeURIComponent(idKel);
}
