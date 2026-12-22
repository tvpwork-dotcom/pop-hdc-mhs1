/**
 * หลังบ้านประชากรเป้าหมาย จ.แม่ฮ่องสอน
 * Script Properties: SPREADSHEET_ID, ADMIN_EMAILS (ระบบตั้งให้), GITHUB_TOKEN, GITHUB_REPO, GITHUB_BRANCH, GITHUB_PATH
 * ฟังก์ชันที่ลงท้าย _ เรียกจากหน้าเว็บไม่ได้ ทุก api* ตรวจสิทธิ์ผู้ดูแลก่อนเสมอ
 */
var APP_VERSION = '2.1.0';
var CHUNK = 45000;
var SEXCOL = ['Type1 ชาย','Type1 หญิง','Type3 ชาย','Type3 หญิง','ชาย','หญิง','ไม่ระบุเพศ'];
var TABS = {
  SNAP: ['ชุดข้อมูล', ['batch_id','period','data_date','total','created_at','created_by','status','published_at','chunk_no','chunk_total','json']],
  LOG: ['ประวัติ', ['เวลา','ผู้ใช้','การทำงาน','batch_id','ผลลัพธ์','ข้อความ']],
  POP: ['ประชากรรายอายุ', ['รอบข้อมูล','รหัสอำเภอ','อำเภอ','ตำบล','รหัสหน่วยบริการ','หน่วยบริการ','อายุ','Type1','Type3','รวม'].concat(SEXCOL)],
  AMP: ['สรุปรายอำเภอ', ['รอบข้อมูล','อำเภอ','Type1','Type3','รวม','0-5 ปี','6-14 ปี','15-34 ปี','35-59 ปี','60+ ปี','อายุ>120'].concat(SEXCOL)],
  UNIT: ['สรุปรายหน่วยบริการ', ['รอบข้อมูล','อำเภอ','รหัสหน่วยบริการ','หน่วยบริการ','Type1','Type3','รวม','0-5 ปี','6-14 ปี','15-34 ปี','35-59 ปี','60+ ปี','อายุ>120'].concat(SEXCOL)]
};

function doGet() {
  var email = email_();
  if (!isAdmin_(email)) return HtmlService.createHtmlOutput('<h3>ไม่มีสิทธิ์เข้าถึง</h3><p>บัญชีนี้ไม่อยู่ในรายชื่อผู้ดูแล</p>');
  return HtmlService.createTemplateFromFile('Admin').evaluate()
    .setTitle('ผู้ดูแล — ประชากรเป้าหมาย แม่ฮ่องสอน').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function include_(n) { return HtmlService.createHtmlOutputFromFile(n).getContent(); }

/* ---------- ติดตั้ง (รันจากตัวแก้ไขสคริปต์ 1 ครั้ง) ---------- */
function setupSystem() {
  var p = props_(), me = String(Session.getEffectiveUser().getEmail()).toLowerCase();
  if (email_() !== me) throw new Error('รันได้เฉพาะเจ้าของสคริปต์');
  var ss = p.getProperty('SPREADSHEET_ID') ? SpreadsheetApp.openById(p.getProperty('SPREADSHEET_ID')) : SpreadsheetApp.create('ประชากรเป้าหมาย_แม่ฮ่องสอน_DATA');
  p.setProperty('SPREADSHEET_ID', ss.getId());
  Object.keys(TABS).forEach(function (k) { tab_(k); });
  if (!p.getProperty('ADMIN_EMAILS')) p.setProperty('ADMIN_EMAILS', me);
  if (!p.getProperty('GITHUB_REPO')) p.setProperty('GITHUB_REPO', 'tvpwork-dotcom/pop-hdc-mhs1');
  if (!p.getProperty('GITHUB_BRANCH')) p.setProperty('GITHUB_BRANCH', 'main');
  if (!p.getProperty('GITHUB_PATH')) p.setProperty('GITHUB_PATH', 'docs/data/population.json');
  Logger.log('พร้อมใช้งาน: ' + ss.getUrl());
}

/* ---------- สิทธิ์และตัวช่วย ---------- */
function props_() { return PropertiesService.getScriptProperties(); }
function email_() { try { return String(Session.getActiveUser().getEmail() || '').toLowerCase(); } catch (e) { return ''; } }
function isAdmin_(e) { return !!e && String(props_().getProperty('ADMIN_EMAILS') || '').toLowerCase().split(/[,;\s]+/).indexOf(e) >= 0; }
function requireAdmin_() { var e = email_(); if (!isAdmin_(e)) throw new Error('ไม่มีสิทธิ์ผู้ดูแลระบบ'); return e; }
function ss_() { return SpreadsheetApp.openById(props_().getProperty('SPREADSHEET_ID')); }
function tab_(k) {
  var ss = ss_(), def = TABS[k], sh = ss.getSheetByName(def[0]);
  if (!sh) { sh = ss.insertSheet(def[0]); sh.getRange(1, 1, 1, def[1].length).setValues([def[1]]).setFontWeight('bold').setBackground('#2563EB').setFontColor('#ffffff'); sh.setFrozenRows(1); }
  return sh;
}
/** กันข้อความจากไฟล์ถูกตีความเป็นสูตร */
function safe_(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }
function now_() { return new Date().toISOString(); }
function log_(user, action, id, ok, msg) { tab_('LOG').appendRow([now_(), user, action, id, ok ? 'สำเร็จ' : 'ไม่สำเร็จ', safe_(msg)]); }
function rows_(k) { var sh = tab_(k), n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, TABS[k][1].length).getValues(); }
function locked_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, message: 'มีผู้ดูแลกำลังทำงานอยู่ กรุณาลองใหม่' };
  try { return fn(); } finally { lock.releaseLock(); }
}

