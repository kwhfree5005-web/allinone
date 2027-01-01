/**
 * 생애길잡이 — 질문하기 · 커뮤니티 저장소 (8판: 4판 기능 + 버스·지하철 도착정보 + 대중교통 길 안내 + 공유 킥보드 찾기)
 * 구글 스프레드시트 > 확장 프로그램 > Apps Script 에 붙여 넣고 웹 앱으로 배포합니다.
 * 관리자 비밀번호: 프로젝트 설정 > 스크립트 속성에 ADMIN 이라는 이름으로 넣습니다. (이 파일에 적지 마세요)
 * 버스·지하철 인증키: 같은 곳에 TAGO 라는 이름으로 공공데이터포털 일반 인증키를 넣고, 함수 고르는 칸에서 busTest를 골라 실행하면 자료가 잘 오는지 기록에 나옵니다.
 * 대중교통 길 안내: KAKAO 라는 이름으로 카카오디벨로퍼스 앱의 REST API 키를 넣습니다.
 * 수도권 지하철 실시간(선택): SUBWAY 라는 이름으로 서울 열린데이터광장의 지하철 인증키를 넣습니다. 없으면 시간표로 나옵니다.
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
  if (q && /^(stop|arv|sub|way|pm)$/.test(q.a)) { try { return out_(q.a === 'pm' ? pm_(q) : q.a === 'way' ? way_(q) : q.a === 'stop' ? stop_(q) : q.a === 'arv' ? arv_(q) : sub_(q)); } catch (err) { return out_({ ok: false, err: /^(nokey|limit|busy)$/.test(err.message) ? err.message : 'server' }); } }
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

/* ===== 버스·지하철 도착정보 =====  인증키가 사이트에 드러나지 않게 여기서 대신 받아 보냅니다. 같은 정류장은 잠깐 모아 두어 하루 호출 한도를 아낍니다 */
function prop_(k) { return String(PropertiesService.getScriptProperties().getProperty(k) || '').trim(); }
function arr_(x) { return !x ? [] : Array.isArray(x) ? x : [x]; }
/* 받은 것을 sec초 동안 모아 둡니다. 실패는 모아 두지 않습니다 */
function keep_(k, sec, f) {
  var c = CacheService.getScriptCache(), v = c.get(k);
  if (v) return JSON.parse(v);
  var o = f(), t = JSON.stringify(o);
  if (t.length < 30000) c.put(k, t, sec);
  return o;
}
/* 1분에 200번까지만 밖으로 묻습니다 */
function pull_(url, head) {
  var c = CacheService.getScriptCache(), m = 'pl' + Math.floor(Date.now() / 60000), n = +(c.get(m) || 0);
  if (n >= 200) throw new Error('busy');
  c.put(m, String(n + 1), 90);
  var r, t = '', j = null;
  for (var i = 0; i < 2; i++) {
    try { r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: head || {} }); t = r.getContentText(); } catch (e) { t = String(e.message); r = null; }
    j = null; try { j = JSON.parse(t); } catch (e) {}
    if (j && !/OpenAPI_ServiceResponse|returnReasonCode/.test(t)) return j;
    if (gate_(t) !== 'server') break;
    if (!i) Utilities.sleep(700);      /* 잠깐 끊긴 것이면 한 번 더 */
  }
  LAST = (r ? r.getResponseCode() + ' ' : '') + t.replace(/https?:\S+/g, '(주소)').replace(/[A-Za-z0-9+\/%=]{40,}/g, '(가림)').replace(/\s+/g, ' ').slice(0, 300);
  throw new Error(gate_(t));
}
/* 공공데이터포털이 보낸 오류의 이유. LAST에는 시험할 때 볼 원문을 남깁니다(인증키는 가림) */
var LAST = '';
function gate_(t) {
  var c = (t.match(/returnReasonCode\W+(\d+)/) || [])[1];
  if (c === '22' || /LIMITED_NUMBER|EXCEEDS/i.test(t)) return 'limit';
  if (/^(20|30|31)$/.test(c || '') || /SERVICE_?KEY|ACCESS_DENIED|PERMISSION_DENIED|NOT_REGISTERED|Unauthorized|Forbidden|EXPIRED/i.test(t)) return 'nokey';
  return 'server';
}
function key_() { var k = prop_('TAGO'); if (!k) throw new Error('nokey'); return /%[0-9A-F]{2}/i.test(k) ? k : encodeURIComponent(k); }
function qs_(o) { return Object.keys(o).map(function (k) { return '&' + k + '=' + encodeURIComponent(o[k]); }).join(''); }
function tago_(path, o) {
  var j = pull_('https://apis.data.go.kr/1613000/' + path + '?serviceKey=' + key_() + '&_type=json' + qs_(o)), r = j.response || {}, h = r.header || {}, cd = h.resultCode === undefined ? '' : String(h.resultCode);
  if (/^0?3$/.test(cd)) return { l: [], n: 0 };      /* 자료 없음 */
  if (!/^0+$/.test(cd)) LAST = JSON.stringify(j).slice(0, 300);
  if (!/^0+$/.test(cd)) throw new Error(cd === '22' ? 'limit' : /^(20|30|31)$/.test(cd) ? 'nokey' : 'server');
  return { l: arr_(((r.body || {}).items || {}).item), n: +((r.body || {}).totalCount) || 0 };
}
function seoul_(path, o) {
  var j = pull_('http://ws.bus.go.kr/api/rest/stationinfo/' + path + '?serviceKey=' + key_() + '&resultType=json' + qs_(o)), cd = String((j.msgHeader || {}).headerCd);
  if (cd === '4') return [];      /* 결과 없음 */
  if (cd !== '0') throw new Error(cd === '7' ? 'nokey' : 'server');
  return arr_((j.msgBody || {}).itemList);
}
function dist_(a, b, c, d) { var x = (d - b) * Math.cos(a * Math.PI / 180), y = c - a; return Math.round(Math.sqrt(x * x + y * y) * 111195); }
/* 여러 곳에 물어 하나라도 오면 그것을 씁니다 */
function any_(fs) {
  var out = [], er = null, ok = 0;
  fs.forEach(function (f) { try { out = out.concat(f()); ok++; } catch (e) { if (!er || er.message === 'server') er = e; } });
  if (!ok) throw er;
  return { l: out, part: er ? 1 : 0 };
}

