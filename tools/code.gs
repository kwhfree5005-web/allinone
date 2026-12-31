/**
 * 생애길잡이 — 질문하기 · 커뮤니티 저장소 (4판: 바로 공개, 답글, 공감, 블라인드, 글쓰기 막기, 사진·PDF 첨부, 관리자용 조회수)
 * 구글 스프레드시트 > 확장 프로그램 > Apps Script 에 붙여 넣고 웹 앱으로 배포합니다.
 * 관리자 비밀번호: 프로젝트 설정 > 스크립트 속성에 ADMIN 이라는 이름으로 넣습니다. (이 파일에 적지 마세요)
 * 붙여 넣고 저장한 뒤 위쪽 함수 고르는 칸에서 setup을 골라 '실행'을 한 번 누르고 권한을 허용합니다. (첨부를 내 드라이브에 저장하는 권한)
 * 그다음에는 배포 > 배포 관리 > 연필 > 버전 '새 버전' > 배포 순서로 올려야 주소가 바뀌지 않습니다.
 * 전국판(v=2)에서 쓴 글과 댓글은 바로 공개되고, 부산판에서 쓴 글은 예전처럼 관리자가 확인한 뒤 공개됩니다.
 * 사진과 PDF는 내 드라이브의 '생애길잡이 첨부' 폴더에 나만 볼 수 있게 저장되고, 관리자가 공개한 것만 사이트에 보입니다.
 */
var COL = ['id','k','pid','cat','gu','nick','t','x','at','st','ans','ansAt','pub','key','rid','dev'];
var RX = ['h','t','c','s','w','k'];          /* 공감: 하트, 엄지척, 박수, 미소, 눈물, 확인 */
var RCOL = ['글', '누가', '공감', '언제'], BCOL = ['id', 'key', 'dev', 'nick', 'at', 'x'];
var VCOL = ['글', '조회수', '마지막'];
var FCOL = ['id', 'pid', 'kind', 'name', 'drive', 'size', 'at', 'st'], FMAX = { img: 3, pdf: 1 }, FSIZE = { img: 3e6, pdf: 10485760 };

/* 처음 한 번 실행: 첨부 폴더와 시트를 만들고 드라이브 권한을 받습니다 */
function setup() { folder_(); tabSheet_('첨부', FCOL); PropertiesService.getScriptProperties().setProperty('UP', '1'); Logger.log('준비가 끝났습니다. 이제 배포 > 배포 관리 > 연필 > 새 버전 > 배포를 누르세요.'); }

function doGet(e) {
  var v2 = e && e.parameter && e.parameter.v === '2';
  if (!v2) return out_({ ok: true, items: pub_(rows_()) });
  var a = rows_(), cnt = {};
  tab_('공감', RCOL).forEach(function (r) { var o = cnt[r[0]] = cnt[r[0]] || {}; o[r[2]] = (o[r[2]] || 0) + 1; });
  var fs = files_(function (f) { return f.st === 'ok'; });
  return out_({ ok: true, v: 2, vw: 1, up: up_(), items: pub_(a).map(function (o) { if (cnt[o.id]) o.rx = cnt[o.id]; if (fs[o.id]) o.fs = fs[o.id]; return o; }).concat(blind_(a)) });
}

function doPost(e) {
  var q;
  try { q = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, err: 'bad' }); }
  if (q && q.a === 'tr') { try { return out_(tr_(q)); } catch (err) { return out_({ ok: false, err: 'server' }); } }
  if (q && (q.a === 'file' || q.a === 'get')) { try { return out_(q.a === 'file' ? put_(q) : get_(q)); } catch (err) { return out_({ ok: false, err: 'server' }); } }
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return out_({ ok: false, err: 'busy' });
  try { return out_(run_(q)); }
  catch (err) { return out_({ ok: false, err: 'server' }); }
  finally { lock.releaseLock(); }
}