/* ---------- ตรวจข้อมูลฝั่งเซิร์ฟเวอร์ ---------- */
/** ความกว้างของข้อมูลแต่ละอายุ: แยกเพศ [อายุ,t1ช,t1ญ,t1?,t3ช,t3ญ,t3?] หรือแบบเดิม [อายุ,t1,t3] */
function width_(d) { return d.sex ? 7 : 3; }
function validate_(d) {
  if (!d || !/^25\d\d-(0[1-9]|1[0-2])$/.test(d.period)) return 'รอบข้อมูลไม่ถูกต้อง';
  if (!/^\d{4}-\d\d-\d\d$/.test(d.data_date)) return 'วันที่ข้อมูลไม่ถูกต้อง';
  if (!Array.isArray(d.units) || !d.units.length || d.units.length > 1000) return 'รายการหน่วยบริการไม่ถูกต้อง';
  for (var i = 0; i < d.units.length; i++) {
    var u = d.units[i];
    if (!Array.isArray(u) || u.length !== 7 || !Array.isArray(u[6]) || u[6].length % width_(d)) return 'โครงสร้างหน่วยบริการแถว ' + (i + 1) + ' ไม่ถูกต้อง';
    for (var s = 0; s < 6; s++) if (typeof u[s] !== 'string' || u[s].length > 200) return 'ข้อความแถว ' + (i + 1) + ' ไม่ถูกต้อง';
    for (var j = 0; j < u[6].length; j++) { var v = u[6][j]; if (typeof v !== 'number' || v < 0 || v % 1) return 'ตัวเลขแถว ' + (i + 1) + ' ไม่ถูกต้อง'; }
  }
  return '';
}
function total_(d) { var t = 0, w = width_(d); d.units.forEach(function (u) { u[6].forEach(function (v, i) { if (i % w) t += v; }); }); return t; }

/* ---------- API ---------- */
function apiStatus() {
  var user = requireAdmin_();
  var snaps = rows_('SNAP').filter(function (r) { return r[8] === 1; }).map(function (r) {
    return { id: r[0], period: String(r[1]), data_date: String(r[2]), total: r[3], created_at: String(r[4]), by: r[5], status: r[6] };
  }).reverse().slice(0, 30);
  return { user: user, version: APP_VERSION, sheet_url: ss_().getUrl(), github: !!props_().getProperty('GITHUB_TOKEN'), repo: props_().getProperty('GITHUB_REPO'), snaps: snaps,
    log: rows_('LOG').slice(-20).reverse().map(function (r) { return r.map(String); }) };
}

