/**
 * =====================================================================
 * GOOGLE APPS SCRIPT — SINKRONISASI PENUH DATA ALUMNI
 * MI Tsamrotul Huda (Web ⇄ Google Sheet + 1 Folder Google Drive)
 * =====================================================================
 * Cara Pemasangan:
 * 1. Buka Google Sheets baru (misal: "Data Alumni MI Tsamrotul Huda").
 * 2. Klik menu: Ekstensi → Apps Script.
 * 3. Hapus kode bawaan, tempel seluruh script ini, lalu Simpan (Ctrl+S).
 * 4. Klik Terapkan (Deploy) → Deployment baru → Aplikasi Web.
 *    - Jalankan sebagai (Execute as): Saya (Me)
 *    - Yang memiliki akses (Who has access): Siapa saja (Anyone)
 * 5. Salin URL berakhiran /exec.
 * 6. Tempel di Admin/Super Admin → Pengaturan Apps Script →
 *    "5. Tautan Apps Script Khusus Alumni" → Simpan → Uji.
 * =====================================================================
 */

const SHEET_ALUMNI = 'Data_Alumni';
const FOLDER_DRIVE_NAME = 'Berkas_Alumni_MI_Tsamrotul_Huda';
const FOLDER_DRIVE_ID = '';

const ALUMNI_HEADERS = [
  'ID', 'Nama Lengkap Alumni', 'Tempat & Tanggal Lahir', 'Nama Orang Tua',
  'Tahun Lulus', 'Rencana Melanjutkan Ke', 'No. HP / WA (Privat)', 'Cita-Cita (Privat)',
  'Pesan (Privat)', 'Kesan (Privat)', 'Foto Alumni (URL)'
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

function getSingleAlumniFolder() {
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

function getOrCreateAlumniSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_ALUMNI);
  if (!sh) sh = ss.insertSheet(SHEET_ALUMNI);
  if (sh.getLastRow() === 0) {
    sh.appendRow(ALUMNI_HEADERS);
    sh.getRange(1, 1, 1, ALUMNI_HEADERS.length)
      .setBackground('#0284C7')
      .setFontColor('#FFFFFF')
      .setFontWeight('bold')
      .setVerticalAlignment('middle');
    sh.setFrozenRows(1);
  }
  return sh;
}

function readAllAlumni() {
  const sh = getOrCreateAlumniSheet();
  const last = sh.getLastRow();
  if (last < 2) return [];
  const vals = sh.getRange(2, 1, last - 1, ALUMNI_HEADERS.length).getValues();
  const forms = sh.getRange(2, 1, last - 1, ALUMNI_HEADERS.length).getFormulas();
  return vals
    .filter(function(r) { return String(r[1] || '').trim() !== ''; })
    .map(function(r, i) {
      const fotoUrl = extractUrl(r[10], forms[i][10]);
      return {
        id: String(r[0] || ('alm-sh-' + (i + 1) + '-' + Date.now())).trim(),
        nama: String(r[1] || '').trim(),
        ttl: String(r[2] || '').trim(),
        nama_ortu: String(r[3] || '').trim(),
        tahun_lulus: stripQuote(r[4]),
        melanjutkan: String(r[5] || '').trim(),
        no_hp: stripQuote(r[6]),
        cita_cita: String(r[7] || '').trim(),
        pesan: String(r[8] || '').trim(),
        kesan: String(r[9] || '').trim(),
        foto: fotoUrl,
        foto_url: fotoUrl
      };
    });
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'ping';
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const folder = getSingleAlumniFolder();

    if (action === 'ping') {
      return jsonOut({
        ok: true,
        service: 'Data Alumni MI Tsamrotul Huda',
        message: 'Apps Script Alumni aktif (1 folder terpusat).',
        sheet_name: ss.getName(),
        sheet_url: ss.getUrl(),
        folder_name: folder.getName(),
        folder_url: folder.getUrl(),
        server_time: new Date().toISOString()
      });
    }

    if (action === 'list_all') {
      const records = readAllAlumni();
      return jsonOut({
        ok: true,
        count: records.length,
        records: records,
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
    const folder = getSingleAlumniFolder();

    if (action === 'upload_file') {
      const tag = String(body.student_name || 'alumni').replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 30);
      const origName = String(body.file_name || 'foto.jpg');
      const mimeType = String(body.mime_type || 'image/jpeg');
      const base64Data = String(body.base64_data || '');
      if (!base64Data) return jsonOut({ ok: false, error: 'Base64 kosong.' });
      const blob = Utilities.newBlob(Utilities.base64Decode(base64Data), mimeType, tag + '_' + origName);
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

    if (action === 'sync_all_alumni') {
      const list = Array.isArray(body.records) ? body.records : [];
      const sh = getOrCreateAlumniSheet();
      sh.clearContents();
      sh.appendRow(ALUMNI_HEADERS);
      sh.getRange(1, 1, 1, ALUMNI_HEADERS.length).setBackground('#0284C7').setFontColor('#FFFFFF').setFontWeight('bold');
      if (list.length > 0) {
        const rows = list.map(function(a) {
          const fotoUrl = String(a.foto_url || (String(a.foto || '').indexOf('http') === 0 ? a.foto : '') || '').trim();
          const fotoCell = fotoUrl ? '=HYPERLINK("' + fotoUrl.replace(/"/g, '""') + '"' + (/^(id|in|de|fr|es|it|nl|pt|pl|ru|tr|vi)\b/i.test(String(ss.getSpreadsheetLocale() || 'id_ID')) ? ';' : ',') + '"Lihat Foto")' : '';
          return [
            String(a.id || ''),
            String(a.nama || ''),
            String(a.ttl || ''),
            String(a.nama_ortu || ''),
            asText(a.tahun_lulus),
            String(a.melanjutkan || ''),
            asText(a.no_hp),
            String(a.cita_cita || ''),
            String(a.pesan || ''),
            String(a.kesan || ''),
            fotoCell
          ];
        });
        sh.getRange(2, 1, rows.length, ALUMNI_HEADERS.length).setValues(rows);
      }
      return jsonOut({
        ok: true,
        saved_count: list.length,
        sheet_name: ss.getName(),
        sheet_url: ss.getUrl(),
        folder_name: folder.getName(),
        folder_url: folder.getUrl(),
        message: 'Berhasil menyimpan ' + list.length + ' data alumni ke Google Sheet.'
      });
    }

    return jsonOut({ ok: false, error: 'Action POST tidak dikenal: ' + action });
  } catch (err) {
    return jsonOut({ ok: false, error: err.message });
  }
}
