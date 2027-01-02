/**
 * =====================================================================
 * GOOGLE APPS SCRIPT TERPADU — AUTO-SYNC SEMUA PERANGKAT (TANPA BATAS 50KB)
 * MI Tsamrotul Huda
 * ---------------------------------------------------------------------
 * Menyimpan & menyinkronkan otomatis ke SEMUA perangkat (HP / Laptop):
 * - Nama madrasah, tagline, logo, foto kepala madrasah, tema/warna
 * - Gambar hero slider, struktur organisasi + foto, fasilitas, jadwal, FAQ
 * - Pengumuman (+ gambar), Data Guru (+ foto), Akun Admin
 * - PPDB, Prestasi (+ kategori), Alumni, Kegiatan, Siswa & Absensi
 *
 * Cara Update (URL /exec TIDAK berubah):
 * 1. Buka Google Sheets backend terpadu Anda -> Ekstensi -> Apps Script
 * 2. Hapus kode lama, tempel SELURUH isi file ini, tekan Ctrl+S (Simpan)
 * 3. Klik Terapkan (Deploy) -> Kelola deployment -> ikon Pensil (Edit)
 *    - Versi: Versi baru (New version)
 *    - Yang memiliki akses: Siapa saja (Anyone)
 *    - Klik Terapkan (Deploy)
 * =====================================================================
 */

const SHEETS = {
  SETTINGS: 'App_Settings',
  ANNOUNCEMENTS: 'Announcements',
  TEACHERS: 'Teachers',
  REGISTRATIONS: 'PPDB_Registrations',
  ADMIN_USERS: 'Admin_Users',
  PRESTASI: 'Prestasi_Records',
  CATEGORIES: 'Prestasi_Categories',
  ALUMNI: 'Alumni_Records',
  KEGIATAN: 'Kegiatan_Records',
  KEGIATAN_SCHEMA: 'Kegiatan_Schema',
  SISWA: 'Siswa_Records',
  SISWA_ABSENSI: 'Siswa_Absensi',
  SNAPSHOTS: 'Snapshots_Backup'
};

const CHUNK_SIZE = 40000; // Di bawah batas 50.000 karakter/sel Google Sheets

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSheet(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers || ['id', 'part_index', 'data_json']);
    sh.setFrozenRows(1);
  }
  return sh;
}

// Menulis JSON sebesar apa pun (logo/foto/banner base64) dengan memotong otomatis per 40.000 karakter
function writeChunkedObject(sheetName, objKey, objValue) {
  const sh = getSheet(sheetName, ['id', 'part_index', 'data_json']);
  sh.clearContents();
  sh.appendRow(['id', 'part_index', 'data_json']);
  const str = JSON.stringify(objValue === undefined || objValue === null ? {} : objValue);
  const rows = [];
  for (let i = 0, part = 0; i < str.length; i += CHUNK_SIZE, part++) {
    rows.push([String(objKey || 'main'), part, str.slice(i, i + CHUNK_SIZE)]);
  }
  if (rows.length) sh.getRange(2, 1, rows.length, 3).setValues(rows);
}

function readChunkedObject(sheetName, fallbackValue) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(sheetName);
  if (!sh || sh.getLastRow() < 2) return fallbackValue;
  const vals = sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues();
  // Kompatibel juga dengan format lama (id, updated_at, data_json)
  const parts = vals
    .map(function(r, idx) {
      return {
        part: typeof r[1] === 'number' ? r[1] : idx,
        text: String(r[2] || '')
      };
    })
    .sort(function(a, b) { return a.part - b.part; });
  const combined = parts.map(function(p) { return p.text; }).join('');
  if (!combined) return fallbackValue;
  try {
    return JSON.parse(combined);
  } catch (e) {
    // Fallback jika baris adalah format lama (tiap baris 1 JSON)
    try { return JSON.parse(String(vals[0][2] || '')); } catch (e2) { return fallbackValue; }
  }
}

function writeChunkedList(sheetName, list) {
  writeChunkedObject(sheetName, 'list', Array.isArray(list) ? list : []);
}