/** รับชุดข้อมูลจากหน้า Admin เก็บเป็นชุดรอเผยแพร่ */
function apiStage(json) {
  var user = requireAdmin_();
  if (typeof json !== 'string' || json.length > 3000000) return { ok: false, message: 'ข้อมูลใหญ่เกินกำหนด' };
  var d = JSON.parse(json), err = validate_(d);
  if (err) { log_(user, 'IMPORT', '', false, err); return { ok: false, message: err }; }
  return locked_(function () {
    var id = 'B' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyMMddHHmmss') + '-' + Math.floor(Math.random() * 900 + 100);
    var n = Math.ceil(json.length / CHUNK), total = total_(d), at = now_(), out = [];
    for (var i = 0; i < n; i++) out.push([id, "'" + d.period, "'" + d.data_date, total, "'" + at, user, 'รอเผยแพร่', '', i + 1, n, json.substr(i * CHUNK, CHUNK)]);
    var sh = tab_('SNAP');
    sh.getRange(sh.getLastRow() + 1, 1, out.length, out[0].length).setValues(out);
    log_(user, 'IMPORT', id, true, 'นำเข้ารอบ ' + d.period + ' รวม ' + total + ' คน');
    return { ok: true, id: id, message: 'บันทึกชุดรอเผยแพร่ ' + id + ' แล้ว' };
  });
}
function load_(id) {
  var parts = rows_('SNAP').filter(function (r) { return r[0] === id; }).sort(function (a, b) { return a[8] - b[8]; });
  if (!parts.length || parts.length !== parts[0][9]) throw new Error('ไม่พบชุดข้อมูลหรือข้อมูลไม่ครบ');
  return JSON.parse(parts.map(function (r) { return r[10]; }).join(''));
}

/** เผยแพร่ (หรือย้อนกลับ) ชุดข้อมูล: เขียน GitHub ก่อน สำเร็จแล้วจึงอัปเดตชีต */
function apiPublish(id) {
  var user = requireAdmin_();
  return locked_(function () {
    var d = load_(String(id)), err = validate_(d);
    if (err) return { ok: false, message: err };
    var cur = githubGet_();
    if (!cur.ok) { log_(user, 'PUBLISH', id, false, cur.message); return { ok: false, message: cur.message }; }
    var periods = (cur.json ? cur.json.periods : []).filter(function (p) { return p.period !== d.period; });
    periods.push(d);
    periods.sort(function (a, b) { return a.period < b.period ? 1 : -1; });
    periods = periods.slice(0, 24);
    var put = githubPut_(JSON.stringify({ schema: 2, updated_at: now_(), periods: periods }), cur.sha, 'เผยแพร่ข้อมูลประชากร ' + d.period + ' (' + id + ')');
    if (!put.ok) { log_(user, 'PUBLISH', id, false, put.message); return { ok: false, message: put.message }; }
    writeTables_(periods);
    var sh = tab_('SNAP');
    rows_('SNAP').forEach(function (r, i) {
      if (r[0] === id) sh.getRange(i + 2, 7, 1, 2).setValues([['เผยแพร่อยู่', now_()]]);
      else if (String(r[1]) === d.period && r[6] === 'เผยแพร่อยู่') sh.getRange(i + 2, 7).setValue('ถูกแทนที่');
    });
    log_(user, 'PUBLISH', id, true, 'เผยแพร่รอบ ' + d.period);
    return { ok: true, message: 'เผยแพร่สำเร็จ หน้าเว็บจะอัปเดตภายใน 1–2 นาที' };
  });
}

