/*
FILE        : KeceJurnalOutJs.js
REVISI      : REV Cloudflare 1.7
TANGGAL REV : 28-12-2026
JAM REV     : 10:13 WIB
DESKRIPSI   : Duplicate persis dan mirip sama-sama memakai modal OK/CANCEL saat Tambah; keputusan OK diterima; Simpan mengirim konfirmasi_duplikasi TRUE sehingga tidak ada filter ganda; selain itu sama dengan REV Cloudflare 1.6.
STATUS      : Menunggu deploy dan pengujian.
*/
async function requestKeceJurnalOut(payload) { const { action, ...data } = payload; return kecePanggil(action, data); }
const KeceJurnalOutJs = { 
  state: { idKel: '', entryOleh: '', anggota: [], items: [], saveIndex: 0, initialized: false, saving: false },
  el: {},
  // ============================================================
  // 1. INISIALISASI
  // ============================================================
  init() {
    this.cacheDom();
    this.loadStateFromGlobal();
    this.loadSaldoTersedia();
    this.renderInitialData();
    this.loadMasterDropdowns();
    this.fetchAnggota();
    this.loadAnggotaUntukSiapa();
    this.bindEvents();
    this.hideSection(this.el.btnSimpanPengeluaran);
  },
  cacheDom() {
    const ids = [
      'id_kel', 'entryContextCard', 'selectEntryOleh', 'formPengeluaran', 'saldoValue', 'inputTanggalPengeluaran',
      'selectNamaPengeluaran', 'inputQtyOut', 'selectSatuan', 'satuanCustomContainer', 'inputSatuanCustom',
      'prevQtyOut', 'prevSatuan', 'pengeluaranCustomContainer', 'inputPengeluaranCustom', 'selectPokPrioritas',
      'selectUntukSiapa', 'inputHargaItem','inputBiayaPengeluaran', 'inputKetPengeluaran', 'prevTanggalPengeluaran', 'prevUntukSiapa',
      'prevNamaPengeluaran', 'prevPokPrioritas', 'prevHargaItem','prevBiayaPengeluaran', 'prevPencatatPengeluaran', 'btnSimpanPengeluaran',
      'outcomeMessage', 'confirmDuplikasiOverlay', 'confirmDuplikasiMessage', 'btnKonfirmasiDuplikasiOk', 'btnKonfirmasiDuplikasiCancel', 
      'btnTambahItem', 'btnCukup', 'btnDashboard', 'containerTabelItemOut', 'tbodyRincianOut', 'totalBiayaOut', 'prevTotalPengeluaran'
    ];
    this.el = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
  },
  showSection(element) { if (!element) return; element.hidden = false; element.style.display = ''; },
  hideSection(element) { if (!element) return; element.hidden = true; element.style.display = 'none'; },
  showEntryContext() { this.hideSection(this.el.formPengeluaran); this.showSection(this.el.entryContextCard);},
  openEntryForm() { this.hideSection(this.el.entryContextCard); this.showSection(this.el.formPengeluaran);
      this.updatePreviewPengeluaran();
  },
  loadStateFromGlobal() {
    const idKelElement = this.el.id_kel;
    const dariInput = idKelElement ? String(idKelElement.value || '').trim() : '';
    const idKel = dariInput || String(new URLSearchParams(window.location.search).get('id') || '').trim();
    if (!idKel) {
      console.error('[KeceJurnalOut] id_kel tidak tersedia.');
      this.handleError(new Error('[KeceJurnalOut] id_kel tidak tersedia.')); return;
    }
    this.state.idKel = idKel; console.log('[KeceJurnalOut] id_kel:', this.state.idKel);
  },
  async loadSaldoTersedia(onComplete) {
    const saldoElement = this.el.saldoValue;
    if (!this.state.idKel) {
      if (saldoElement) saldoElement.textContent = 'Saldo tidak tersedia';
      if (typeof onComplete === 'function') onComplete(false); return;
    }
    if (!saldoElement) {
      this.handleError(new Error('[KeceJurnalOut] Elemen saldoValue tidak ditemukan.'));
      if (typeof onComplete === 'function') onComplete(false); return;
    }
    saldoElement.textContent = 'Memuat saldo...';
    let response;
    try {
      response = await requestKeceJurnalOut({action:'getKeceSaldoAktif',idKel:this.state.idKel});
    } catch (err) {
      saldoElement.textContent = 'Saldo tidak tersedia';
      this.handleError(err);
      if (typeof onComplete === 'function') onComplete(false); return;
    }
    if (!response || response.success !== true) {
      saldoElement.textContent = 'Saldo tidak tersedia';
      this.handleError(new Error(response?.message || 'Gagal membaca saldo keluarga.'));
      if (typeof onComplete === 'function') onComplete(false); return;
    }
    if (response.ready !== true || response.saldo_akhir === null || response.saldo_akhir === undefined) {
      saldoElement.textContent = this.formatRupiah(0);
      if (typeof onComplete === 'function') onComplete(true); return;
    }
    const saldoAkhir = Number(response.saldo_akhir);
    if (!Number.isFinite(saldoAkhir)) {
      saldoElement.textContent = 'Saldo tidak tersedia';
      this.handleError(new Error('[KeceJurnalOut] Nilai saldo_akhir tidak valid.'));
      if (typeof onComplete === 'function') onComplete(false); return;
    }
    saldoElement.textContent = this.formatRupiah(saldoAkhir);
    if (typeof onComplete === 'function') onComplete(true);
  },
  renderInitialData() {
    const input = this.el.inputTanggalPengeluaran;
    if (!input || input.value) return;
    const now = new Date();
    input.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  },
  // ============================================================
  // 2. LOAD MASTER DROPDOWN PENGELUARAN
  // ============================================================
  loadMasterDropdowns() {
    this.loadDropdown(this.el.selectNamaPengeluaran, 'POS_ANGGARAN', '-- Pilih Nama Pengeluaran --');
    this.loadDropdown(this.el.selectSatuan, 'SATUAN', '-- Pilih Satuan --');
    this.loadDropdown(this.el.selectPokPrioritas, 'POK_PRIORITAS', '-- Pilih Kelompoknya --');
  },
  async loadDropdown(select, kategori, placeholder) {
    if (!select) { this.handleError(new Error(`[KeceJurnalOut] Selector dropdown ${kategori} tidak ditemukan.`)); return; }
    select.innerHTML = '<option value="">Memuat data...</option>'; select.disabled = true;
    try {
      const options = await requestKeceJurnalOut({action:'getDropdown',kategori:kategori});
      this.populateDropdown(select, options, placeholder);
    } catch (err) {
      select.innerHTML = '<option value="">-- Gagal memuat data --</option>';
      select.disabled = false; this.handleError(err);
    }
  },
    populateDropdown(select, options, placeholder) {
    if (!select) return;
    let html = `<option value="">${this.escapeHtml(placeholder)}</option>`;
    if (Array.isArray(options)) {
      const list = [];
      options.forEach((opt) => {
        const kode = String(opt && typeof opt === 'object' ? opt.kode || '' : opt || '').trim();
        const label = String(opt && typeof opt === 'object' ? opt.label || opt.kode || '' : opt || '').trim();
        if (kode) list.push({ kode, label });
      });
      this.sortAscending(list, item => item.label).forEach((item) => {
        html += `<option value="${this.escapeHtml(item.kode)}">${this.escapeHtml(item.label)}</option>`;
      });
    }
    select.innerHTML = html; select.disabled = false;
  },
  async fetchAnggota() {
    const select = this.el.selectEntryOleh;
    if (!select || !this.state.idKel) return;
    select.innerHTML = '<option value="">Memuat anggota...</option>';
    select.disabled = true;
    try {
      const anggota = await requestKeceJurnalOut({action:'getAnggotaByIdKel',idKel:this.state.idKel});
      this.state.anggota = Array.isArray(anggota) ? anggota : [];
      this.populateAnggotaDropdown();
    } catch (err) {
      select.innerHTML = '<option value="">-- Gagal memuat anggota --</option>';
      select.disabled = false;
      this.handleError(err);
    }
  },
  async loadAnggotaUntukSiapa() {
    const select = this.el.selectUntukSiapa;
    if (!select || !this.state.idKel) return;
    select.innerHTML = '<option value="">Memuat anggota...</option>';
    select.disabled = true;
    try {
      const anggota = await requestKeceJurnalOut({action:'getAnggotaByIdKel',idKel:this.state.idKel});
      this.populateAnggotaUntukSiapa(anggota);
    } catch (err) {
      select.innerHTML = '<option value="">-- Gagal memuat anggota --</option>';
      select.disabled = false; this.handleError(err);
    }
  },
  populateAnggotaUntukSiapa(anggota) {
    const select = this.el.selectUntukSiapa; if (!select) return;
    let html = '<option value="">-- Pilih Untuk Keperluan Siapa --</option>';
    (Array.isArray(anggota) ? anggota : []).forEach((item) => {
      const nama = String(item && typeof item === 'object' ? item.nama || '' : item || '').trim();
      if (!nama) return;
      html += `<option value="${this.escapeHtml(nama)}">${this.escapeHtml(nama)}</option>`;
    });
    select.innerHTML = html;
    select.disabled = false;
  },
  populateAnggotaDropdown() {
    const select = this.el.selectEntryOleh;
    if (!select) return;
    let html = '<option value="">-- Pilih Anggota Pencatat --</option>';
    this.state.anggota.forEach((item) => {
      const nama = String(item && typeof item === 'object' ? item.nama || '' : item || '').trim();
      if (nama) { html += `<option value="${this.escapeHtml(nama)}">${this.escapeHtml(nama)}</option>`; }
    });
    select.innerHTML = html;
    select.disabled = false;
  },
  // ============================================================
  // 3. HELPER
  // ============================================================
  sortAscending(items, getLabel) {
    return items.slice().sort((a, b) => getLabel(a).localeCompare(getLabel(b), 'id', { sensitivity: 'base', numeric: true }));
  },
  isLainnyaValue(value) {
    const val = String(value || '').trim().toLowerCase();
    return val === 'lainnya' || val === 'lainnya_';
  },
  getCleanAmount(element) { if (!element) return 0; return Number(String(element.value || '').replace(/[^\d]/g, '')) || 0; },
  hitungBiaya() { return Math.round((Number(this.el.inputQtyOut?.value) || 0) * this.getCleanAmount(this.el.inputHargaItem)); },
  formatRupiah(value) {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value) || 0);
  },
  escapeHtml(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  },
  // ============================================================
  // 4. EVENT FORM PENGELUARAN
  // ============================================================
  bindEvents() {
    if (this.el.selectEntryOleh) {
      this.el.selectEntryOleh.addEventListener('change', () => {
        this.state.entryOleh = this.el.selectEntryOleh.value.trim();
        if (this.state.entryOleh) { this.openEntryForm(); } else { this.showEntryContext(); }
        this.updatePreviewPengeluaran();
      });
    }
    if (this.el.selectNamaPengeluaran) {
      this.el.selectNamaPengeluaran.addEventListener('change', () => {
        const isLainnya = this.isLainnyaValue(this.el.selectNamaPengeluaran.value);
        if (isLainnya) { this.showSection(this.el.pengeluaranCustomContainer); } else { this.hideSection(this.el.pengeluaranCustomContainer); }
        if (this.el.inputPengeluaranCustom) {
          this.el.inputPengeluaranCustom.required = isLainnya;
          if (!isLainnya) { this.el.inputPengeluaranCustom.value = ''; } else { this.el.inputPengeluaranCustom.focus(); }
        } this.updatePreviewPengeluaran();
      });
    }
    if (this.el.selectSatuan) {
      this.el.selectSatuan.addEventListener('change', () => {
        const isLainnya = this.isLainnyaValue(this.el.selectSatuan.value);
        if (isLainnya) { this.showSection(this.el.satuanCustomContainer); } else { this.hideSection(this.el.satuanCustomContainer); }
        if (this.el.inputSatuanCustom) {
          this.el.inputSatuanCustom.required = isLainnya;
          if (!isLainnya) { this.el.inputSatuanCustom.value = ''; } else { this.el.inputSatuanCustom.focus(); }
        } this.updatePreviewPengeluaran();
      });
    }
    this.bindAmountMasking(this.el.inputHargaItem);
    [
      this.el.inputTanggalPengeluaran, this.el.selectNamaPengeluaran, this.el.inputQtyOut, this.el.selectSatuan,
      this.el.inputSatuanCustom, this.el.selectPokPrioritas, this.el.selectUntukSiapa, this.el.inputKetPengeluaran
    ].forEach(element => {
      if (!element) return;
      element.addEventListener('input', () => this.updatePreviewPengeluaran());
      element.addEventListener('change', () => this.updatePreviewPengeluaran());
    });
    if (this.el.btnTambahItem) this.el.btnTambahItem.addEventListener('click', () => this.addItem());
    if (this.el.btnCukup) this.el.btnCukup.addEventListener('click', () => this.finishItems());
    if (this.el.btnSimpanPengeluaran) this.el.btnSimpanPengeluaran.addEventListener('click', () => this.handleSubmitPengeluaran());
    if (this.el.btnDashboard) this.el.btnDashboard.addEventListener('click', () => returnToDashboard());
  },
  bindAmountMasking(element) {
    if (!element) return;
    element.addEventListener('input', (event) => {
      const raw = event.target.value.replace(/[^\d]/g, '');
      event.target.value = raw ? Number(raw).toLocaleString('id-ID') : '';
      this.updatePreviewPengeluaran();
    });
  },
  // ============================================================
  // 5. PREVIEW PENGELUARAN
  // ============================================================
  updatePreviewPengeluaran() {
    if (this.el.inputBiayaPengeluaran) 
      this.el.inputBiayaPengeluaran.value = this.hitungBiaya() ? this.hitungBiaya().toLocaleString('id-ID') : '';
    const selectedText = element => element && element.value ? element.options[element.selectedIndex]?.textContent || element.value : '-';
    const preview = {
      prevTanggalPengeluaran: this.el.inputTanggalPengeluaran?.value || '-',
      prevUntukSiapa: selectedText(this.el.selectUntukSiapa),
      prevNamaPengeluaran: this.getSumberLabel(this.el.selectNamaPengeluaran, this.el.inputPengeluaranCustom),
      prevQtyOut: this.el.inputQtyOut?.value || '-',
      prevSatuan: this.getSatuanLabel(),
      prevPokPrioritas: selectedText(this.el.selectPokPrioritas),
      prevHargaItem: this.formatRupiah(this.getCleanAmount(this.el.inputHargaItem)),
      prevBiayaPengeluaran: this.formatRupiah(this.hitungBiaya()),
      prevTotalPengeluaran: this.formatRupiah(this.getTotalItems()),
      prevPencatatPengeluaran: this.el.selectEntryOleh?.value || '-'
    };
    Object.entries(preview).forEach(([id, value]) => {
      const element = this.el[id] || document.getElementById(id);
      if (element) element.textContent = value;
    });
  },
  getSumberLabel(select, customInput) {
    if (!select || !select.value) return '-';
    const label = select.options[select.selectedIndex]?.textContent || select.value;
    if (this.isLainnyaValue(select.value) && customInput?.value.trim()) { return `Lainnya (${customInput.value.trim()})`; }
    return label;
  },
  getSatuanLabel() {
    const select = this.el.selectSatuan;
    if (!select || !select.value) return '-';
    if (this.isLainnyaValue(select.value)) { return this.el.inputSatuanCustom?.value.trim() || 'Lainnya'; }
    return select.options[select.selectedIndex]?.textContent || select.value;
  },
  // ============================================================
  // 6. VALIDASI DAN SIMPAN PENGELUARAN
  // Kontrak payload backend kece_jurnal_out.
  // ============================================================
  buildPayloadItem() {
    const idKel = this.state.idKel;
    const tglJurnalOut = this.el.inputTanggalPengeluaran?.value.trim() || '';
    const entryOleh = this.el.selectEntryOleh?.value.trim() || '';
    const pilihanPengeluaran = this.el.selectNamaPengeluaran?.value.trim() || '';
    const qtyOut = Number(this.el.inputQtyOut?.value || 0);
    const satuanPilihan = this.el.selectSatuan?.value.trim() || '';
    const satuanCustom = this.el.inputSatuanCustom?.value.trim() || '';
    const namaPengeluaranCustom = this.el.inputPengeluaranCustom?.value.trim() || '';
    const namaPengeluaran = this.isLainnyaValue(pilihanPengeluaran) ? namaPengeluaranCustom : pilihanPengeluaran;
    const namaKelompok = this.el.selectPokPrioritas?.value.trim() || '';
    const untukSiapa = this.el.selectUntukSiapa?.value.trim() || '';
    const hargaItem = this.getCleanAmount(this.el.inputHargaItem);
    const biayaPengeluaran = this.hitungBiaya();
    const ket = this.el.inputKetPengeluaran?.value.trim() || '';
    if (!idKel) return alert('Context keluarga tidak tersedia.');
    if (!tglJurnalOut) return alert('Tanggal pengeluaran wajib diisi.');
    if (!entryOleh) return alert('Pilih anggota keluarga pencatat.');
    if (!pilihanPengeluaran) return alert('Pilih nama pengeluaran.');
    if (this.isLainnyaValue(pilihanPengeluaran) && !namaPengeluaranCustom) { alert('Nama pengeluaran lainnya wajib diisi.'); this.el.inputPengeluaranCustom?.focus(); return; }
    if (!namaKelompok) return alert('Pilih nama kelompok.');
    if (!untukSiapa) return alert('Pilih untuk siapa.');
    if (!Number.isFinite(qtyOut) || qtyOut <= 0) return alert('Qty wajib diisi dan harus lebih besar dari nol.');
    if (!satuanPilihan) return alert('Pilih satuan pengeluaran.');
    if (this.isLainnyaValue(satuanPilihan) && !satuanCustom) { alert('Nama satuan lainnya wajib diisi.'); this.el.inputSatuanCustom?.focus(); return; }
    if (hargaItem <= 0) { return alert('Harga item harus lebih besar dari nol.'); }
    /*if (this.el.inputHargaItem) { this.el.inputHargaItem.value = ''; }*/
    if (biayaPengeluaran <= 0) { return alert('Biaya pengeluaran harus lebih besar dari nol.'); }
    const payload = {
      id_kel: idKel,
      tgl_jurnal_out: tglJurnalOut,
      entry_oleh: entryOleh,
      untuk_siapa: untukSiapa,
      nama_kelompok: namaKelompok,
      nama_pengeluaran: namaPengeluaran,
      qty_out: qtyOut,
      satuan: this.isLainnyaValue(satuanPilihan) ? satuanCustom : (this.el.selectSatuan.options[this.el.selectSatuan.selectedIndex]?.textContent || satuanPilihan),
      satuan_pilihan: satuanPilihan,
      satuan_custom: satuanCustom,
      nama_pengeluaran_pilihan: pilihanPengeluaran,
      nama_pengeluaran_custom: namaPengeluaranCustom,
      harga_item: hargaItem,
      biaya_pengeluaran: biayaPengeluaran,
      ket: ket
      /*konfirmasi_duplikasi: 'FALSE'*/
    };
    return payload;
    /*this.simpanPengeluaran(payload);*/
  },
  async addItem() {
    if (this.state.saving) return;
    const payload = this.buildPayloadItem();
    if (!payload) return;
    const select = this.el.selectNamaPengeluaran;
    const namaLabel = this.isLainnyaValue(select.value) ? payload.nama_pengeluaran_custom : (select.options[select.selectedIndex]?.textContent || '').trim();
    this.state.saving = true;
    let hasil;
    try { hasil = await requestKeceJurnalOut({action:'cekDuplikasiJurnalPengeluaran',payload:{ id_kel: payload.id_kel, tgl_jurnal_out: payload.tgl_jurnal_out, untuk_siapa: payload.untuk_siapa, nama_pengeluaran: namaLabel, qty_out: payload.qty_out, biaya_pengeluaran: payload.biaya_pengeluaran }}); }
    catch (err) { this.state.saving = false; this.handleError(err); return; }
    this.state.saving = false;
    if (!hasil || hasil.success !== true) { alert(hasil?.message || 'Cek duplikasi gagal.'); return; }
    if (hasil.duplicate === true || hasil.needs_confirmation === true || this.cekDuplikatItem(payload) !== null) {
      this.showKonfirmasiDuplikasi((hasil.message || 'Potensi duplikat.') + ' Jika ragu klik CANCEL, jika yakin klik OK.', () => this.pushItem(payload), () => this.batalProses()); return;
    }
    /*if (hasil.duplicate === true) { alert(hasil.message || 'Data pengeluaran yang persis sama sudah pernah di input.'); this.batalProses(); return; }
    if (hasil.needs_confirmation === true || this.cekDuplikatItem(payload) !== null) {
      this.showKonfirmasiDuplikasi(hasil.message || 'Potensi duplikat. Jika ragu klik CANCEL, jika yakin klik OK.', () => this.pushItem(payload), () => this.batalProses()); return;
    }
    this.pushItem(payload);*/
  },
    /*addItem() {
    if (this.state.saving) return;
    const payload = this.buildPayloadItem();
    if (!payload) return;
    if (this.cekDuplikatItem(payload) === null) { this.pushItem(payload); return; }
    this.showKonfirmasiDuplikasi('Potensi duplikat: data yang mirip sudah ada di daftar. Jika ragu klik CANCEL, jika yakin klik OK.', 
    () => this.pushItem(payload), () => this.batalProses());
  },*/
  pushItem(payload) { this.state.items.push(payload); this.renderItemsTable(); this.resetFormPengeluaran(); },
  cekDuplikatItem(p) {
    let min = null;
    this.state.items.forEach(item => {
      let beda = 0;
      if (item.tgl_jurnal_out !== p.tgl_jurnal_out) beda++;
      if (item.untuk_siapa !== p.untuk_siapa) beda++;
      if (item.nama_pengeluaran !== p.nama_pengeluaran) beda++;
      if (Number(item.qty_out) !== Number(p.qty_out)) beda++;
      if (Number(item.biaya_pengeluaran) !== Number(p.biaya_pengeluaran)) beda++;
      if (beda <= 3 && (min === null || beda < min)) min = beda;
    });
    return min;
  },
  batalProses() {
    this.state.items = [];
    this.state.saveIndex = 0;
    this.renderItemsTable();
    this.resetFormPengeluaran();
    this.hideSection(this.el.btnTambahItem);
    this.hideSection(this.el.btnCukup);
    this.hideSection(this.el.btnSimpanPengeluaran);
    this.showSection(this.el.btnDashboard);
    this.loadSaldoTersedia(() => { this.updatePreviewPengeluaran(); });
  },
  },
  removeItem(index) {
    if (this.state.saving || !Number.isInteger(index) || index < 0 || index >= this.state.items.length) return;
    this.state.items.splice(index, 1);
    this.renderItemsTable();
    this.updatePreviewPengeluaran();
  },
  getTotalItems() { return this.state.items.reduce((total, item) => total + (Number(item.biaya_pengeluaran) || 0), 0); },
  renderItemsTable() {
    const tbody = this.el.tbodyRincianOut;
    if (!tbody) return;
    let html = '';
    this.state.items.forEach((item, index) => {
      html += `<tr><td>${index + 1}</td><td>${this.escapeHtml(item.nama_pengeluaran)}</td><td>${this.escapeHtml(item.qty_out)}</td><td>${this.escapeHtml(item.satuan)}</td><td>${this.formatRupiah(item.harga_item)}</td><td>${this.formatRupiah(item.biaya_pengeluaran)}</td><td><button type="button" data-remove-item="${index}">Hapus</button></td></tr>`;
    });
    tbody.innerHTML = html;
    tbody.querySelectorAll('[data-remove-item]').forEach(button => { button.addEventListener('click', () => this.removeItem(Number(button.dataset.removeItem))); });
    if (this.el.totalBiayaOut) this.el.totalBiayaOut.textContent = this.formatRupiah(this.getTotalItems());
    if (this.state.items.length) { this.showSection(this.el.containerTabelItemOut); } else { this.hideSection(this.el.containerTabelItemOut); }
  },
  finishItems() {
    if (!this.state.items.length) return alert('Klik Tambah minimal satu item pengeluaran.');
    this.hideSection(this.el.btnTambahItem);
    this.hideSection(this.el.btnCukup);
    if (this.el.btnSimpanPengeluaran) { this.el.btnSimpanPengeluaran.hidden = false; this.el.btnSimpanPengeluaran.style.removeProperty('display'); }
    this.updatePreviewPengeluaran();
  },
  handleSubmitPengeluaran() {
    if (this.state.saving) return;
    if (!this.state.items.length) return alert('Tambahkan minimal satu item pengeluaran.');
    this.simpanSemua(true);
  },
  endSimpan() {
    const button = this.el.btnSimpanPengeluaran;
    this.state.saving = false;
    if (button) { button.disabled = false; button.textContent = 'Simpan'; }
  },
  async simpanSemua(konfirmasi) {
    const button = this.el.btnSimpanPengeluaran;
    this.state.saving = true;
    if (button) { button.disabled = true; button.textContent = '...Sedang proses menyimpan...'; }
    const mulai = this.state.saveIndex;
    for (let i = mulai; i < this.state.items.length; i++) {
      
      const payload = Object.assign({}, this.state.items[i], { konfirmasi_duplikasi: konfirmasi ? 'TRUE' : 'FALSE' });
      let response;
      try { response = await requestKeceJurnalOut({action:'simpanJurnalPengeluaran',payload:payload}); }
      catch (err) { this.endSimpan(); this.handleError(err); return; }
      if (response && response.needs_confirmation === true) { 
        this.endSimpan(); 
        this.showKonfirmasiDuplikasi(response.message || '[JS] Pastikan data ini belum pernah di input, jika ragu klik CANCEL.', () => 
        this.simpanSemua(true), () => this.batalProses()); return; }
      if (!response || response.success !== true) { this.endSimpan(); alert(response?.message || 'Data pengeluaran gagal disimpan.'); return; }
      this.state.saveIndex = i + 1;
    }
    this.state.saving = false;
    alert('Pengeluaran berhasil disimpan.');
    this.state.items = [];
    this.state.saveIndex = 0;
    this.renderItemsTable();
    this.resetFormPengeluaran();
    
    if (button) { button.textContent = 'Simpan'; button.disabled = false; this.hideSection(button); }
    this.loadSaldoTersedia(() => { this.updatePreviewPengeluaran(); });
  },
    showKonfirmasiDuplikasi(message, onOk, onCancel) {
    const overlay = this.el.confirmDuplikasiOverlay;
    const messageElement = this.el.confirmDuplikasiMessage;
    const okButton = this.el.btnKonfirmasiDuplikasiOk;
    const cancelButton = this.el.btnKonfirmasiDuplikasiCancel;
    if (!overlay || !messageElement || !okButton || !cancelButton) { if (window.confirm(message)) { onOk(); } else if (onCancel) { onCancel(); } return; }
    messageElement.textContent = message;
    overlay.style.display = 'flex';
    okButton.onclick = () => { overlay.style.display = 'none'; onOk(); };
    cancelButton.onclick = () => { overlay.style.display = 'none'; if (onCancel) onCancel(); };
  },
  resetFormPengeluaran() {
    this.renderInitialData();
    if (this.el.selectNamaPengeluaran) { this.el.selectNamaPengeluaran.value = ''; }
    if (this.el.inputQtyOut) this.el.inputQtyOut.value = '';
    if (this.el.selectSatuan) this.el.selectSatuan.value = '';
    if (this.el.inputSatuanCustom) { this.el.inputSatuanCustom.value = ''; this.el.inputSatuanCustom.required = false; }
    this.hideSection(this.el.satuanCustomContainer);
    if (this.el.selectPokPrioritas) { this.el.selectPokPrioritas.value = ''; }
    if (this.el.selectUntukSiapa) { this.el.selectUntukSiapa.value = ''; }
    if (this.el.inputHargaItem) { this.el.inputHargaItem.value = ''; }
    if (this.el.inputBiayaPengeluaran) { this.el.inputBiayaPengeluaran.value = ''; }
    if (this.el.inputKetPengeluaran) { this.el.inputKetPengeluaran.value = ''; }
    if (this.el.inputPengeluaranCustom) { this.el.inputPengeluaranCustom.value = ''; this.el.inputPengeluaranCustom.required = false; }
    this.hideSection(this.el.pengeluaranCustomContainer);
    this.updatePreviewPengeluaran();
  },
  // ============================================================
  // 7. KEMBALI KE GATE PENCATAT
  // ============================================================
  returnToGate() {
    this.hideSection(this.el.formPengeluaran);
    if (this.state.entryOleh) { this.showSection(this.el.entryContextCard); } else { this.hideSection(this.el.entryContextCard); }
  },
  // ============================================================
  // 8. ERROR HANDLER
  // ============================================================
  handleError(err) {
    console.error('[KeceJurnalOut Error]:', err);
    const message = err && err.message ? err.message : String(err);
    if (this.el.outcomeMessage) { this.el.outcomeMessage.textContent = message; } else { alert('Terjadi kesalahan: ' + message); }
  }
};
(function initKeceJurnalOut() {
  const start = () => KeceJurnalOutJs.init();
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', start, { once: true }); } else { start(); }
})();
function returnToDashboard() {
  const idKel = KeceJurnalOutJs.state.idKel;
  if (!idKel) { alert("ID Keluarga tidak ditemukan."); return; }
  window.location.href = "/pages/KeceDashboardUser.html?id=" + encodeURIComponent(idKel);
}