function run_(q) {
  if (q.a === 'mine') {
    var ks = (Array.isArray(q.keys) ? q.keys : []).filter(function (k) { return typeof k === 'string' && k.length >= 20; });
    var me = who_(q), rx = {};
    if (me) tab_('공감', RCOL).forEach(function (r) { if (r[1] === me) rx[r[0]] = r[2]; });
    var mf = files_();
    return { ok: true, items: rows_().filter(function (r) { return r.k !== 'r' && ks.indexOf(r.key) >= 0; }).map(strip_).map(function (o) { if (mf[o.id]) o.fs = mf[o.id]; return o; }), rx: rx, ban: banned_(ks, q.dev) };
  }
  if (q.a === 'rx') return react_(q);
  if (q.a === 'see') return see_(q);
  if (q.a === 'mydel') {
    var mk = (Array.isArray(q.keys) ? q.keys : []).filter(function (k) { return typeof k === 'string' && k.length >= 20; }), o = rows_().filter(function (r) { return r.id === String(q.id); })[0];
    if (!o || !/[pc]/.test(o.k) || mk.indexOf(o.key) < 0) return { ok: false, err: 'none' };
    remove_(o); return { ok: true };
  }
  if (q.a === 'add') return add_(q.item || {});
  if (/^(all|set|del|ban|unban|fset|fdel)$/.test(q.a)) {
    if (!admin_(q.pw)) return { ok: false, err: 'auth' };
    var bans = tab_('차단', BCOL);
    var af = q.a === 'all' ? files_() : null, vw = {};
    if (q.a === 'all') tab_('조회', VCOL).forEach(function (r) { vw[r[0]] = +r[1] || 0; });
    if (q.a === 'all') return { ok: true, items: rows_().map(function (r) { var o = strip_(r); if (af[r.id]) o.fs = af[r.id]; if (r.k === 'p') o.vw = vw[r.id] || 0; o.u = tag_(r.dev || r.key); o.bn = hit_(bans, [r.key], r.dev); return o; }),
      bans: bans.map(function (b) { return { id: b[0], u: tag_(b[2] || b[1]), nick: b[3], at: b[4], x: b[5] }; }) };
    if (q.a === 'unban') { drop_('차단', BCOL, function (b) { return b[0] === String(q.id); }); return { ok: true }; }
    if (q.a === 'fdel') { dropF_(function (f) { return f[0] === String(q.id); }); return { ok: true }; }
    if (q.a === 'fset') {
      var ft = tab_('첨부', FCOL), fi = -1;
      ft.forEach(function (f, j) { if (f[0] === String(q.id)) fi = j; });
      if (fi < 0 || !/^(ok|new)$/.test(q.st)) return { ok: false, err: 'none' };
      tabSheet_('첨부', FCOL).getRange(fi + 2, 8).setNumberFormat('@').setValue(q.st);
      return { ok: true };
    }
    var sh = sheet_(), all = rows_(), i = -1;
    for (var n = 0; n < all.length; n++) if (all[n].id === String(q.id)) i = n;
    if (i < 0) return { ok: false, err: 'none' };
    if (q.a === 'del') { remove_(all[i]); return { ok: true }; }
    if (q.a === 'ban') {
      var b = all[i];
      if (b.key.length < 20 && !b.dev) return { ok: false, err: 'none' };
      if (!hit_(bans, [b.key], b.dev)) push_('차단', BCOL, [Utilities.getUuid(), b.key, b.dev, b.nick, String(Date.now()), (b.t || b.x).slice(0, 80)]);
      return { ok: true };
    }
    var p = q.patch || {}, r = all[i];
    if (/^(new|ok|no)$/.test(p.st)) r.st = p.st;
    if (typeof p.ans === 'string') { r.ans = p.ans.slice(0, 5000); r.ansAt = String(Date.now()); }
    sh.getRange(i + 2, 1, 1, COL.length).setNumberFormat('@').setValues([line_(r)]);
    return { ok: true };
  }
  return { ok: false, err: 'bad' };
}