function readChunkedList(sheetName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(sheetName);
  if (!sh || sh.getLastRow() < 2) return [];
  const vals = sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues();
  // Deteksi format chunk baru (id === 'list' dan col 2 adalah angka)
  if (String(vals[0][0]) === 'list' && typeof vals[0][1] === 'number') {
    const combined = vals
      .sort(function(a, b) { return Number(a[1]) - Number(b[1]); })
      .map(function(r) { return String(r[2] || ''); })
      .join('');
    try {
      const parsed = JSON.parse(combined);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) { return []; }
  }
  // Kompatibilitas mundur: format lama (1 baris = 1 JSON)
  return vals
    .map(function(r) { try { return JSON.parse(r[2]); } catch (e) { return null; } })
    .filter(function(x) { return x !== null; });
}

function bumpVersion() {
  const now = Date.now().toString();
  const iso = new Date().toISOString();
  const props = PropertiesService.getScriptProperties();
  props.setProperty('bundle_version', now);
  props.setProperty('bundle_updated_at', iso);
  return { version: now, updated_at: iso };
}

function getVersionInfo() {
  const props = PropertiesService.getScriptProperties();
  return {
    version: props.getProperty('bundle_version') || '0',
    updated_at: props.getProperty('bundle_updated_at') || ''
  };
}

function readAllBundle() {
  const catRaw = readChunkedList(SHEETS.CATEGORIES);
  const categories = catRaw.length
    ? catRaw.map(function(c) { return (c && typeof c === 'object') ? (c.name || c.id || '') : String(c || ''); }).filter(Boolean)
    : [];
  const v = getVersionInfo();
  return {
    version: v.version,
    updated_at: v.updated_at,
    settings: readChunkedObject(SHEETS.SETTINGS, {}),
    announcements: readChunkedList(SHEETS.ANNOUNCEMENTS),
    teachers: readChunkedList(SHEETS.TEACHERS),
    registrations: readChunkedList(SHEETS.REGISTRATIONS),
    admin_users: readChunkedList(SHEETS.ADMIN_USERS),
    prestasi_records: readChunkedList(SHEETS.PRESTASI),
    prestasi_categories: categories,
    alumni: readChunkedList(SHEETS.ALUMNI),
    kegiatan_regs: readChunkedList(SHEETS.KEGIATAN),
    kegiatan_schema: readChunkedList(SHEETS.KEGIATAN_SCHEMA),
    siswa: readChunkedList(SHEETS.SISWA),
    siswa_absensi: readChunkedList(SHEETS.SISWA_ABSENSI)
  };
}

function saveAllBundle(b) {
  if (!b || typeof b !== 'object') return getVersionInfo();
  if (b.settings && typeof b.settings === 'object' && Object.keys(b.settings).length > 0) {
    writeChunkedObject(SHEETS.SETTINGS, 'settings', b.settings);
  }
  if (Array.isArray(b.announcements)) writeChunkedList(SHEETS.ANNOUNCEMENTS, b.announcements);
  if (Array.isArray(b.teachers)) writeChunkedList(SHEETS.TEACHERS, b.teachers);
  if (Array.isArray(b.registrations)) writeChunkedList(SHEETS.REGISTRATIONS, b.registrations);
  if (Array.isArray(b.admin_users)) writeChunkedList(SHEETS.ADMIN_USERS, b.admin_users);
  if (Array.isArray(b.prestasi_records)) writeChunkedList(SHEETS.PRESTASI, b.prestasi_records);
  if (Array.isArray(b.prestasi_categories)) writeChunkedList(SHEETS.CATEGORIES, b.prestasi_categories);
  if (Array.isArray(b.alumni)) writeChunkedList(SHEETS.ALUMNI, b.alumni);
  if (Array.isArray(b.kegiatan_regs)) writeChunkedList(SHEETS.KEGIATAN, b.kegiatan_regs);
  if (Array.isArray(b.kegiatan_schema)) writeChunkedList(SHEETS.KEGIATAN_SCHEMA, b.kegiatan_schema);
  if (Array.isArray(b.siswa)) writeChunkedList(SHEETS.SISWA, b.siswa);
  if (Array.isArray(b.siswa_absensi)) writeChunkedList(SHEETS.SISWA_ABSENSI, b.siswa_absensi);
  return bumpVersion();
}

