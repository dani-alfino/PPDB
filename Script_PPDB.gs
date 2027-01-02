/**
 * =====================================================================
 * GOOGLE APPS SCRIPT — SINKRONISASI PENUH PPDB (WEB ⇄ GOOGLE SHEET)
 * + SEMUA BERKAS (KK, AKTA, KTP, FOTO, IJAZAH) DALAM SATU FOLDER DRIVE
 * MI Tsamrotul Huda
 * =====================================================================
 * Cara Pemasangan:
 * 1. Buka Google Sheets baru (misal: "Data PPDB MI Tsamrotul Huda").
 * 2. Klik menu: Ekstensi → Apps Script.
 * 3. Hapus semua kode bawaan, lalu tempel (paste) seluruh script ini.
 * 4. (Opsional) Ubah FOLDER_DRIVE_NAME jika ingin nama folder lain,
 *    atau isi FOLDER_DRIVE_ID jika ingin memakai folder Drive tertentu.
 * 5. Klik tombol Simpan (Ctrl + S).
 * 6. Klik tombol Terapkan (Deploy) → Deployment baru (New deployment).
 *    (Jika sudah pernah deploy: Kelola deployment → Edit → Versi baru).
 * 7. Pilih jenis: Aplikasi Web (Web app).
 *    - Jalankan sebagai (Execute as): Saya (Me)
 *    - Yang memiliki akses (Who has access): Siapa saja (Anyone)
 * 8. Klik Terapkan → Izinkan akses (Authorize access).
 * 9. Salin URL Web App yang berakhir dengan /exec.
 * 10. Buka Admin Website Madrasah → Pengaturan Apps Script →
 *     tempel URL di "1. Tautan Apps Script Khusus PPDB" → Simpan PPDB → Uji.
 * =====================================================================
 */

const SHEET_NAME_PPDB = 'PPDB_Registrations';
const FOLDER_DRIVE_NAME = 'Berkas_PPDB_MI_Tsamrotul_Huda';
// Opsional: jika ingin memakai folder Google Drive yang sudah ada, masukkan ID foldernya di sini.
const FOLDER_DRIVE_ID = '';

const PPDB_HEADERS = [
  'Timestamp',
  'No. Registrasi',
  'Kode Akses',
  'Status',
  'Catatan Panitia',
  'Program Kelas',
  'Nama Lengkap Siswa',
  'NIK Siswa',
  'NISN',
  'Tempat Lahir',
  'Tanggal Lahir',
  'Jenis Kelamin',
  'Agama',
  'Alamat',
  'RT/RW',
  'Desa/Kelurahan',
  'Kecamatan',
  'Kab./Kota',
  'Provinsi',
  'Kode Pos',
  'Nama Ayah',
  'NIK Ayah',
  'Pendidikan Ayah',
  'Pekerjaan Ayah',
  'No. HP/WA Ayah',
  'Nama Ibu',
  'NIK Ibu',
  'Pendidikan Ibu',
  'Pekerjaan Ibu',
  'No. HP/WA Ibu',
  'Nama Wali',
  'Hubungan Wali',
  'No. HP/WA Wali',
  'Asal Sekolah (TK/RA/PAUD)',
  'NPSN Sekolah Asal',
  'Alamat Sekolah Asal',
  'Tahun Lulus',
  'Catatan Pendidikan',
  'Akta Kelahiran (URL)',
  'Kartu Keluarga (URL)',
  'KTP Ayah (URL)',
  'KTP Ibu (URL)',
  'Pas Foto (URL)',
  'Ijazah/SKL TK (URL)'
];

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function asText(v) {
  const s = (v === undefined || v === null) ? '' : String(v).trim();
  return s ? "'" + s : '';
}

function getFormulaSeparator_() {
  try {
    const loc = String(SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetLocale() || 'id_ID').toLowerCase();
    // Lokal Indonesia & Eropa memakai titik koma (;) sebagai pemisah argumen rumus
    if (/^(id|in|de|fr|es|it|nl|pt|pl|ru|tr|vi|cs|da|fi|hu|nb|no|ro|sk|sl|sv|uk)\b/.test(loc)) {
      return ';';
    }
    return ',';
  } catch (e) {
    return ';';
  }
}

function asHyperlink(v, label) {
  const s = (v === undefined || v === null) ? '' : String(v).trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) {
    const sep = getFormulaSeparator_();
    return '=HYPERLINK("' + s.replace(/"/g, '""') + '"' + sep + '"' + String(label || 'Buka Berkas').replace(/"/g, '""') + '")';
  }
  return s;
}