function add_(o) {
  var c = CacheService.getScriptCache(), n = +(c.get('n') || 0), v2 = o.v === 2;
  if (n >= (v2 ? 120 : 40)) return { ok: false, err: 'many' };
  var s = function (v, m) { return typeof v === 'string' ? v.trim().slice(0, m) : ''; };
  var r = { id: Utilities.getUuid(), k: s(o.k, 1), pid: s(o.pid, 40), cat: s(o.cat, 20), gu: s(o.gu, 20), nick: s(o.nick, 20) || '익명',
    t: s(o.t, 100), x: s(o.x, 3000), at: String(Date.now()), st: 'new', ans: '', ansAt: '', pub: o.pub ? '1' : '', key: s(o.key, 60), rid: '', dev: dev_(o.dev) };
  if (!/^[qpcr]$/.test(r.k) || !r.x || r.key.length < 20) return { ok: false, err: 'bad' };
  if (/[qp]/.test(r.k) && !r.t) return { ok: false, err: 'bad' };
  if (/\d{6}\s*-?\s*[1-8]\d{6}/.test(r.t + ' ' + r.x)) return { ok: false, err: 'id' };
  if (/[pc]/.test(r.k) && /01[016789][\s.-]?\d{3,4}[\s.-]?\d{4}/.test(r.t + ' ' + r.x)) return { ok: false, err: 'tel' };
  if (/[pc]/.test(r.k) && /관리자|운영자|admin/i.test(r.nick.replace(/\s/g, ''))) return { ok: false, err: 'nick' };
  if (r.k !== 'q' && banned_([r.key], r.dev)) return { ok: false, err: 'ban' };
  if (/[cr]/.test(r.k)) {
    var all = rows_(), par = all.filter(function (p) { return p.id === r.pid; })[0];
    if (!par || (r.k === 'c' && (par.k !== 'p' || par.st !== 'ok'))) return { ok: false, err: 'none' };
    if (r.k === 'c' && o.rid) {
      var up = all.filter(function (p) { return p.id === String(o.rid) && p.k === 'c' && p.pid === r.pid && p.st === 'ok'; })[0];
      if (!up) return { ok: false, err: 'none' };
      r.rid = up.rid || up.id;      /* 답글의 답글도 같은 묶음에 답니다 */
    }
  }
  var fk = 'u' + tag_(r.dev || r.key), fn = +(c.get(fk) || 0);
  if (v2 && fn >= 6) return { ok: false, err: 'fast' };
  c.put(fk, String(fn + 1), 120);
  if (v2 && /[pc]/.test(r.k)) r.st = 'ok';
  c.put('n', String(n + 1), 600);
  var sh = sheet_(), at = sh.getLastRow() + 1;
  sh.getRange(at, 1, 1, COL.length).setNumberFormat('@').setValues([line_(r)]);
  try {
    var to = Session.getEffectiveUser().getEmail(), kind = { q: '질문', p: '커뮤니티 글', c: r.rid ? '답글' : '댓글', r: '신고' }[r.k];
    if (to && MailApp.getRemainingDailyQuota() > (/[pc]/.test(r.k) ? 30 : 5)) MailApp.sendEmail(to, '[생애길잡이] 새 ' + kind + ' 알림', '사이트의 관리자 화면에서 확인해 주세요.');
  } catch (err) {}
  return { ok: true, item: strip_(r) };
}

function admin_(pw) {
  var real = PropertiesService.getScriptProperties().getProperty('ADMIN'), c = CacheService.getScriptCache(), n = +(c.get('f') || 0);
  if (!real || real.length < 8 || n >= 10) return false;
  if (typeof pw === 'string' && pw === real) return true;
  c.put('f', String(n + 1), 600);
  return false;
}