/* 가까운 정류장: [이름, 정류장 번호, 거리(m), 위도, 경도, [[도시코드(S는 서울), 정류장 ID], ...]] */
function stop_(q) {
  var la = +q.la, lo = +q.lo;
  if (!(la > 32.5 && la < 39 && lo > 124 && lo < 132)) return { ok: false, err: 'bad' };
  la = +la.toFixed(4); lo = +lo.toFixed(4); key_();
  var k = 'st' + la + ',' + lo, c = CacheService.getScriptCache(), v = c.get(k);
  if (v) return JSON.parse(v);
  var fs = [function () {
    return tago_('BusSttnInfoInqireService/getCrdntPrxmtSttnList', { gpsLati: la, gpsLong: lo, numOfRows: 60, pageNo: 1 }).l.map(function (x) {
      return [String(x.nodenm), x.nodeno ? String(x.nodeno) : '', dist_(la, lo, +x.gpslati, +x.gpslong), +x.gpslati, +x.gpslong, [[String(x.citycode), String(x.nodeid)]]]; });
  }];
  if (la > 37.41 && la < 37.72 && lo > 126.74 && lo < 127.2) fs.push(function () {
    return seoul_('getStationByPos', { tmX: lo, tmY: la, radius: 500 }).filter(function (x) { return +x.arsId; }).map(function (x) {
      return [String(x.stationNm), String(x.arsId), dist_(la, lo, +x.gpsY, +x.gpsX), +x.gpsY, +x.gpsX, [['S', String(x.arsId)]]]; });
  });
  var g = any_(fs), out = [], nm = function (s) { return s.replace(/[\s.·,()]/g, ''); };
  /* 같은 정류장이 도시마다 따로 있으면 하나로 묶습니다. 같은 도시 안의 같은 이름은 길 건너편이라 묶지 않습니다 */
  g.l.sort(function (a, b) { return a[2] - b[2]; }).forEach(function (x) {
    var o = out.filter(function (y) { return nm(y[0]) === nm(x[0]) && dist_(x[3], x[4], y[3], y[4]) <= 25 && !y[5].some(function (z) { return z[0] === x[5][0][0]; }); })[0];
    if (o) { o[5].push(x[5][0]); if (!o[1]) o[1] = x[1]; } else out.push(x);
  });
  if (g.part && !out.length) throw new Error('server');
  var r = { ok: true, l: out.slice(0, 12), part: g.part };
  c.put(k, JSON.stringify(r), g.part ? 300 : 21600);      /* 한쪽만 왔으면 금방 다시 묻습니다 */
  return r;
}

