/**
 * =====================================================================
 * GOOGLE APPS SCRIPT — SINKRONISASI DAFTAR SISWA & ABSENSI MASUK
 * MI Tsamrotul Huda (Web ⇄ Google Sheet + 1 Folder Google Drive)
 * =====================================================================
 * Cara Pemasangan:
 * 1. Buka Google Sheets baru (misal: "Data Siswa & Absensi MI Tsamrotul Huda").
 * 2. Klik menu: Ekstensi → Apps Script.
 * 3. Hapus kode bawaan, tempel seluruh script ini, lalu Simpan (Ctrl+S).
 * 4. Klik Terapkan (Deploy) → Deployment baru → Aplikasi Web.
 *    - Jalankan sebagai (Execute as): Saya (Me)
 *    - Yang memiliki akses (Who has access): Siapa saja (Anyone)
 * 5. Salin URL berakhiran /exec.
 * 6. Tempel di Admin/Super Admin → Pengaturan Apps Script →
 *    "4. Tautan Apps Script Khusus Siswa & Absensi" → Simpan → Uji.
 *
 * Tips Upload Siswa lewat Google Sheet:
 * - Isi baris baru langsung di tab "Daftar_Siswa" (minimal: NISN, Kode Barcode, Nama Siswa, Kelas).
 * - Lalu di website klik "Pulihkan Sheet → Web" atau "Tarik dari Sheet".
 * =====================================================================
 */

const SHEET_SISWA = 'Daftar_Siswa';
const SHEET_ABSENSI = 'Absensi_Masuk';
const FOLDER_DRIVE_NAME = 'Berkas_Siswa_MI_Tsamrotul_Huda';
const FOLDER_DRIVE_ID = '';

const SISWA_HEADERS = [
  'ID', 'NISN', 'Kode Barcode', 'Nama Lengkap Siswa', 'Kelas',
  'Jenis Kelamin', 'Nama Orang Tua / Wali', 'No. WA Wali', 'Alamat', 'Foto (URL)'
];

const ABSENSI_HEADERS = [
  'ID Absensi', 'Tanggal', 'Jam Masuk', 'Status', 'Metode',
  'ID Siswa', 'Kode Barcode', 'Nama Siswa', 'Kelas'
];

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function asText(v) {
  const s = (v === undefined || v === null) ? '' : String(v).trim();
  return s ? "'" + s : '';
}

function stripQuote(v) {
  const s = (v === undefined || v === null) ? '' : String(v).trim();
  return s.replace(/^'/, '');
}

function extractUrl(val, formula) {
  const f = String(formula || '').trim();
  const m = f.match(/HYPERLINK\("([^"]+)"/i);
  if (m && m[1]) return m[1];
  const s = String(val || '').trim();
  return /^https?:\/\//i.test(s) ? s : '';
}

function getSingleSiswaFolder() {
  if (FOLDER_DRIVE_ID && FOLDER_DRIVE_ID.trim()) {
    try { return DriveApp.getFolderById(FOLDER_DRIVE_ID.trim()); } catch (e) {}
  }
  const root = DriveApp.getRootFolder();
  const it = root.getFoldersByName(FOLDER_DRIVE_NAME);
  if (it.hasNext()) return it.next();
  const created = root.createFolder(FOLDER_DRIVE_NAME);
  try { created.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  return created;
}

function getOrCreateSheet(name, headers, bg) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.appendRow(headers);
    sh.getRange(1, 1, 1, headers.length)
      .setBackground(bg || '#0F766E')
      .setFontColor('#FFFFFF')
      .setFontWeight('bold')
      .setVerticalAlignment('middle');
    sh.setFrozenRows(1);
  }
  return sh;
}

function readAllSiswa() {
  const sh = getOrCreateSheet(SHEET_SISWA, SISWA_HEADERS, '#0F766E');
  const last = sh.getLastRow();
  if (last < 2) return [];
  const vals = sh.getRange(2, 1, last - 1, SISWA_HEADERS.length).getValues();
  const forms = sh.getRange(2, 1, last - 1, SISWA_HEADERS.length).getFormulas();
  return vals
    .filter(function(r) { return String(r[3] || '').trim() !== '' || String(r[1] || '').trim() !== ''; })
    .map(function(r, i) {
      const fotoUrl = extractUrl(r[9], forms[i][9]);
      const nisn = stripQuote(r[1]);
      const barcode = stripQuote(r[2]) || nisn || ('MTH' + String(i + 1).padStart(4, '0'));
      return {
        id: String(r[0] || ('sw-sh-' + (i + 1) + '-' + Date.now())).trim(),
        nisn: nisn,
        kode_barcode: barcode,
        nama: String(r[3] || '').trim(),
        kelas: String(r[4] || '').trim(),
        jk: String(r[5] || 'Laki-laki').trim(),
        ortu: String(r[6] || '').trim(),
        wa_ortu: stripQuote(r[7]),
        alamat: String(r[8] || '').trim(),
        foto: fotoUrl,
        foto_url: fotoUrl
      };
    });
}