function writeTables_(periods) {
  var pop = [], amp = {}, unit = [], G = [[0, 5], [6, 14], [15, 34], [35, 59], [60, 120], [121, 9999]];
  periods.forEach(function (p) {
    var w = width_(p), none = ['', '', '', '', '', '', ''];
    p.units.forEach(function (u) {
      var s = [0, 0, 0, 0, 0, 0, 0, 0, 0].concat(p.sex ? [0, 0, 0, 0, 0, 0, 0] : none);
      for (var i = 0; i < u[6].length; i += w) {
        var c = u[6].slice(i, i + w), age = c[0], a = p.sex ? c[1] + c[2] + c[3] : c[1], b = p.sex ? c[4] + c[5] + c[6] : c[2];
        var x = p.sex ? [c[1], c[2], c[4], c[5], c[1] + c[4], c[2] + c[5], c[3] + c[6]] : none;
        pop.push(["'" + p.period, u[0], safe_(u[1]), safe_(u[3]), u[4], safe_(u[5]), age, a, b, a + b].concat(x));
        if (p.sex) x.forEach(function (v, k) { s[9 + k] += v; });
        s[0] += a; s[1] += b; s[2] += a + b;
        G.forEach(function (g, k) { if (age >= g[0] && age <= g[1]) s[3 + k] += a + b; });
      }
      unit.push(["'" + p.period, safe_(u[1]), u[4], safe_(u[5])].concat(s));
      var key = p.period + '|' + u[1];
      if (!amp[key]) amp[key] = ["'" + p.period, safe_(u[1])].concat(s);
      else s.forEach(function (v, k) { if (v !== '') amp[key][2 + k] += v; });
    });
  });
  replace_('POP', pop); replace_('AMP', Object.keys(amp).map(function (k) { return amp[k]; })); replace_('UNIT', unit);
}
function replace_(k, data) {
  var sh = tab_(k), w = TABS[k][1].length;
  sh.getRange(1, 1, 1, w).setValues([TABS[k][1]]).setFontWeight('bold').setBackground('#2563EB').setFontColor('#ffffff');
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, w).clearContent();
  if (!data.length) return;
  if (sh.getMaxRows() < data.length + 1) sh.insertRowsAfter(sh.getMaxRows(), data.length + 1 - sh.getMaxRows());
  sh.getRange(2, 1, data.length, w).setValues(data);
}

/* ---------- GitHub Contents API ---------- */
function gh_(method, payload, accept) {
  var p = props_(), token = p.getProperty('GITHUB_TOKEN'), repo = p.getProperty('GITHUB_REPO');
  if (!token || !/^[\w.-]+\/[\w.-]+$/.test(repo || '')) return null;
  var url = 'https://api.github.com/repos/' + repo + '/contents/' + p.getProperty('GITHUB_PATH') + (method === 'get' ? '?ref=' + p.getProperty('GITHUB_BRANCH') : '');
  var opt = { method: method, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + token, Accept: accept || 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } };
  if (payload) { opt.contentType = 'application/json'; opt.payload = JSON.stringify(payload); }
  return UrlFetchApp.fetch(url, opt);
}
function githubGet_() {
  var r = gh_('get');
  if (!r) return { ok: false, message: 'ยังไม่ได้ตั้ง GITHUB_TOKEN ใน Script Properties' };
  if (r.getResponseCode() === 404) return { ok: true, json: null, sha: null };
  if (r.getResponseCode() !== 200) return { ok: false, message: 'อ่าน GitHub ไม่ได้ (HTTP ' + r.getResponseCode() + ')' };
  var sha = JSON.parse(r.getContentText()).sha;
  var raw = gh_('get', null, 'application/vnd.github.raw+json');
  if (raw.getResponseCode() !== 200) return { ok: false, message: 'อ่านข้อมูลเดิมไม่ได้' };
  return { ok: true, sha: sha, json: JSON.parse(raw.getContentText('UTF-8')) };
}
function githubPut_(content, sha, message) {
  var body = { message: message, content: Utilities.base64Encode(content, Utilities.Charset.UTF_8), branch: props_().getProperty('GITHUB_BRANCH') };
  if (sha) body.sha = sha;
  var r = gh_('put', body), c = r.getResponseCode();
  return c === 200 || c === 201 ? { ok: true } : { ok: false, message: 'เขียน GitHub ไม่สำเร็จ (HTTP ' + c + ')' };
}