/* 도착 예정: [노선, 남은 초, 남은 정류장 수(-1은 모름), 저상버스 1, 노선 종류] */
function arv_(q) {
  var s = (Array.isArray(q.s) ? q.s : []).slice(0, 3).filter(function (x) { return Array.isArray(x) && /^(S|\d{1,6})$/.test(x[0]) && /^[A-Za-z0-9_-]{1,30}$/.test(x[1]); });
  if (!s.length) return { ok: false, err: 'bad' };
  return keep_('ar' + s.join('|'), 20, function () {
    var g = any_(s.map(function (x) { return function () { return x[0] === 'S' ? arS_(x[1]) : arT_(x[0], x[1]); }; })), seen = {};
    /* 두 도시 자료에 함께 나온 같은 버스는 한 번만 */
    var l = g.l.sort(function (a, b) { return a[1] - b[1]; }).filter(function (r) { var k = r[0] + '/' + (r[2] < 0 ? 't' + Math.round(r[1] / 60) : r[2]); if (s.length > 1 && seen[k]) return false; return seen[k] = true; });
    return { ok: true, at: Date.now(), l: l.slice(0, 60), part: g.part };
  });
}
function arT_(c, n) {
  return tago_('ArvlInfoInqireService/getSttnAcctoArvlPrearngeInfoList', { cityCode: c, nodeId: n, numOfRows: 100, pageNo: 1 }).l.map(function (x) {
    return [String(x.routeno), +x.arrtime || 0, x.arrprevstationcnt === undefined || x.arrprevstationcnt === '' ? -1 : +x.arrprevstationcnt, /저상/.test(x.vehicletp) ? 1 : 0, String(x.routetp || '')]; });
}
function arS_(n) {
  var out = [];
  seoul_('getStationByUid', { arsId: n }).forEach(function (x) {
    [1, 2].forEach(function (i) {
      var m = String(x['arrmsg' + i] || ''), t = m.match(/(?:(\d+)분)?\s*(?:(\d+)초)?\s*후/), c = m.match(/\[(\d+)번째/), low = +x['busType' + i] === 1 ? 1 : 0;
      if (/곧\s*도착/.test(m)) out.push([String(x.rtNm), 0, c ? +c[1] : -1, low, '']);
      else if (t && (t[1] || t[2])) out.push([String(x.rtNm), (+t[1] || 0) * 60 + (+t[2] || 0), c ? +c[1] : -1, low, '']);
    });
  });
  return out;
}

/* 지하철. nm 역 이름(‘역’ 없이), rg 지역, d 시간표(01 평일, 02 토요일, 03 휴일).
   시간표: l = [[노선, 상행 [[시각(분, 자정 넘으면 1440 이상), 가는 곳], ...], 하행 [...]], ...]
   수도권 실시간: rt = [[노선, 가는 곳과 방면, 남은 초(-1은 모름), 안내말], ...] */
var SUBRG = { busan: /^MTR(BS|BG|KR)/, gyeongnam: /^MTR(BS|BG|KR)/, ulsan: /^MTRKR/, daegu: /^MTR(DG|KR)/, gyeongbuk: /^MTR(DG|KR)/, daejeon: /^MTRDJ/, jngj: /^MTRGJ/ }, SUBN = /^MTR(BS|BG|DG|DJ|GJ)/;
var SUBLN = { 1001: '1호선', 1002: '2호선', 1003: '3호선', 1004: '4호선', 1005: '5호선', 1006: '6호선', 1007: '7호선', 1008: '8호선', 1009: '9호선', 1032: 'GTX-A', 1061: '중앙선', 1063: '경의중앙선', 1065: '공항철도', 1067: '경춘선', 1075: '수인분당선', 1077: '신분당선', 1081: '경강선', 1092: '우이신설선', 1093: '서해선', 1094: '신림선' };
function sub_(q) {
  var nm = String(q.nm || '').replace(/\s/g, '').slice(0, 30), rg = String(q.rg || ''), d = String(q.d || '');
  if (!/^[가-힣A-Za-z0-9.·()-]+$/.test(nm) || !/^[a-z]{0,12}$/.test(rg) || !/^0[123]$/.test(d)) return { ok: false, err: 'bad' };
  var re = Object.prototype.hasOwnProperty.call(SUBRG, rg) ? SUBRG[rg] : null, rt = null;
  if (!re && prop_('SUBWAY')) try { rt = keep_('rt' + nm, 15, function () { return { at: Date.now(), l: rt_(nm) }; }); } catch (e) {}
  if (rt && rt.l.length) return { ok: true, at: rt.at, rt: rt.l };
  key_();
  var ids = keep_('si' + rg + nm, 21600, function () {
    var eq = function (s) { return String(s).replace(/\s/g, '').replace(/\(.*?\)/g, '').replace(/(.)역$/, '$1'); };
    return tago_('SubwayInfo/GetKwrdFndSubwaySttnList', { subwayStationName: nm.replace(/\(.*?\)/g, ''), numOfRows: 50, pageNo: 1 }).l.filter(function (x) {
      var id = String(x.subwayStationId);
      return eq(x.subwayStationName) === eq(nm) && (re ? re.test(id) : !SUBN.test(id) && !/동해|대경/.test(x.subwayRouteName));
    }).map(function (x) { return [String(x.subwayStationId), String(x.subwayRouteName)]; }).slice(0, 6);
  });
  var l = ids.map(function (s) { return [s[1]].concat(['U', 'D'].map(function (w) { return keep_('sc' + s[0] + d + w, 21600, function () { return day_(s[0], d, w); }); })); });
  return { ok: true, at: Date.now(), l: l.filter(function (x) { return x[1].length || x[2].length; }) };
}
function day_(id, d, w) {
  var out = [], seen = {}, n = 0, p = 1, r;
  do {
    r = tago_('SubwayInfo/GetSubwaySttnAcctoSchdulList', { subwayStationId: id, dailyTypeCode: d, upDownTypeCode: w, numOfRows: 500, pageNo: p });
    n += r.l.length;
    r.l.forEach(function (x) {
      var t = ('000000' + x.depTime).slice(-6), ar = String(x.arrTime || '0');
      if (!/^\d{6}$/.test(t) || +t === 0) return;      /* 떠나는 시각이 없는 줄(종점 도착) */
      var m = +t.slice(0, 2) * 60 + +t.slice(2, 4); if (m < 180) m += 1440;
      var e = String(x.endSubwayStationNm || '').replace(/(.)역$/, '$1');
      if (!seen[m + e]) { seen[m + e] = 1; out.push([m, e]); }
    });
  } while (r.l.length && n < r.n && ++p <= 4);
  return out.sort(function (a, b) { return a[0] - b[0]; });
}
function rt_(nm) {
  var j = pull_('http://swopenapi.seoul.go.kr/api/subway/' + encodeURIComponent(prop_('SUBWAY')) + '/json/realtimeStationArrival/0/40/' + encodeURIComponent(nm));
  return arr_(j.realtimeArrivalList).map(function (x) {
    var b = +x.barvlDt || 0, old = b ? Math.round((Date.now() - new Date(String(x.recptnDt).replace(' ', 'T') + '+09:00').getTime()) / 1000) : 0;
    return [SUBLN[x.subwayId] || '', String(x.trainLineNm || ''), b ? Math.max(0, b - (old > 0 && old < 600 ? old : 0)) : -1, String(x.arvlMsg2 || '')];
  });
}

/* 대중교통 길: l = [[종류, 걸리는 초, 거리 m, 환승, 요금, [[W 걷기|B 버스|S 지하철, 안내말, 거리, 초, 타는 곳, 내리는 곳, 정류장 수, [[종류, 이름], ...]], ...]], ...]
   카카오맵 대중교통 경로 조회. 하루 1,000건까지 무료이고 넘으면 그날은 막힙니다(유료 설정을 켜지 않으면 돈은 들지 않음). 결과는 모아 두지 않습니다 */
function way_(q) {
  var s = (q.s || []).map(Number), d = (q.d || []).map(Number), ok = function (p) { return p.length === 2 && p[0] > 32.5 && p[0] < 39 && p[1] > 124 && p[1] < 132; }, k = prop_('KAKAO');
  if (!ok(s) || !ok(d)) return { ok: false, err: 'bad' };
  if (!k) throw new Error('nokey');
  var j = pull_('https://dapi.kakao.com/v2/routing/publictraffic?start_x=' + s[1] + '&start_y=' + s[0] + '&end_x=' + d[1] + '&end_y=' + d[0], { Authorization: 'KakaoAK ' + k });
  if (!j.status) { LAST = JSON.stringify(j).slice(0, 300); throw new Error(/Throttl|limit|exceed/i.test(LAST) ? 'limit' : /Denied|Authoriz|appkey|API ?key/i.test(LAST) ? 'nokey' : 'server'); }
  var st = { STARTNODES_NULL: 'S', ENDNODES_NULL: 'D', EQUAL_POINTS: 'E', NO_RESULTS: 'N' }[j.status];
  if (st) return { ok: true, st: st, l: [] };
  if (j.status !== 'OK') { LAST = j.status; throw new Error('server'); }
  var l = arr_(j.routes).slice(0, 8).map(function (r) {
    var p = r.properties || {}, f = p.fare || {};
    return [String(p.type || ''), +p.totalTime || 0, +p.totalDistance || 0, +p.transfers || 0, +(f.value || f.min) || 0, arr_(r.steps).map(function (x) {
      var y = x.properties || {}, t = arr_(y.stops);
      return [{ BUS: 'B', SUBWAY: 'S' }[y.type] || 'W', String(y.guidance || ''), +y.distance || 0, +y.time || 0, t.length ? String(t[0].name) : '', t.length > 1 ? String(t[t.length - 1].name) : '', t.length, arr_(y.vehicles).slice(0, 6).map(function (v) { return [String(v.type || ''), String(v.name || '')]; })];
    })];
  });
  return { ok: true, st: l.length ? '' : 'N', l: l };
}

/* 인증키를 넣은 뒤 실행해 보세요. 기록에 여섯 줄이 나옵니다 */
/* 가까운 공유 킥보드·자전거(국토교통부 TAGO 공유 퍼스널모빌리티정보). ad는 그곳의 주소.
   l = [[운영사, 거리(m), 배터리(%, -1은 모름), 위도, 경도], ...], n은 그 지역에서 자료를 내는 운영사 수 */
var PMSD = { '충청북': '충북', '충청남': '충남', '전라북': '전북', '전라남': '전남', '경상북': '경북', '경상남': '경남' };
function pmIn_(city, ad) {
  var sh = function (w) { w = w.replace(/(특별자치시|특별자치도|특별시|광역시)$/, ''); Object.keys(PMSD).forEach(function (k) { if (w.indexOf(k) === 0) w = PMSD[k]; }); return w.length > 2 ? w.replace(/[시군구도]$/, '') : w; };
  var a = String(ad).split(/\s+/).map(sh), t = String(city || '').split(/\s+/).filter(Boolean).map(sh);
  return t.length > 0 && t.every(function (w) { return a.indexOf(w) >= 0; });
}
function pmAll_() {
  return keep_('pmop', 21600, function () {
    return tago_('PersonalMobilityInfo/GetPMProvider', { numOfRows: 500, pageNo: 1 }).l.map(function (x) { return [String(x.providername), String(x.citycode), String(x.cityname)]; }); });
}
function pmOf_(x, k) { var n = Object.keys(x).filter(function (y) { return k.test(y); })[0]; return n === undefined || x[n] === '' || x[n] === null ? NaN : +x[n]; }
function pm_(q) {
  var la = +(+q.la).toFixed(4), lo = +(+q.lo).toFixed(4), ad = String(q.ad || '').slice(0, 80);
  if (!(la > 32.5 && la < 39 && lo > 124 && lo < 132) || !ad) return { ok: false, err: 'bad' };
  return keep_('pm' + la + ',' + lo, 60, function () {
    var ops = pmAll_().filter(function (o) { return pmIn_(o[2], ad); }).slice(0, 8);
    if (!ops.length) return { ok: true, l: [], n: 0, part: 0 };
    var g = any_(ops.map(function (o) { return function () {
      var out = [], p = 1, r;
      do {
        r = tago_('PersonalMobilityInfo/GetPMListByProvider', { cityCode: o[1], providerName: o[0], numOfRows: 1000, pageNo: p });
        r.l.forEach(function (x) {
          var a = pmOf_(x, /^lat/i), b = pmOf_(x, /^(lon|lng|lot)/i), bt = pmOf_(x, /batt?er/i), m = dist_(la, lo, a, b);
          if (m <= 700) out.push([o[0], m, isNaN(bt) ? -1 : Math.round(bt), a, b]);
        });
      } while (r.n > p * 1000 && ++p <= 4);
      return out; }; }));
    return { ok: true, l: g.l.sort(function (a, b) { return a[1] - b[1]; }).slice(0, 60), n: ops.length, part: g.part };
  });
}

function busTest() {
  var say = function (t, f) { var m; LAST = ''; try { m = '성공: ' + f(); } catch (e) { m = { nokey: /⑥/.test(t) ? '실패: KAKAO 키가 없거나 REST API 키가 아닙니다.' : '실패: 활용신청이 안 됐거나 인증키가 아직 등록되는 중입니다. 한두 시간 뒤에 다시 해 보세요.', limit: '실패: 오늘 쓸 수 있는 횟수를 다 썼습니다.' }[e.message] || '실패: ' + e.message; if (LAST) m += ' / 받은 내용: ' + LAST; } Logger.log(t + ' ' + m); };
  var st = [];
  say('① 버스정류소정보', function () { st = tago_('BusSttnInfoInqireService/getCrdntPrxmtSttnList', { gpsLati: 35.1798, gpsLong: 129.075, numOfRows: 10, pageNo: 1 }).l; if (!st.length) throw new Error('부산시청 옆 정류장이 비어 있습니다'); return st[0].nodenm + ' 등 ' + st.length + '곳'; });
  say('② 버스도착정보', function () { return '그 정류장에 오는 버스 ' + arT_(st[0] ? st[0].citycode : 21, st[0] ? st[0].nodeid : 'BSB505780000').length + '대'; });
  say('③ 지하철정보', function () { var l = tago_('SubwayInfo/GetKwrdFndSubwaySttnList', { subwayStationName: '서면', numOfRows: 10, pageNo: 1 }).l; if (!l.length) throw new Error('서면역이 나오지 않습니다'); return l.map(function (x) { return x.subwayStationName + '(' + x.subwayRouteName + ', ' + x.subwayStationId + ')'; }).join(', '); });
  say('④ 서울 정류소정보', function () { return '서울시청 옆 정류장 ' + seoul_('getStationByPos', { tmX: 126.978, tmY: 37.5665, radius: 300 }).length + '곳'; });
  say('⑥ 카카오 길 안내', function () { var r = way_({ s: [35.1798, 129.075], d: [35.1578, 129.0592] }); if (!r.l.length) throw new Error('길이 나오지 않습니다'); return '부산시청에서 서면까지 ' + r.l.length + '가지 길, 가장 위는 ' + Math.round(r.l[0][1] / 60) + '분'; });
  say('⑦ 공유 킥보드', function () { var o = pmAll_(), b = o.filter(function (x) { return pmIn_(x[2], '부산 연제구'); })[0] || o[0]; if (!b) throw new Error('운영사가 나오지 않습니다'); var r = tago_('PersonalMobilityInfo/GetPMListByProvider', { cityCode: b[1], providerName: b[0], numOfRows: 1, pageNo: 1 }); return '운영사와 지역 ' + o.length + '곳(부산 ' + o.filter(function (x) { return /부산/.test(x[2]); }).length + '곳), ' + b[2] + ' ' + b[0] + ' ' + r.n + '대 / 항목: ' + Object.keys(r.l[0] || {}).join(', '); });
  if (prop_('SUBWAY')) say('⑤ 수도권 지하철 실시간', function () { var n = rt_('시청').length; if (!n) throw new Error('열차가 나오지 않습니다(새벽이면 정상)'); return '시청역 열차 ' + n + '대'; });
  else Logger.log('⑤ 수도권 지하철 실시간: 인증키(SUBWAY)가 없어 시간표로 나옵니다');
}