function extractUrlFromCell(val, formula) {
  const f = String(formula || '').trim();
  const m = f.match(/HYPERLINK\("([^"]+)"/i);
  if (m && m[1]) return m[1];
  const s = String(val || '').trim();
  return /^https?:\/\//i.test(s) ? s : '';
}

function stripQuote(v) {
  const s = (v === undefined || v === null) ? '' : String(v).trim();
  return s.replace(/^'/, '');
}

function getSinglePpdbFolder() {
  if (FOLDER_DRIVE_ID && FOLDER_DRIVE_ID.trim() !== '') {
    try {
      return DriveApp.getFolderById(FOLDER_DRIVE_ID.trim());
    } catch (e) {
      // Fallback ke nama folder jika ID tidak valid
    }
  }
  const root = DriveApp.getRootFolder();
  const iter = root.getFoldersByName(FOLDER_DRIVE_NAME);
  if (iter.hasNext()) return iter.next();
  const created = root.createFolder(FOLDER_DRIVE_NAME);
  try {
    created.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {}
  return created;
}

function getOrCreatePpdbSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME_PPDB);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME_PPDB);
  }
  if (sh.getLastRow() === 0) {
    sh.appendRow(PPDB_HEADERS);
    stylePpdbHeader(sh);
  }
  return sh;
}

function stylePpdbHeader(sh) {
  const headerRange = sh.getRange(1, 1, 1, PPDB_HEADERS.length);
  headerRange.setBackground('#174C3C')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setVerticalAlignment('middle');
  sh.setFrozenRows(1);
}

function buildRowFromRecord(d, timestamp) {
  return [
    timestamp || Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss'),
    String(d.registration_no || ''),
    String(d.access_code || ''),
    String(d.status || 'Menunggu Verifikasi'),
    String(d.admin_note || ''),
    String(d.program_class || ''),
    String(d.student_name || ''),
    asText(d.student_nik),
    asText(d.student_nisn),
    String(d.birth_place || ''),
    String(d.birth_date || ''),
    String(d.gender || ''),
    String(d.religion || 'Islam'),
    String(d.address || ''),
    String(d.rt_rw || ''),
    String(d.village || ''),
    String(d.district || ''),
    String(d.city || ''),
    String(d.province || ''),
    asText(d.postal_code),
    String(d.father_name || ''),
    asText(d.father_nik),
    String(d.father_education || ''),
    String(d.father_job || ''),
    asText(d.father_phone),
    String(d.mother_name || ''),
    asText(d.mother_nik),
    String(d.mother_education || ''),
    String(d.mother_job || ''),
    asText(d.mother_phone),
    String(d.guardian_name || ''),
    String(d.guardian_relation || ''),
    asText(d.guardian_phone),
    String(d.origin_school || ''),
    asText(d.origin_npsn),
    String(d.origin_address || ''),
    asText(d.graduation_year),
    String(d.education_notes || ''),
    asHyperlink(d.doc_akta_url, 'Buka Akta Kelahiran'),
    asHyperlink(d.doc_kk_url, 'Buka Kartu Keluarga'),
    asHyperlink(d.doc_ktp_ayah_url, 'Buka KTP Ayah'),
    asHyperlink(d.doc_ktp_ibu_url, 'Buka KTP Ibu'),
    asHyperlink(d.doc_pas_foto_url, 'Buka Pas Foto'),
    asHyperlink(d.doc_ijazah_tk_url, 'Buka Ijazah/SKL TK')
  ];
}