function readAllAbsensi() {
  const sh = getOrCreateSheet(SHEET_ABSENSI, ABSENSI_HEADERS, '#174C3C');
  const last = sh.getLastRow();
  if (last < 2) return [];
  const vals = sh.getRange(2, 1, last - 1, ABSENSI_HEADERS.length).getValues();
  return vals
    .filter(function(r) { return String(r[1] || '').trim() !== '' && String(r[5] || r[7] || '').trim() !== ''; })
    .map(function(r, i) {
      return {
        id: String(r[0] || ('abs-sh-' + i)).trim(),
        tanggal: String(r[1] || '').trim(),
        jam_masuk: String(r[2] || '').trim(),
        status: String(r[3] || 'Hadir').trim(),
        metode: String(r[4] || 'Sheet').trim(),
        siswa_id: String(r[5] || '').trim(),
        kode_barcode: stripQuote(r[6]),
        nama: String(r[7] || '').trim(),
        kelas: String(r[8] || '').trim()
      };
    });
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'ping';
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const folder = getSingleSiswaFolder();

    if (action === 'ping') {
      return jsonOut({
        ok: true,
        service: 'Daftar Siswa & Absensi MI Tsamrotul Huda',
        message: 'Apps Script Siswa & Absensi aktif.',
        sheet_name: ss.getName(),
        sheet_url: ss.getUrl(),
        folder_name: folder.getName(),
        folder_url: folder.getUrl(),
        server_time: new Date().toISOString()
      });
    }

    if (action === 'list_all') {
      const siswa = readAllSiswa();
      const absensi = readAllAbsensi();
      return jsonOut({
        ok: true,
        count_siswa: siswa.length,
        count_absensi: absensi.length,
        siswa: siswa,
        absensi: absensi,
        sheet_name: ss.getName(),
        sheet_url: ss.getUrl(),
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
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action || '';
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const folder = getSingleSiswaFolder();

    if (action === 'upload_file') {
      const studentTag = String(body.student_name || body.nisn || 'siswa').replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 30);
      const origName = String(body.file_name || 'foto.jpg');
      const mimeType = String(body.mime_type || 'image/jpeg');
      const base64Data = String(body.base64_data || '');
      if (!base64Data) return jsonOut({ ok: false, error: 'Base64 kosong.' });
      const blob = Utilities.newBlob(Utilities.base64Decode(base64Data), mimeType, studentTag + '_' + origName);
      const file = folder.createFile(blob);
      try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (err) {}
      return jsonOut({
        ok: true,
        drive_file_id: file.getId(),
        storage_url: file.getUrl(),
        sheet_url: ss.getUrl(),
        folder_url: folder.getUrl()
      });
    }

    if (action === 'sync_all_siswa') {
      const siswaList = Array.isArray(body.siswa) ? body.siswa : [];
      const absList = Array.isArray(body.absensi) ? body.absensi : [];

      const sh = getOrCreateSheet(SHEET_SISWA, SISWA_HEADERS, '#0F766E');
      sh.clearContents();
      sh.appendRow(SISWA_HEADERS);
      sh.getRange(1, 1, 1, SISWA_HEADERS.length).setBackground('#0F766E').setFontColor('#FFFFFF').setFontWeight('bold');
      if (siswaList.length > 0) {
        const rows = siswaList.map(function(s) {
          const fotoUrl = String(s.foto_url || (String(s.foto || '').indexOf('http') === 0 ? s.foto : '') || '').trim();
          const fotoCell = fotoUrl ? '=HYPERLINK("' + fotoUrl.replace(/"/g, '""') + '"' + (/^(id|in|de|fr|es|it|nl|pt|pl|ru|tr|vi)\b/i.test(String(ss.getSpreadsheetLocale() || 'id_ID')) ? ';' : ',') + '"Lihat Foto")' : '';
          return [
            String(s.id || ''),
            asText(s.nisn),
            asText(s.kode_barcode || s.nisn),
            String(s.nama || ''),
            String(s.kelas || ''),
            String(s.jk || ''),
            String(s.ortu || ''),
            asText(s.wa_ortu),
            String(s.alamat || ''),
            fotoCell
          ];
        });
        sh.getRange(2, 1, rows.length, SISWA_HEADERS.length).setValues(rows);
      }

      const shAbs = getOrCreateSheet(SHEET_ABSENSI, ABSENSI_HEADERS, '#174C3C');
      shAbs.clearContents();
      shAbs.appendRow(ABSENSI_HEADERS);
      shAbs.getRange(1, 1, 1, ABSENSI_HEADERS.length).setBackground('#174C3C').setFontColor('#FFFFFF').setFontWeight('bold');
      if (absList.length > 0) {
        const aRows = absList.map(function(a) {
          return [
            String(a.id || ''),
            asText(a.tanggal),
            asText(a.jam_masuk),
            String(a.status || 'Hadir'),
            String(a.metode || 'Scan Barcode'),
            String(a.siswa_id || ''),
            asText(a.kode_barcode),
            String(a.nama || ''),
            String(a.kelas || '')
          ];
        });
        shAbs.getRange(2, 1, aRows.length, ABSENSI_HEADERS.length).setValues(aRows);
      }

      return jsonOut({
        ok: true,
        saved_siswa: siswaList.length,
        saved_absensi: absList.length,
        sheet_name: ss.getName(),
        sheet_url: ss.getUrl(),
        folder_name: folder.getName(),
        folder_url: folder.getUrl(),
        message: 'Berhasil menyimpan ' + siswaList.length + ' siswa & ' + absList.length + ' absensi ke Google Sheet.'
      });
    }

    return jsonOut({ ok: false, error: 'Action POST tidak dikenal: ' + action });
  } catch (err) {
    return jsonOut({ ok: false, error: err.message });
  }
}