function pub_(a) { var live = {}; a.forEach(function (r) { if (r.k === 'p' && r.st === 'ok') live[r.id] = 1; }); return a.filter(function (r) { return r.st === 'ok' && (r.k !== 'c' || live[r.pid]) && (r.k === 'p' || r.k === 'c' || (r.k === 'q' && r.pub === '1' && r.ans)); }).map(strip_); }
/* 가린 글은 내용 없이 자리만 알려 줍니다 */
function blind_(a) { return a.filter(function (r) { return r.st === 'no' && /[pc]/.test(r.k); }).map(function (r) { return { id: r.id, k: r.k, pid: r.pid, rid: r.rid, at: r.at, cat: '', gu: '', nick: '', t: '', x: '', st: 'no', bl: 1 }; }); }
function dev_(v) { return typeof v === 'string' && /^[a-z0-9]{20,60}$/i.test(v) ? v : ''; }
function who_(q) { return dev_(q.dev) ? tag_(q.dev) : ''; }
function tag_(v) { return v ? Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(v)).slice(0, 8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('') : ''; }
function hit_(bans, ks, dev) { return bans.some(function (b) { return (b[1] && ks.indexOf(b[1]) >= 0) || (b[2] && b[2] === dev); }); }
function banned_(ks, dev) { return hit_(tab_('차단', BCOL), ks, dev_(dev)); }
/* 공감: 한 사람이 글이나 댓글마다 하나. 같은 것을 다시 누르면 지워집니다 */
function react_(q) {
  var me = who_(q), id = String(q.id || ''), e = String(q.e || '');
  if (!me || (e && RX.indexOf(e) < 0)) return { ok: false, err: 'bad' };
  if (banned_([String(q.key || '-')], q.dev)) return { ok: false, err: 'ban' };
  var c = CacheService.getScriptCache(), n = +(c.get('x' + me) || 0);
  if (n >= 60) return { ok: false, err: 'fast' };
  c.put('x' + me, String(n + 1), 300);
  if (!rows_().some(function (r) { return r.id === id && /[pc]/.test(r.k) && r.st === 'ok'; })) return { ok: false, err: 'none' };
  drop_('공감', RCOL, function (r) { return r[0] === id && r[1] === me; });
  if (e) push_('공감', RCOL, [id, me, e, String(Date.now())]);
  return { ok: true };
}
/* 조회수: 숫자만 더하고 누가 봤는지는 시트에 남기지 않습니다. 관리자에게만 보냅니다 */
function see_(q) {
  var me = who_(q), id = String(q.id || ''), c = CacheService.getScriptCache();
  if (!me) return { ok: false, err: 'bad' };
  var k = ('v' + me + id).slice(0, 200), n = +(c.get('w' + me) || 0);
  if (c.get(k)) return { ok: true };
  if (n >= 60) return { ok: false, err: 'fast' };
  if (!rows_().some(function (r) { return r.id === id && r.k === 'p' && r.st === 'ok'; })) return { ok: false, err: 'none' };
  c.put('w' + me, String(n + 1), 600); c.put(k, '1', 21600);
  var a = tab_('조회', VCOL), i = -1;
  a.forEach(function (r, j) { if (r[0] === id) i = j; });
  if (i < 0) push_('조회', VCOL, [id, '1', String(Date.now())]);
  else tabSheet_('조회', VCOL).getRange(i + 2, 1, 1, 3).setNumberFormat('@').setValues([[id, String((+a[i][1] || 0) + 1), String(Date.now())]]);
  return { ok: true };
}
/* 글을 지우면 그 글의 댓글과 공감도, 댓글을 지우면 그 공감도 지웁니다 */
function remove_(o) {
  var gone = {}; gone[o.id] = 1;
  if (o.k === 'p') rows_().forEach(function (r) { if (r.k === 'c' && r.pid === o.id) gone[r.id] = 1; });
  var sh = sheet_(), a = rows_();
  for (var i = a.length - 1; i >= 0; i--) if (gone[a[i].id]) sh.deleteRow(i + 2);
  drop_('공감', RCOL, function (r) { return gone[r[0]]; });
  drop_('조회', VCOL, function (r) { return gone[r[0]]; });
  dropF_(function (f) { return gone[f[1]]; });
}
/* ===== 첨부 ===== 드라이브에는 나만 볼 수 있게 두고, 사이트에는 이 코드가 허락된 것만 읽어 보냅니다 */
function up_() { return PropertiesService.getScriptProperties().getProperty('UP') === '1' ? 1 : 0; }
function folder_() {
  var pr = PropertiesService.getScriptProperties(), id = pr.getProperty('FOLDER');
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  var n = DriveApp.createFolder('생애길잡이 첨부');
  pr.setProperty('FOLDER', n.getId());
  return n;
}
function files_(ok) {
  var m = {};
  if (!up_()) return m;
  tab_('첨부', FCOL).forEach(function (f) { var o = { id: f[0], t: f[2], n: f[3], s: +f[5] || 0, st: f[7] }; if (!ok || ok(o)) (m[f[1]] = m[f[1]] || []).push(o); });
  return m;
}
function dropF_(f) {
  if (!up_()) return;
  tab_('첨부', FCOL).forEach(function (r) { if (f(r)) try { DriveApp.getFileById(r[4]).setTrashed(true); } catch (e) {} });
  drop_('첨부', FCOL, f);
}
function put_(q) {
  if (!up_()) return { ok: false, err: 'noup' };
  var kind = q.t === 'pdf' ? 'pdf' : q.t === 'img' ? 'img' : '', key = String(q.key || ''), dev = dev_(q.dev), c = CacheService.getScriptCache();
  if (!kind || key.length < 20 || typeof q.b !== 'string') return { ok: false, err: 'bad' };
  if (q.b.length > FSIZE[kind] * 1.4) return { ok: false, err: 'big' };
  if (banned_([key], dev)) return { ok: false, err: 'ban' };
  var room = function () {
    var p = rows_().filter(function (r) { return r.id === String(q.pid) && r.k === 'p' && r.key === key && r.st !== 'no'; })[0];
    if (!p) return 'none';
    return tab_('첨부', FCOL).filter(function (f) { return f[1] === p.id && f[2] === kind; }).length >= FMAX[kind] ? 'full' : '';
  }, no = room();
  if (no) return { ok: false, err: no };
  var fk = 'f' + tag_(dev || key), fn = +(c.get(fk) || 0), dk = 'fd' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd'), dn = +(c.get(dk) || 0);
  if (fn >= 12) return { ok: false, err: 'fast' };
  if (dn >= 200) return { ok: false, err: 'many' };
  var by = Utilities.base64Decode(q.b), h = function (i) { return by[i] & 255; };
  if (by.length > FSIZE[kind]) return { ok: false, err: 'big' };
  /* 이름이 아니라 실제 내용으로 종류를 확인합니다. 촬영 정보가 든 사진(FFE1)은 받지 않습니다 */
  if (kind === 'img' ? !(h(0) === 255 && h(1) === 216 && h(2) === 255 && h(3) !== 225) : !(h(0) === 37 && h(1) === 80 && h(2) === 68 && h(3) === 70)) return { ok: false, err: 'type' };
  c.put(fk, String(fn + 1), 3600); c.put(dk, String(dn + 1), 21600);
  var id = Utilities.getUuid(), name = kind === 'img' ? '사진.jpg' : (String(q.n || '').replace(/[\\\/:*?"<>|\u0000-\u001f]/g, ' ').trim().slice(0, 80) || '첨부.pdf');
  var file = folder_().createFile(Utilities.newBlob(by, kind === 'img' ? 'image/jpeg' : 'application/pdf', id + (kind === 'img' ? '.jpg' : '.pdf')));
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) { file.setTrashed(true); return { ok: false, err: 'busy' }; }
  try {
    no = room();
    if (no) { file.setTrashed(true); return { ok: false, err: no }; }
    push_('첨부', FCOL, [id, String(q.pid), kind, name, file.getId(), String(by.length), String(Date.now()), 'new']);
  } finally { lock.releaseLock(); }
  try {
    var to = Session.getEffectiveUser().getEmail();
    if (to && !c.get('fm' + q.pid) && MailApp.getRemainingDailyQuota() > 5) { c.put('fm' + q.pid, '1', 3600); MailApp.sendEmail(to, '[생애길잡이] 확인할 첨부가 있습니다', '사진이나 파일은 관리자가 공개해야 보입니다. 사이트의 관리자 화면에서 확인해 주세요.'); }
  } catch (err) {}
  return { ok: true };
}
/* 공개된 첨부는 누구나, 확인 전 첨부는 올린 사람과 관리자만 받습니다 */
function get_(q) {
  if (!up_()) return { ok: false, err: 'none' };
  var f = tab_('첨부', FCOL).filter(function (r) { return r[0] === String(q.id); })[0];
  if (!f) return { ok: false, err: 'none' };
  var p = rows_().filter(function (r) { return r.id === f[1]; })[0], ks = Array.isArray(q.keys) ? q.keys : [];
  if (!p) return { ok: false, err: 'none' };
  if (!(f[7] === 'ok' && p.st === 'ok') && !(p.key.length >= 20 && ks.indexOf(p.key) >= 0) && !(q.pw && admin_(q.pw))) return { ok: false, err: 'none' };
  return { ok: true, t: f[2], n: f[3], b: Utilities.base64Encode(DriveApp.getFileById(f[4]).getBlob().getBytes()) };
}
function tabSheet_(name, col) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1, 1, col.length).setValues([col]); sh.setFrozenRows(1); }
  return sh;
}
function tab_(name, col) { var sh = tabSheet_(name, col), n = sh.getLastRow() - 1; return n < 1 ? [] : sh.getRange(2, 1, n, col.length).getDisplayValues(); }
function push_(name, col, v) { var sh = tabSheet_(name, col); sh.getRange(sh.getLastRow() + 1, 1, 1, col.length).setNumberFormat('@').setValues([v]); }
function drop_(name, col, f) { var a = tab_(name, col), sh = tabSheet_(name, col); for (var i = a.length - 1; i >= 0; i--) if (f(a[i])) sh.deleteRow(i + 2); }
function strip_(r) { var o = {}; COL.forEach(function (c) { if (c !== 'key' && c !== 'dev') o[c] = r[c]; }); return o; }
function line_(r) { return COL.map(function (c) { return String(r[c] === undefined ? '' : r[c]); }); }
function rows_() {
  var sh = sheet_(), n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, COL.length).getDisplayValues().map(function (v) { var o = {}; COL.forEach(function (c, i) { o[c] = v[i]; }); return o; });
}
function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('글');
  if (!sh) { sh = ss.insertSheet('글'); sh.getRange(1, 1, 1, COL.length).setValues([COL]); sh.setFrozenRows(1); }
  else if (sh.getLastColumn() < COL.length) sh.getRange(1, 1, 1, COL.length).setValues([COL]);   /* 예전 시트에 새 칸을 더합니다 */
  return sh;
}
/* 사이트 안내글 번역: 한 번 번역한 글은 '번역' 시트에 모아 두고 다시 씁니다. 시트에서 고치면 사이트에도 다음 날부터 고친 글이 나옵니다 */
function tr_(q) {
  var to = { en: 'en', zh: 'zh-CN', ja: 'ja', vi: 'vi' }[q.l], t = Array.isArray(q.t) ? q.t.slice(0, 60) : [], len = 0;
  if (!to || !t.length) return { ok: false, err: 'bad' };
  t = t.map(function (x) { x = typeof x === 'string' ? x.trim() : ''; len += x.length; return x.length <= 600 && /[가-힣]/.test(x) && x.indexOf('\n') < 0 ? x : ''; });
  if (len > 6000) return { ok: false, err: 'bad' };
  var sh = trSheet_(), n = sh.getLastRow() - 1, map = {};
  if (n > 0) sh.getRange(2, 1, n, 3).getDisplayValues().forEach(function (r) { if (r[0] === q.l) map['_' + r[1]] = r[2]; });
  var miss = t.filter(function (x, i) { return x && !map['_' + x] && t.indexOf(x) === i; });
  if (miss.length) {
    var c = CacheService.getScriptCache(), day = 'tr' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd'), used = +(c.get(day) || 0), size = miss.join('').length;
    if (used + size <= 400000 && n < 20000) {
      c.put(day, String(used + size), 21600);
      var got = LanguageApp.translate(miss.join('\n'), 'ko', to).split('\n');
      if (got.length !== miss.length) got = miss.map(function (x) { return LanguageApp.translate(x, 'ko', to); });
      var rows = [];
      miss.forEach(function (x, i) { var v = String(got[i] || '').trim(); if (v) { map['_' + x] = v; rows.push([q.l, x, v]); } });
      var lock = LockService.getScriptLock();
      if (rows.length && lock.tryLock(10000)) {
        try { sh.getRange(sh.getLastRow() + 1, 1, rows.length, 3).setNumberFormat('@').setValues(rows); } finally { lock.releaseLock(); }
      }
    }
  }
  return { ok: true, items: t.map(function (x) { return map['_' + x] || ''; }) };
}
function trSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('번역');
  if (!sh) { sh = ss.insertSheet('번역'); sh.getRange(1, 1, 1, 3).setValues([['언어', '한국어', '번역']]); sh.setFrozenRows(1); }
  return sh;
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