function rowToRecordObj(r, idx, fRow) {
  const ts = r[0] ? String(r[0]) : '';
  const docs = [];
  const forms = Array.isArray(fRow) ? fRow : [];
  const docDefs = [
    ['akta', 'Akta Kelahiran', r[38], forms[38]],
    ['kk', 'Kartu Keluarga', r[39], forms[39]],
    ['ktp_ayah', 'KTP Ayah', r[40], forms[40]],
    ['ktp_ibu', 'KTP Ibu', r[41], forms[41]],
    ['pas_foto', 'Pas Foto Calon Siswa', r[42], forms[42]],
    ['ijazah_tk', 'Ijazah/SKL TK/RA', r[43], forms[43]]
  ];
  docDefs.forEach(function(def) {
    const rawUrl = extractUrlFromCell(def[2], def[3]);
    const val = rawUrl || String(def[2] || '').trim();
    if (!val) return;
    const isUrl = !!rawUrl;
    docs.push({
      doc_type: def[0],
      label: def[1],
      original_name: isUrl ? (def[1] + ' (Google Drive)') : val.replace(/^Lokal:\s*/i, ''),
      stored_name: (r[1] || 'PPDB') + '_' + def[0],
      mime_type: '',
      file_size: 0,
      data_url: '',
      drive_url: isUrl ? val : '',
      drive_file_id: ''
    });
  });

  return {
    id: 'sh-' + (r[1] || idx) + '-' + idx,
    registration_no: String(r[1] || '').trim(),
    access_code: String(r[2] || '').trim(),
    status: String(r[3] || 'Menunggu Verifikasi').trim(),
    admin_note: String(r[4] || '').trim(),
    created_at: ts,
    updated_at: ts,
    data: {
      program_class: String(r[5] || 'Kelas Reguler'),
      student_name: String(r[6] || ''),
      student_nik: stripQuote(r[7]),
      student_nisn: stripQuote(r[8]),
      birth_place: String(r[9] || ''),
      birth_date: String(r[10] || ''),
      gender: String(r[11] || ''),
      religion: String(r[12] || 'Islam'),
      address: String(r[13] || ''),
      rt_rw: String(r[14] || ''),
      village: String(r[15] || ''),
      district: String(r[16] || ''),
      city: String(r[17] || ''),
      province: String(r[18] || ''),
      postal_code: stripQuote(r[19]),
      father_name: String(r[20] || ''),
      father_nik: stripQuote(r[21]),
      father_education: String(r[22] || ''),
      father_job: String(r[23] || ''),
      father_phone: stripQuote(r[24]),
      mother_name: String(r[25] || ''),
      mother_nik: stripQuote(r[26]),
      mother_education: String(r[27] || ''),
      mother_job: String(r[28] || ''),
      mother_phone: stripQuote(r[29]),
      guardian_name: String(r[30] || ''),
      guardian_relation: String(r[31] || ''),
      guardian_phone: stripQuote(r[32]),
      origin_school: String(r[33] || ''),
      origin_npsn: stripQuote(r[34]),
      origin_address: String(r[35] || ''),
      graduation_year: stripQuote(r[36]),
      education_notes: String(r[37] || '')
    },
    documents: docs
  };
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'ping';

    if (action === 'ping') {
      const folder = getSinglePpdbFolder();
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      return jsonOut({
        ok: true,
        service: 'PPDB MI Tsamrotul Huda',
        message: 'Apps Script PPDB aktif (1 folder terpusat).',
        sheet_name: ss.getName(),
        sheet_url: ss.getUrl(),
        folder_name: folder.getName(),
        folder_url: folder.getUrl(),
        server_time: new Date().toISOString()
      });
    }

    if (action === 'list_registrations') {
      const sh = getOrCreatePpdbSheet();
      const folder = getSinglePpdbFolder();
      const last = sh.getLastRow();
      if (last < 2) {
        const ssEmpty = SpreadsheetApp.getActiveSpreadsheet(); return jsonOut({ ok: true, count: 0, records: [], rows: [], sheet_url: ssEmpty.getUrl(), sheet_name: ssEmpty.getName(), folder_url: folder.getUrl(), folder_name: folder.getName() });
      }
      const rng = sh.getRange(2, 1, last - 1, PPDB_HEADERS.length);
      const vals = rng.getValues();
      const formulas = rng.getFormulas();
      const records = [];
      for (let i = 0; i < vals.length; i++) {
        if (String(vals[i][1] || '').trim() !== '' || String(vals[i][6] || '').trim() !== '') {
          records.push(rowToRecordObj(vals[i], i, formulas[i]));
        }
      }

      const ssList = SpreadsheetApp.getActiveSpreadsheet();
      return jsonOut({
        ok: true,
        count: records.length,
        records: records,
        sheet_name: ssList.getName(),
        sheet_url: ssList.getUrl(),
        folder_name: folder.getName(),
        folder_url: folder.getUrl()
      });
    }

    return jsonOut({ ok: false, error: 'Action GET tidak dikenal: ' + action });
  } catch (err) {
    return jsonOut({ ok: false, error: err.message });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);
    const action = body.action || '';

    // 1. Upload SEMUA berkas (KK, Akta, KTP, Pas Foto, Ijazah) LANGSUNG KE DALAM SATU FOLDER
    if (action === 'upload_file') {
      const regNo = String(body.registration_no || 'UMUM').replace(/[^a-zA-Z0-9_-]/g, '_');
      const docType = String(body.doc_type || 'dokumen').replace(/[^a-zA-Z0-9_-]/g, '_');
      const studentTag = String(body.student_name || '').trim().replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30);
      const origName = String(body.file_name || (docType + '.jpg'));
      const mimeType = String(body.mime_type || 'application/octet-stream');
      const base64Data = String(body.base64_data || '');

      if (!base64Data) {
        return jsonOut({ ok: false, error: 'Data file base64 kosong.' });
      }

      // SATU folder terpusat tanpa subfolder per siswa
      const singleFolder = getSinglePpdbFolder();

      const bytes = Utilities.base64Decode(base64Data);
      const storedName = regNo + (studentTag ? '_' + studentTag : '') + '_' + docType + '_' + origName;
      const blob = Utilities.newBlob(bytes, mimeType, storedName);
      const file = singleFolder.createFile(blob);

      try {
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      } catch (shareErr) {}

      return jsonOut({
        ok: true,
        drive_file_id: file.getId(),
        storage_url: file.getUrl(),
        folder_url: singleFolder.getUrl(),
        folder_name: singleFolder.getName(),
        file_name: storedName
      });
    }

    // 2. Simpan / perbarui 1 baris data pendaftar PPDB baru
    if (action === 'log_registration') {
      const d = body.data || {};
      const sh = getOrCreatePpdbSheet();
      const timestamp = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
      const row = buildRowFromRecord(d, timestamp);
      sh.appendRow(row);
      return jsonOut({
        ok: true,
        message: 'Data pendaftar PPDB berhasil disimpan ke Google Sheets.',
        registration_no: String(d.registration_no || '')
      });
    }

    // 3. Sinkronisasi / Tarik SEMUA data pendaftar dari Web → Google Sheet (termasuk semua link dokumen)
    if (action === 'sync_all_registrations') {
      const list = Array.isArray(body.records) ? body.records : [];
      const sh = getOrCreatePpdbSheet();
      const folder = getSinglePpdbFolder();

      sh.clearContents();
      sh.appendRow(PPDB_HEADERS);
      stylePpdbHeader(sh);

      const nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
      const rows = list.map(function(item) {
        const d = item.data || item;
        const merged = {};
        for (const k in d) merged[k] = d[k];
        merged.registration_no = item.registration_no || d.registration_no || '';
        merged.access_code = item.access_code || d.access_code || '';
        merged.status = item.status || d.status || 'Menunggu Verifikasi';
        merged.admin_note = item.admin_note || d.admin_note || '';
        if (Array.isArray(item.documents)) {
          item.documents.forEach(function(doc) {
            if (doc && doc.doc_type) {
              merged['doc_' + doc.doc_type + '_url'] = doc.drive_url || (doc.original_name ? 'Lokal: ' + doc.original_name : '');
            }
          });
        }
        return buildRowFromRecord(merged, item.created_at || nowStr);
      });

      if (rows.length > 0) {
        sh.getRange(2, 1, rows.length, PPDB_HEADERS.length).setValues(rows);
      }

      const ssSync = SpreadsheetApp.getActiveSpreadsheet();
      return jsonOut({
        ok: true,
        saved_count: rows.length,
        sheet_name: ssSync.getName(),
        sheet_url: ssSync.getUrl(),
        folder_name: folder.getName(),
        folder_url: folder.getUrl(),
        message: 'Berhasil menyimpan ' + rows.length + ' data pendaftar PPDB ke Google Sheet.'
      });
    }

    // 4. Perbarui status pendaftar berdasarkan No. Registrasi
    if (action === 'update_status') {
      const regNo = String(body.registration_no || '').trim();
      const newStatus = String(body.status || '').trim();
      const note = body.admin_note !== undefined ? String(body.admin_note) : null;
      if (!regNo || !newStatus) {
        return jsonOut({ ok: false, error: 'registration_no dan status wajib diisi.' });
      }
      const sh = getOrCreatePpdbSheet();
      const last = sh.getLastRow();
      if (last >= 2) {
        const regVals = sh.getRange(2, 2, last - 1, 1).getValues();
        for (let i = 0; i < regVals.length; i++) {
          if (String(regVals[i][0]).trim() === regNo) {
            sh.getRange(i + 2, 4).setValue(newStatus);
            if (note !== null) sh.getRange(i + 2, 5).setValue(note);
            return jsonOut({ ok: true, updated: true, registration_no: regNo, status: newStatus });
          }
        }
      }
      return jsonOut({ ok: false, error: 'No. Registrasi tidak ditemukan: ' + regNo });
    }

    return jsonOut({ ok: false, error: 'Action POST tidak dikenal: ' + action });
  } catch (err) {
    return jsonOut({ ok: false, error: err.message });
  }
}
