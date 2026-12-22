/*
FILE        : KeceAsetMaintenJs.js
REVISI      : REV Cloudflare 1.0
TANGGAL REV : 22-12-2026
JAM REV     : 16:10 WIB
DESKRIPSI   : Konversi dari KeceAsetMaintenJs.html (REV-1.8, 29-11-2026, PASS): hapus tag script dan google.script; id_kel dari URL/sessionStorage; google.script.run diganti kecePanggil (api.js); prediksi diberi debounce 400 ms dan pengaman hasil usang; flow parts, preview, dan simpan dipertahankan.
BACKEND     : getJenisKendOptions, getMasterPartsKendOptions, getNamaAskendOptions, getHistoriMaintenanceTerakhir, getDetailMasterPartsKend, hitungPrediksiMaintenance, simpanMaintenanceKendaraan melalui Worker (proxy).
*/
const KeceAsetMaintenJs = {
  state: {
    idKel: '',
    idAskend: '',
    jenisKend: '',
    namaAskend: '',
    tglAkhirService: '',
    kmAkhir: 0,
    kmPerHari: 0,
    parts: [],
    initialized: false,
    saving: false,
    prediksiRequest: 0,
    prediksiTimer: null
  },
  el: {},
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
    if (!idKel) {
      this.handleError(new Error('[KeceAsetMainten] Context id_kel tidak tersedia.'));
      return;
    }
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
      select.disabled = true;
      return;
    }
    this.loadDropdown(select, 'getMasterPartsKendOptions', { idKel: this.state.idKel, jenisKend: jenisKend }, '-- Pilih Spare Part / Layanan --', 'parts');
  },
  async loadDropdown(select, action, params, placeholder, type) {
    if (!select) {
      this.handleError(new Error(`[KeceAsetMainten] Elemen dropdown ${type} tidak ditemukan.`));
      return;
    }
    select.innerHTML = `<option value="">Memuat data...</option>`;
    select.disabled = true;
    try {
      const response = await kecePanggil(action, params);
      if (!response || response.success !== true) {
        select.innerHTML = `<option value="">-- Gagal memuat data --</option>`;
        select.disabled = false;
        this.handleError(new Error(response?.message || `Gagal memuat dropdown ${type}.`));
        return;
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
    select.innerHTML = html;
    select.disabled = false;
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
        this.handleError(new Error(response?.message || 'Gagal memuat nama kendaraan.'));
        return;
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
    select.innerHTML = html;
    select.disabled = false;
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
  async handleSelectParts() {
    const select = this.el.selectNamaParts;
    const selectedId = select?.value.trim() || '';
    const option = select?.options[select.selectedIndex];
    if (!selectedId || !option) {
      if (this.el.inputEstHargaParts) this.el.inputEstHargaParts.value = '';
      return;
    }
    try {
      const response = await kecePanggil('getDetailMasterPartsKend', { idPartsKend: selectedId });
      if (!response || response.success !== true || !response.data) { this.handleError(new Error(response?.message || 'Data master parts tidak tersedia.')); return; }
      const data = response.data;
      if (this.el.inputEstHargaParts) this.el.inputEstHargaParts.value = Number(data.est_biaya || 0).toLocaleString('id-ID');
      this.updatePreviewMaintenance();
      this.loadPrediksiMaintenance();
    } catch (err) {
      this.handleError(err);
    }
  },
  // ============================================================
  // 5. LOOPING PARTS
  // ============================================================
  addPart() {
    if (this.state.saving) return;
    const select = this.el.selectNamaParts;
    const idPartsKend = select?.value.trim() || '';
    const namaParts = select?.options[select.selectedIndex]?.textContent.trim() || '';
    const hargaParts = this.getCleanAmount(this.el.inputEstHargaParts);
    const qtyParts = this.getCleanAmount(this.el.inputQtyParts);
    if (!idPartsKend) return alert('Pilih spare part atau layanan.');
    if (hargaParts <= 0) return alert('Estimasi harga parts harus lebih besar dari nol.');
    if (qtyParts <= 0) return alert('Jumlah parts harus lebih besar dari nol.');
    if (this.state.parts.some(item => item.id_parts_kend === idPartsKend)) { return alert('Spare part atau layanan tersebut sudah ada dalam daftar.'); }
    const part = {
      id_parts_kend: idPartsKend,
      nama_parts: namaParts,
      est_harga_parts: hargaParts,
      qty_parts: qtyParts,
      est_tot_biaya: hargaParts * qtyParts
    };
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
      html += `<tr><td>${index + 1}</td><td>${this.escapeHtml(part.nama_parts)}</td><td class="text-end">${this.formatRupiah(part.est_harga_parts)}</td><td class="text-end">${this.escapeHtml(part.qty_parts)}</td><td class="text-end">${this.formatRupiah(part.est_tot_biaya)}</td><td><button type="button" class="btn btn-danger btn-sm" data-remove-part="${index}">Hapus</button></td></tr>`;
    });
    tbody.innerHTML = html;
    tbody.querySelectorAll('[data-remove-part]').forEach(button => {
      button.addEventListener('click', () => this.removePart(Number(button.dataset.removePart)));
    });
    const total = this.getTotalBiaya();
    if (this.el.totalBiaya) this.el.totalBiaya.textContent = this.formatRupiah(total);
    /* if (this.el.inputEstTotBiayaPreview) this.el.inputEstTotBiayaPreview.value = total;*/
    if (this.el.estTotBiaya) this.el.estTotBiaya.value = total;
    this.showSection(this.el.containerTabelParts);
