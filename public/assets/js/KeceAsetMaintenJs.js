/*
FILE        : KeceAsetMaintenJs.js
REVISI      : REV Cloudflare 1.2
TANGGAL REV : 01-01-2027
JAM REV     : 09:50 WIB
DESKRIPSI   : Samakan dengan KeceAsetMaintenJs.html GAS REV-2.1 (PASS): label entry custom (isLainnyaValue, pola KeceJurnalOut), cek anti duplikat saat Tambah via cekDuplikatParts (Tambah dan Cukup hilang setelah alert duplikat), km_per_hari readonly dari histori, getDetailMasterPartsKend + jenisKend, returnToDashboard ke /pages/KeceDashboardUser.html?id=. Sisa flow dan konversi kecePanggil (REV Cloudflare 1.1) dipertahankan.
BACKEND     : getJenisKendOptions, getMasterPartsKendOptions, getNamaAskendOptions, getHistoriMaintenanceTerakhir, getDetailMasterPartsKend, cekDuplikatParts, hitungPrediksiMaintenance, simpanMaintenanceKendaraan melalui Worker (proxy).
*/
const KeceAsetMaintenJs = {
  state: { idKel: '', idAskend: '', jenisKend: '', namaAskend: '', tglAkhirService: '', kmAkhir: 0, kmPerHari: 0, parts: [], initialized: false, saving: false, prediksiRequest: 0, prediksiTimer: null },
  el: {},
  MSG_DUPLIKAT: 'Spare parts ini sudah diganti dan masih dalam masa Interval Kilometer dan Interval Waktu, klik Hapus.',
  // ============================================================
  // 1. INISIALISASI
  // ============================================================
  init() {
    if (this.state.initialized) return;
    this.cacheDom();
    this.loadStateFromGlobal();
    this.bindEvents();
    this.loadMasterDropdowns();
    this.renderInitialData();
    this.setInitialFormState();
    this.state.initialized = true;
    if (this.state.idAskend) this.loadHistoriMaintenanceTerakhir();
  },
  cacheDom() {
    const ids = [
      'id_kel', 'idMainten', 'idAskend', 'estTotBiaya', 'formMainten', 'selectJenisKend', 'selectNamaAskend',
      'inputTglAkhirService', 'inputKmAkhir', 'inputTglNowService', 'inputKmNow', 'inputKmPerHari',
      'selectNamaParts', 'containerNamaPartsLainnya', 'inputNamaPartsLainnya', 'inputEstHargaParts', 'inputQtyParts',
      'inputEstTotBiayaPreview', 'containerTabelParts', 'tblRincianParts', 'tbodyRincianParts', 'totalBiaya',
      'sectionMultiPartOps', 'btnTambahLagi', 'btnCukup', 'sectionIntervalPrediksi', 'outputIntervalKm',
      'outputIntervalBln', 'outputKmNext', 'outputTglNextService', 'outputStatusMainten', 'inputCatatan',
      'sectionPreviewMaintenance', 'btnDashboard', 'btnSimpanMaintenance', 'safetyNetModal', 'expiredPartsList',
      'btnTambahPart', 'btnCukupPart', 'outcomeMessage'
    ];
    this.el = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
  },
  loadStateFromGlobal() {
    const params = new URLSearchParams(window.location.search);
    const idKel = String(params.get('id') || sessionStorage.getItem('kece_id_kel') || this.el.id_kel?.value || '').trim();
    const idAskend = this.el.idAskend?.value.trim() || '';
    if (!idKel) { this.handleError(new Error('[KeceAsetMainten] Context id_kel tidak tersedia.')); return; }
    if (this.el.id_kel) this.el.id_kel.value = idKel;
    this.state.idKel = idKel;
    this.state.idAskend = idAskend;
    console.log('[KeceAsetMainten] id_kel:', this.state.idKel);
  },
  renderInitialData() {
    const input = this.el.inputTglNowService;
    if (!input || input.value) return;
    const now = new Date();
    input.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  },
  setInitialFormState() {
    this.hideSection(this.el.sectionPreviewMaintenance);
    this.hideSection(this.el.sectionIntervalPrediksi);
    this.showSection(this.el.sectionMultiPartOps);
    if (this.el.btnSimpanMaintenance) this.el.btnSimpanMaintenance.hidden = true;
    if (this.el.inputTglAkhirService) this.el.inputTglAkhirService.readOnly = true;
    if (this.el.inputKmAkhir) this.el.inputKmAkhir.readOnly = true;
    if (this.el.inputKmPerHari) { this.el.inputKmPerHari.readOnly = true; this.el.inputKmPerHari.placeholder = 'Diisi otomatis dari data kendaraan'; }
    if (this.el.idAskend) this.el.idAskend.value = this.state.idAskend;
  },
  // ============================================================
  // 2. LOAD MASTER DROPDOWN
  // ============================================================
  loadMasterDropdowns() {
    this.loadDropdown(this.el.selectJenisKend, 'getJenisKendOptions', { idKel: this.state.idKel }, '-- Pilih Jenis Kendaraan --', 'jenis');
  },
  loadMasterPartsKend() {
    const select = this.el.selectNamaParts;
    const jenisKend = this.el.selectJenisKend?.value.trim() || '';
    if (!select) return;
    if (!jenisKend) {
      select.innerHTML = '<option value="">-- Pilih Jenis Kendaraan Dahulu --</option>';
      select.disabled = true; return;
    }
    this.loadDropdown(select, 'getMasterPartsKendOptions', { idKel: this.state.idKel, jenisKend: jenisKend }, '-- Pilih Spare Part / Layanan --', 'parts');
  },
  async loadDropdown(select, action, params, placeholder, type) {
    if (!select) { this.handleError(new Error(`[KeceAsetMainten] Elemen dropdown ${type} tidak ditemukan.`)); return; }
    select.innerHTML = `<option value="">Memuat data...</option>`;
    select.disabled = true;
    try {
      const response = await kecePanggil(action, params);
      if (!response || response.success !== true) {
        select.innerHTML = `<option value="">-- Gagal memuat data --</option>`;
        select.disabled = false;
        this.handleError(new Error(response?.message || `Gagal memuat dropdown ${type}.`)); return;
      }
      this.populateDropdown(select, response.options, placeholder, type);
    } catch (err) {
      select.innerHTML = `<option value="">-- Gagal memuat data --</option>`;
      select.disabled = false;
      this.handleError(err);
    }
  },
  populateDropdown(select, options, placeholder, type) {
    if (!select) return;
    let html = `<option value="">${this.escapeHtml(placeholder)}</option>`;
    (Array.isArray(options) ? options : []).forEach(opt => {
      if (!opt || typeof opt !== 'object') return;
      let value = '';
      let label = '';
      if (type === 'jenis') {
        value = String(opt.kode || opt.jenis_kend || '').trim();
        label = String(opt.label || opt.jenis_kend || opt.kode || '').trim();
      } else if (type === 'parts') {
        value = String(opt.id_parts_kend || opt.kode || '').trim();
        label = String(opt.label || opt.nama_parts || '').trim();
      }
      if (!value || !label) return;
      html += `<option value="${this.escapeHtml(value)}">${this.escapeHtml(label)}</option>`;
    });
    select.innerHTML = html; select.disabled = false;
  },
  async loadNamaAskend() {
    const select = this.el.selectNamaAskend;
    const jenisKend = this.el.selectJenisKend?.value.trim() || '';
    this.state.jenisKend = jenisKend;
    this.state.namaAskend = '';
    this.state.idAskend = '';
    if (this.el.idAskend) this.el.idAskend.value = '';
    if (!select) return;
    select.innerHTML = `<option value="">${jenisKend ? 'Memuat kendaraan...' : '-- Pilih Jenis Kendaraan Dahulu --'}</option>`;
    select.disabled = true;
    this.clearHistoriMaintenance();
    if (!jenisKend) return;
    try {
      const response = await kecePanggil('getNamaAskendOptions', { idKel: this.state.idKel, jenisKend: jenisKend });
      if (!response || response.success !== true) {
        select.innerHTML = `<option value="">-- Gagal memuat kendaraan --</option>`;
        select.disabled = false;
        this.handleError(new Error(response?.message || 'Gagal memuat nama kendaraan.')); return;
      }
      this.populateNamaAskend(response.options);
    } catch (err) {
      select.innerHTML = `<option value="">-- Gagal memuat kendaraan --</option>`;
      select.disabled = false;
      this.handleError(err);
    }
  },
  populateNamaAskend(options) {
    const select = this.el.selectNamaAskend;
    if (!select) return;
    let html = `<option value="">-- Pilih Nama Kendaraan --</option>`;
    (Array.isArray(options) ? options : []).forEach(opt => {
      if (!opt || typeof opt !== 'object') return;
      const idAskend = String(opt.id_askend || opt.kode || '').trim();
      const namaAskend = String(opt.nama_askend || opt.label || '').trim();
      if (!idAskend || !namaAskend) return;
      html += `<option value="${this.escapeHtml(idAskend)}">${this.escapeHtml(namaAskend)}</option>`;
    });
    select.innerHTML = html; select.disabled = false;
  },
  // ============================================================
  // 3. HISTORI MAINTENANCE TERAKHIR
  // ============================================================
  async loadHistoriMaintenanceTerakhir() {
    const idAskend = this.state.idAskend;
    if (!idAskend) return;
    this.setLoadingHistori(true);
    try {
      const response = await kecePanggil('getHistoriMaintenanceTerakhir', { idKel: this.state.idKel, idAskend: idAskend });
      this.setLoadingHistori(false);
      if (!response || response.success !== true) { this.handleError(new Error(response?.message || 'Gagal membaca histori maintenance.')); return; }
      const data = response.data || {};
      const tglAkhirService = data.tgl_akhir_service ?? '';
      const kmAkhir = data.km_akhir ?? '';
      const kmPerHari = data.km_per_hari ?? '';
      const adaTanggal = String(tglAkhirService).trim() !== '';
      const adaKilometer = String(kmAkhir).trim() !== '';
      this.state.tglAkhirService = tglAkhirService;
      this.state.kmAkhir = adaKilometer ? Number(kmAkhir) : 0;
      if (this.el.inputTglAkhirService) {
        this.el.inputTglAkhirService.value = adaTanggal ? this.formatDateInput(tglAkhirService) : '';
        this.el.inputTglAkhirService.readOnly = adaTanggal;
        this.el.inputTglAkhirService.disabled = false;
      }
      if (this.el.inputKmAkhir) {
        this.el.inputKmAkhir.value = adaKilometer ? kmAkhir : '';
        this.el.inputKmAkhir.readOnly = adaKilometer;
        this.el.inputKmAkhir.disabled = false;
      }
      if (this.el.inputKmPerHari) {
        this.el.inputKmPerHari.value = String(kmPerHari).trim() !== '' ? kmPerHari : '';
        this.el.inputKmPerHari.readOnly = true;
      }
      this.updatePreviewMaintenance();
      this.loadPrediksiMaintenance();
    } catch (err) {
      this.setLoadingHistori(false);
      this.handleError(err);
    }
  },
  setLoadingHistori(isLoading) {
    if (this.el.inputTglAkhirService) this.el.inputTglAkhirService.disabled = isLoading;
    if (this.el.inputKmAkhir) this.el.inputKmAkhir.disabled = isLoading;
  },
  clearHistoriMaintenance() {
    this.state.tglAkhirService = '';
    this.state.kmAkhir = 0;
    if (this.el.inputTglAkhirService) this.el.inputTglAkhirService.value = '';
    if (this.el.inputKmAkhir) this.el.inputKmAkhir.value = '';
    if (this.el.inputKmPerHari) this.el.inputKmPerHari.value = '';
    if (this.el.inputTglNowService) this.el.inputTglNowService.value = '';
    if (this.el.inputKmNow) this.el.inputKmNow.value = '';
    this.clearPrediksiMaintenance();
  },
  formatDateInput(value) {
    if (!value) return '';
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
    }
    const raw = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return raw;
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  },
  // ============================================================
  // 4. EVENT FORM
  // ============================================================
  bindEvents() {
    if (this.el.selectJenisKend) {
      this.el.selectJenisKend.addEventListener('change', () => this.loadMasterPartsKend());
      this.el.selectJenisKend.addEventListener('change', () => this.loadNamaAskend());
    }
    if (this.el.selectNamaAskend) {
      this.el.selectNamaAskend.addEventListener('change', () => {
        const option = this.el.selectNamaAskend.options[this.el.selectNamaAskend.selectedIndex];
        this.state.idAskend = this.el.selectNamaAskend.value.trim();
        this.state.namaAskend = option?.textContent.trim() || '';
        if (this.el.idAskend) this.el.idAskend.value = this.state.idAskend;
        this.clearHistoriMaintenance();
        if (this.state.idAskend) this.loadHistoriMaintenanceTerakhir();
        this.updatePreviewMaintenance();
      });
    }
    [this.el.inputTglNowService, this.el.inputKmNow, this.el.inputKmPerHari, this.el.inputCatatan].forEach(element => {
      if (!element) return;
      element.addEventListener('input', () => { this.updatePreviewMaintenance(); this.loadPrediksiMaintenance(); });
      element.addEventListener('change', () => { this.updatePreviewMaintenance(); this.loadPrediksiMaintenance(); });
    });
    if (this.el.selectNamaParts) this.el.selectNamaParts.addEventListener('change', () => this.handleSelectParts());
    if (this.el.selectNamaParts) {
      this.el.selectNamaParts.addEventListener('change', () => {
        const isLainnya = this.isLainnyaValue(this.el.selectNamaParts.value);
        if (isLainnya) { this.showSection(this.el.containerNamaPartsLainnya); } else { this.hideSection(this.el.containerNamaPartsLainnya); }
        if (this.el.inputNamaPartsLainnya) {
          this.el.inputNamaPartsLainnya.required = isLainnya;
          if (!isLainnya) { this.el.inputNamaPartsLainnya.value = ''; } else { this.el.inputNamaPartsLainnya.focus(); }
        } this.updatePreviewMaintenance();
      });
    }
    this.bindAmountMasking(this.el.inputEstHargaParts);
    this.bindAmountMasking(this.el.inputQtyParts);
    if (this.el.btnTambahLagi) this.el.btnTambahLagi.addEventListener('click', () => this.addPart());
    if (this.el.btnCukup) this.el.btnCukup.addEventListener('click', () => this.finishParts());
    if (this.el.btnTambahPart) this.el.btnTambahPart.addEventListener('click', () => { this.hideSection(this.el.safetyNetModal); this.addPart(); });
    if (this.el.btnCukupPart) this.el.btnCukupPart.addEventListener('click', () => { this.hideSection(this.el.safetyNetModal); this.finishParts(); });
    if (this.el.btnSimpanMaintenance) this.el.btnSimpanMaintenance.addEventListener('click', event => { event.preventDefault(); this.handleSubmitMaintenance(); });
    if (this.el.formMainten) this.el.formMainten.addEventListener('submit', event => { event.preventDefault(); this.handleSubmitMaintenance(); });
    if (this.el.btnDashboard) this.el.btnDashboard.addEventListener('click', () => this.returnToDashboard());
  },
  bindAmountMasking(element) {
    if (!element) return;
    element.addEventListener('input', event => {
      const raw = String(event.target.value || '').replace(/[^\d]/g, '');
      event.target.value = raw ? Number(raw).toLocaleString('id-ID') : '';
      this.updatePreviewMaintenance();
    });
  },
  isLainnyaValue(value) { const val = String(value || '').trim().toLowerCase(); return val === 'lainnya' || val === 'lainnya_'; },
  async handleSelectParts() {
    const select = this.el.selectNamaParts;
    const selectedId = select?.value.trim() || '';
    const option = select?.options[select.selectedIndex];
    if (!selectedId || !option) {
      if (this.el.inputEstHargaParts) this.el.inputEstHargaParts.value = '';
      return;
    }
    try {
      const response = await kecePanggil('getDetailMasterPartsKend', { idPartsKend: selectedId, jenisKend: this.state.jenisKend });
      if (!response || response.success !== true || !response.data) { this.handleError(new Error(response?.message || 'Data master parts tidak tersedia.')); return; }
      const data = response.data;
      if (this.el.inputEstHargaParts) this.el.inputEstHargaParts.value = Number(data.est_biaya || 0).toLocaleString('id-ID');
      this.updatePreviewMaintenance();
      this.loadPrediksiMaintenance();
    } catch (err) { this.handleError(err); }
  },
  // ============================================================
  // 5. LOOPING PARTS DAN CEK DUPLIKAT SAAT TAMBAH
  // ============================================================
  partKey(idParts, namaParts) { return this.isLainnyaValue(idParts) ? `${String(idParts).trim()}|${String(namaParts || '').trim().toLowerCase()}` : String(idParts).trim(); },
  async addPart() {
    if (this.state.saving) return;
    const select = this.el.selectNamaParts;
    const idPartsKend = select?.value.trim() || '';
    const isLainnya = this.isLainnyaValue(idPartsKend);
    const namaLainnya = this.el.inputNamaPartsLainnya?.value.trim() || '';
    const namaParts = isLainnya ? namaLainnya : (select?.options[select.selectedIndex]?.textContent.trim() || '');
    const hargaParts = this.getCleanAmount(this.el.inputEstHargaParts);
    const qtyParts = this.getCleanAmount(this.el.inputQtyParts);
    if (!this.state.idAskend) return alert('Pilih nama kendaraan.');
    if (!idPartsKend) return alert('Pilih spare part atau layanan.');
    if (isLainnya && !namaLainnya) { alert('Nama maintenance lainnya wajib diisi.'); this.el.inputNamaPartsLainnya?.focus(); return; }
    if (hargaParts <= 0) return alert('Estimasi harga parts harus lebih besar dari nol.');
    if (qtyParts <= 0) return alert('Jumlah parts harus lebih besar dari nol.');
    if (this.state.parts.some(item => this.partKey(item.id_parts_kend, item.nama_parts_lainnya) === this.partKey(idPartsKend, namaLainnya))) return alert('Spare part atau layanan tersebut sudah ada dalam daftar.');
    const part = { id_parts_kend: idPartsKend, nama_parts: namaParts, nama_parts_lainnya: isLainnya ? namaLainnya : '', est_harga_parts: hargaParts, qty_parts: qtyParts, est_tot_biaya: hargaParts * qtyParts, duplikat: false };
    this.state.saving = true;
    try {
      const hasil = await kecePanggil('cekDuplikatParts', { idKel: this.state.idKel, idAskend: this.state.idAskend, idPartsKend: idPartsKend, namaLainnya: namaLainnya, tglNow: this.el.inputTglNowService?.value || '', kmNow: this.getCleanAmount(this.el.inputKmNow) });
      this.state.saving = false;
      if (!hasil || hasil.success !== true) { alert(hasil?.message || 'Cek duplikasi parts gagal.'); return; }
      part.duplikat = hasil.duplikat === true;
      this.pushPart(part);
      if (part.duplikat) setTimeout(() => { alert(this.MSG_DUPLIKAT); this.hideSection(this.el.btnTambahLagi); this.hideSection(this.el.btnCukup); this.showSection(this.el.sectionPreviewMaintenance); }, 50);
    } catch (err) { this.state.saving = false; this.handleError(err); }
  },
  pushPart(part) {
    this.state.parts.push(part);
    this.renderPartsTable();
    this.resetPartInput();
    this.updatePreviewMaintenance();
    this.loadPrediksiMaintenance();
  },
  renderPartsTable() {
    const tbody = this.el.tbodyRincianParts;
    if (!tbody) return;
    let html = '';
    this.state.parts.forEach((part, index) => {
      html += `<tr><td>${index + 1}</td><td>${this.escapeHtml(part.nama_parts)}${part.duplikat ? ' (duplikat)' : ''}</td><td class="text-end">${this.formatRupiah(part.est_harga_parts)}</td><td class="text-end">${this.escapeHtml(part.qty_parts)}</td><td class="text-end">${this.formatRupiah(part.est_tot_biaya)}</td><td><button type="button" class="btn btn-danger btn-sm" data-remove-part="${index}">Hapus</button></td></tr>`;
    });
    tbody.innerHTML = html;
    tbody.querySelectorAll('[data-remove-part]').forEach(button => {
      button.addEventListener('click', () => this.removePart(Number(button.dataset.removePart)));
    });
    const total = this.getTotalBiaya();
    if (this.el.totalBiaya) this.el.totalBiaya.textContent = this.formatRupiah(total);
    if (this.el.estTotBiaya) this.el.estTotBiaya.value = total;
    this.showSection(this.el.containerTabelParts);
  },
  removePart(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.state.parts.length) return;
    this.state.parts.splice(index, 1);
    this.renderPartsTable();
    this.updatePreviewMaintenance();
    this.loadPrediksiMaintenance();
  },
  resetPartInput() {
    if (this.el.selectNamaParts) this.el.selectNamaParts.value = '';
    if (this.el.inputEstHargaParts) this.el.inputEstHargaParts.value = '';
    if (this.el.inputQtyParts) this.el.inputQtyParts.value = '';
    if (this.el.inputNamaPartsLainnya) { this.el.inputNamaPartsLainnya.value = ''; this.el.inputNamaPartsLainnya.required = false; }
    this.hideSection(this.el.containerNamaPartsLainnya);
  },
  finishParts() {
    if (!this.state.parts.length) return alert('Tambahkan minimal satu spare part atau layanan.');
    if (this.state.parts.some(part => part.duplikat)) return alert(this.MSG_DUPLIKAT);
    this.hideSection(this.el.btnTambahLagi);
    this.hideSection(this.el.btnCukup);
    this.showSection(this.el.sectionPreviewMaintenance);
    this.showSection(this.el.sectionIntervalPrediksi);
    if (this.el.btnSimpanMaintenance) { this.el.btnSimpanMaintenance.hidden = false; this.el.btnSimpanMaintenance.style.removeProperty('display'); }
    this.updatePreviewMaintenance();
    this.loadPrediksiMaintenance();
  },
  getTotalBiaya() {
    return this.state.parts.reduce((total, part) => total + (Number(part.est_tot_biaya) || 0), 0);
  },
  // ============================================================
  // 6. PREVIEW DAN PREDIKSI MAINTENANCE
  // ============================================================
  getKmPerHari() { return Number(this.el.inputKmPerHari?.value) || 0; },
  updatePreviewMaintenance() {
    const hargaParts = this.getCleanAmount(this.el.inputEstHargaParts);
    const qtyParts = this.getCleanAmount(this.el.inputQtyParts);
    const totalItem = hargaParts * qtyParts;
    const totalTransaksi = this.getTotalBiaya();
    if (this.el.inputEstTotBiayaPreview) this.el.inputEstTotBiayaPreview.value = totalItem;
    if (this.el.estTotBiaya) this.el.estTotBiaya.value = totalTransaksi;
    if (this.el.totalBiaya) this.el.totalBiaya.textContent = this.formatRupiah(totalTransaksi);
    this.state.kmPerHari = this.getKmPerHari();
  },
  loadPrediksiMaintenance() {
    clearTimeout(this.state.prediksiTimer);
    this.state.prediksiTimer = setTimeout(() => this.jalankanPrediksi(), 400);
  },
  async jalankanPrediksi() {
    if (!this.state.idAskend || !this.el.inputTglNowService?.value || !this.el.inputKmNow?.value || !this.el.inputKmPerHari?.value || !this.state.parts.length) {
      this.clearPrediksiMaintenance(); return;
    }
    const nomor = ++this.state.prediksiRequest;
    try {
      const response = await kecePanggil('hitungPrediksiMaintenance', { payload: this.buildPayload() });
      if (nomor !== this.state.prediksiRequest) return;
      if (!response || response.success !== true) { this.handleError(new Error(response?.message || 'Gagal menghitung prediksi maintenance.')); return; }
      this.renderPrediksiMaintenance(response.data || {});
    } catch (err) {
      if (nomor !== this.state.prediksiRequest) return;
      this.handleError(err);
    }
  },
  renderPrediksiMaintenance(data) {
    if (this.el.outputIntervalKm) this.el.outputIntervalKm.value = data.interval_km ?? '';
    if (this.el.outputIntervalBln) this.el.outputIntervalBln.value = data.interval_bln ?? '';
    if (this.el.outputKmNext) this.el.outputKmNext.value = data.km_next ?? '';
    if (this.el.outputTglNextService) this.el.outputTglNextService.value = this.formatDateInput(data.tgl_next_service);
    if (this.el.outputStatusMainten) {
      this.el.outputStatusMainten.value = data.status_mainten || '';
      this.el.outputStatusMainten.textContent = data.status_mainten || '';
      this.el.outputStatusMainten.dataset.status = data.status_mainten || '';
    }
    this.showSection(this.el.sectionIntervalPrediksi);
  },
  clearPrediksiMaintenance() {
    this.state.prediksiRequest++;
    [this.el.outputIntervalKm, this.el.outputIntervalBln, this.el.outputKmNext, this.el.outputTglNextService, this.el.outputStatusMainten].forEach(element => {
      if (!element) return;
      if ('value' in element) element.value = '';
      element.textContent = '';
      delete element.dataset.status;
    });
  },
  // ============================================================
  // 7. VALIDASI DAN SIMPAN MAINTENANCE
  // ============================================================
  buildPayload() {
    const total = this.getTotalBiaya();
    return {
      id_mainten: this.el.idMainten?.value.trim() || '',
      id_kel: this.state.idKel,
      id_askend: this.state.idAskend,
      jenis_kend: this.state.jenisKend,
      nama_askend: this.state.namaAskend,
      tgl_akhir_service: this.el.inputTglAkhirService?.value.trim() || '',
      km_akhir: this.el.inputKmAkhir?.value.trim() ? this.getCleanAmount(this.el.inputKmAkhir) : '',
      tgl_now_service: this.el.inputTglNowService?.value.trim() || '',
      km_now: this.getCleanAmount(this.el.inputKmNow),
      km_per_hari: this.getKmPerHari(),
      parts: this.state.parts.map(part => ({ id_parts_kend: part.id_parts_kend, nama_parts: part.nama_parts, nama_parts_lainnya: part.nama_parts_lainnya || '', est_harga_parts: part.est_harga_parts, qty_parts: part.qty_parts, est_tot_biaya: part.est_tot_biaya })),
      est_tot_biaya: total,
      catatan: this.el.inputCatatan?.value.trim() || ''
    };
  },
  handleSubmitMaintenance() {
    if (this.state.saving) return;
    const payload = this.buildPayload();
    if (!payload.id_kel) return alert('Context keluarga tidak tersedia.');
    if (!payload.jenis_kend) return alert('Pilih jenis kendaraan.');
    if (!payload.id_askend || !payload.nama_askend) return alert('Pilih nama kendaraan.');
    if (!payload.tgl_now_service) return alert('Tanggal maintenance wajib diisi.');
    if (!payload.km_now || payload.km_now <= 0) return alert('Kilometer maintenance harus lebih besar dari nol.');
    if (!payload.km_per_hari || payload.km_per_hari <= 0) return alert('KM per hari harus lebih besar dari nol.');
    if (!payload.parts.length) return alert('Tambahkan minimal satu spare part atau layanan.');
    if (this.state.parts.some(part => part.duplikat)) return alert(this.MSG_DUPLIKAT);
    if (payload.est_tot_biaya <= 0) return alert('Total estimasi biaya harus lebih besar dari nol.');
    this.simpanMaintenance(payload);
  },
  async simpanMaintenance(payload) {
    const button = this.el.btnSimpanMaintenance;
    this.state.saving = true;
    if (button) { button.disabled = true; button.textContent = '...Sedang proses menyimpan...'; }
    try {
      const response = await kecePanggil('simpanMaintenanceKendaraan', { payload: payload });
      this.state.saving = false;
      if (!response || response.success !== true) {
        if (button) { button.disabled = false; button.textContent = 'Simpan'; button.hidden = false; }
        alert(response?.message || 'Data maintenance gagal disimpan.'); return;
      }
      if (response.data) this.renderPrediksiMaintenance(response.data);
      alert(response.message || 'Data maintenance berhasil disimpan.');
      this.state.parts = [];
      this.renderPartsTable();
      this.resetPartInput();
      this.updatePreviewMaintenance();
      if (button) { button.disabled = true; button.hidden = true; }
      if (this.el.btnDashboard) { this.el.btnDashboard.hidden = false; this.el.btnDashboard.disabled = false; }
    } catch (err) {
      this.state.saving = false;
      if (button) { button.disabled = false; button.textContent = 'Simpan'; }
      this.handleError(err);
    }
  },
  // ============================================================
  // 8. HELPER
  // ============================================================
  getCleanAmount(element) {
    if (!element) return 0;
    return Number(String(element.value || '').replace(/[^\d]/g, '')) || 0;
  },
  formatRupiah(value) {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value) || 0);
  },
  escapeHtml(value) {
    return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  },
  showSection(element) { if (!element) return; element.hidden = false; element.style.display = ''; },
  hideSection(element) { if (!element) return; element.hidden = true; element.style.display = 'none'; },
  handleError(err) {
    console.error('[KeceAsetMainten Error]:', err);
    const message = err && err.message ? err.message : String(err);
    if (this.el.outcomeMessage) this.el.outcomeMessage.textContent = message;
    else alert('Terjadi kesalahan: ' + message);
  },
  returnToDashboard() {
    const idKel = this.state.idKel;
    if (!idKel) { alert('ID Keluarga tidak ditemukan.'); return; }
    window.location.href = `/pages/KeceDashboardUser.html?id=${encodeURIComponent(idKel)}`;
  }
};
(function initKeceAsetMainten() {
  const start = () => KeceAsetMaintenJs.init();
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', start, { once: true }); }
  else { start(); }
})();