function saveSnapshotInternal(label, bundleObj) {
  const sh = getSheet(SHEETS.SNAPSHOTS, ['id', 'label', 'created_at', 'payload_json']);
  const id = 'snap-' + Date.now();
  const created = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
  // Simpan ringkasan snapshot ringan agar tidak melebihi batas sel 50.000 karakter
  const raw = JSON.stringify(bundleObj || {});
  const payload = raw.length <= CHUNK_SIZE
    ? raw
    : JSON.stringify({ _note: 'Data besar (tersimpan penuh di tab terpisah)', version: (bundleObj && bundleObj.version) || '', school_name: (bundleObj && bundleObj.settings && bundleObj.settings.school_name) || '' });
  sh.appendRow([id, label || 'Backup Otomatis', created, payload]);
  // Simpan maksimal 30 baris snapshot terakhir agar sheet tetap cepat
  const last = sh.getLastRow();
  if (last > 31) {
    sh.deleteRows(2, last - 31);
  }
  return { id: id, label: label || 'Backup Otomatis', created_at: created };
}

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'ping';
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (action === 'ping') {
    const v = getVersionInfo();
    return jsonOut({
      ok: true,
      message: 'Apps Script Madrasah Terpadu Aktif (Auto-Sync Chunked)',
      version: v.version,
      updated_at: v.updated_at,
      sheet_url: ss.getUrl(),
      server_time: new Date().toISOString()
    });
  }
  if (action === 'getVersion') {
    const v = getVersionInfo();
    return jsonOut({ ok: true, version: v.version, updated_at: v.updated_at });
  }
  if (action === 'loadAll') {
    const bundle = readAllBundle();
    return jsonOut({ ok: true, version: bundle.version, updated_at: bundle.updated_at, bundle: bundle });
  }
  if (action === 'listSnapshots') {
    const sh = getSheet(SHEETS.SNAPSHOTS, ['id', 'label', 'created_at', 'payload_json']);
    const last = sh.getLastRow();
    const list = [];
    if (last >= 2) {
      const vals = sh.getRange(2, 1, last - 1, 3).getValues();
      for (let i = vals.length - 1; i >= 0; i--) {
        list.push({ id: vals[i][0], label: vals[i][1], created_at: vals[i][2] });
      }
    }
    return jsonOut({ ok: true, snapshots: list.slice(0, 20) });
  }
  return jsonOut({ ok: false, error: 'Action tidak dikenal: ' + action });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action || '';

    if (action === 'saveAll') {
      const b = body.bundle || {};
      const v = saveAllBundle(b);
      const snap = saveSnapshotInternal(body.snapshot_label || 'Sinkronisasi Otomatis', b);
      return jsonOut({
        ok: true,
        version: v.version,
        updated_at: v.updated_at,
        snapshot: snap,
        message: 'Semua perubahan (nama, foto, gambar, dan data) tersimpan & siap tampil otomatis di semua perangkat.'
      });
    }

    if (action === 'createSnapshot') {
      const snap = saveSnapshotInternal(body.label || 'Snapshot Manual', readAllBundle());
      return jsonOut({ ok: true, snapshot: snap });
    }

    if (action === 'restoreSnapshot') {
      const sh = getSheet(SHEETS.SNAPSHOTS, ['id', 'label', 'created_at', 'payload_json']);
      const last = sh.getLastRow();
      if (last < 2) return jsonOut({ ok: false, error: 'Belum ada snapshot.' });
      const vals = sh.getRange(2, 1, last - 1, 4).getValues();
      for (let i = 0; i < vals.length; i++) {
        if (String(vals[i][0]) === String(body.snapshot_id)) {
          const b = JSON.parse(vals[i][3]);
          if (b && b._note) return jsonOut({ ok: false, error: 'Snapshot ini hanya ringkasan. Gunakan data aktif di tab Sheet.' });
          const v = saveAllBundle(b);
          return jsonOut({ ok: true, version: v.version, updated_at: v.updated_at, bundle: b });
        }
      }
      return jsonOut({ ok: false, error: 'Snapshot tidak ditemukan.' });
    }

    return jsonOut({ ok: false, error: 'Action POST tidak dikenal: ' + action });
  } catch (err) {
    return jsonOut({ ok: false, error: err.message });
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}
