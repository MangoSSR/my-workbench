/* ============================================================
   李颖的工作台 · 数据层
   - IndexedDB 为唯一写入方（source of truth）
   - 授权目录 JSON 镜像为异步副本，不反向覆盖主库
   - 入校验 → 中监控 → 出核对 三关卡
   - 全部写操作追加审计日志（只追加不修改）
   ============================================================ */
window.Store = (function (global) {
  'use strict';

  var DB_NAME = 'liying_workbench_v1';
  var DB_VER = 1;
  var STORES = ['customers', 'orders', 'tasks', 'ledger', 'translations', 'qaHistory', 'settings', 'auditLogs'];
  var FILE_NAME = 'liying-workbench-data.json';
  var db = null;
  var dirHandle = null;
  var syncTimer = null;
  var listeners = [];
  var syncState = { enabled: false, lastSync: null, error: null };

  /* ---------- 基础工具 ---------- */
  function uid() {
    if (global.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }
  function nowISO() { return new Date().toISOString(); }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /* ---------- 数据库 ---------- */
  function openDB() {
    return new Promise(function (resolve, restore) {
      if (db) return resolve(db);
      var req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = function () {
        var d = req.result;
        STORES.forEach(function (name) {
          if (!d.objectStoreNames.contains(name)) {
            var os = d.createObjectStore(name, { keyPath: 'id' });
            os.createIndex('createdAt', 'createdAt', { unique: false });
          }
        });
      };
      req.onsuccess = function () {
        db = req.result;
        db.onversionchange = function () { db.close(); db = null; };
        resolve(db);
      };
      req.onerror = function () { restore(req.error); };
    });
  }

  function run(storeName, mode, fn) {
    return openDB().then(function (d) {
      return new Promise(function (resolve, restore) {
        var tx = d.transaction(storeName, mode);
        var os = tx.objectStore(storeName);
        var result;
        try { result = fn(os, tx); } catch (e) { restore(e); return; }
        tx.oncomplete = function () { resolve(result && result.result !== undefined ? result.result : result); };
        tx.onerror = function () { restore(tx.error); };
        tx.onabort = function () { restore(tx.error || new Error('事务中断')); };
      });
    });
  }

  function reqResult(request) {
    return new Promise(function (resolve, restore) {
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { restore(request.error); };
    });
  }

  /* ---------- 入校验（必填 + 类型） ---------- */
  var RULES = {
    customers: { required: ['name'], label: { name: '客户名称' } },
    orders:    { required: ['no'],   label: { no: '订单/询盘号' } },
    tasks:     { required: ['text'], label: { text: '待办内容' } },
    ledger:    { required: ['date'], label: { date: '日期' } },
    settings:  { required: ['key'],  label: { key: '配置键' } },
    translations: { required: [] },
    qaHistory: { required: [] },
    auditLogs: { required: [] }
  };

  function validate(storeName, obj) {
    var rule = RULES[storeName];
    if (!rule) return '未知数据表：' + storeName;
    for (var i = 0; i < rule.required.length; i++) {
      var k = rule.required[i];
      if (obj[k] === undefined || obj[k] === null || String(obj[k]).trim() === '') {
        return '「' + (rule.label[k] || k) + '」不能为空';
      }
    }
    return null;
  }

  /* ---------- 审计日志（只追加） ---------- */
  function audit(action, target, result, detail) {
    return run('auditLogs', 'readwrite', function (os) {
      os.add({
        id: uid(),
        at: nowISO(),
        actor: '李颖',
        action: action,
        target: target || '',
        result: result || 'success',
        source: 'manual',
        detail: detail ? String(detail).slice(0, 200) : ''
      });
    }).catch(function () { /* 审计失败不阻断主流程 */ });
  }

  /* ---------- 变更通知 ---------- */
  function onChange(fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; }
  function emit(storeName, action) {
    listeners.forEach(function (fn) { try { fn(storeName, action); } catch (e) {} });
    if (storeName !== 'auditLogs') scheduleSync();
  }

  /* ---------- CRUD ---------- */
  function getAll(storeName) {
    return run(storeName, 'readonly', function (os) { return reqResult(os.getAll()); }).then(function (rows) {
      return rows.sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
    });
  }

  function get(storeName, id) {
    return run(storeName, 'readonly', function (os) { return reqResult(os.get(id)); });
  }

  function put(storeName, obj, opts) {
    var err = validate(storeName, obj);
    if (err) return Promise.reject(new Error(err));
    var record = Object.assign({}, obj);
    var isNew = !record.id;
    record.id = record.id || uid();
    record.createdAt = record.createdAt || nowISO();
    record.updatedAt = nowISO();
    return run(storeName, 'readwrite', function (os) { return reqResult(os.put(record)); })
      .then(function () {
        audit(isNew ? 'create' : 'update', storeName + '/' + record.id, 'success');
        emit(storeName, isNew ? 'create' : 'update');
        return record;
      })
      .catch(function (e) { audit(isNew ? 'create' : 'update', storeName, 'failed', e.message); throw e; });
  }

  function putMany(storeName, arr) {
    var ok = [], bad = [];
    arr.forEach(function (o) { var e = validate(storeName, o); if (e) bad.push({ row: o, reason: e }); else ok.push(o); });
    if (!ok.length) return Promise.resolve({ added: 0, rejected: bad });
    var now = nowISO();
    ok.forEach(function (o) { o.id = o.id || uid(); o.createdAt = o.createdAt || now; o.updatedAt = now; });
    return run(storeName, 'readwrite', function (os) {
      ok.forEach(function (o) { os.put(o); });
    }).then(function () {
      audit('import', storeName + ' x' + ok.length, 'success', bad.length ? '拒绝 ' + bad.length + ' 条脏数据' : '');
      emit(storeName, 'import');
      return { added: ok.length, rejected: bad };
    });
  }

  function remove(storeName, id) {
    return get(storeName, id).then(function (row) {
      return run(storeName, 'readwrite', function (os) { return reqResult(os.delete(id)); }).then(function () {
        audit('delete', storeName + '/' + id, 'success', row && row.name ? row.name : '');
        emit(storeName, 'delete');
        return row;
      });
    });
  }

  function clear(storeName) {
    return run(storeName, 'readwrite', function (os) { return reqResult(os.clear()); }).then(function () {
      audit('clear', storeName, 'success');
      emit(storeName, 'clear');
    });
  }

  /* ---------- 设置 ---------- */
  function getSetting(key, def) {
    return get('settings', 'setting:' + key).then(function (r) { return r ? r.value : def; });
  }
  function setSetting(key, value) {
    return put('settings', { id: 'setting:' + key, key: key, value: value });
  }

  /* ---------- 磁盘镜像（File System Access API） ---------- */
  function snapshot() {
    var names = STORES.filter(function (s) { return s !== 'auditLogs'; });
    return Promise.all(names.map(function (n) { return getAll(n).then(function (rows) { return [n, rows]; }); }))
      .then(function (pairs) {
        var data = {};
        pairs.forEach(function (p) { data[p[0]] = p[1]; });
        return { app: '李颖的工作台', schemaVersion: 1, exportedAt: nowISO(), data: data };
      });
  }

  function saveToDisk() {
    if (!dirHandle) return Promise.resolve(false);
    return snapshot().then(function (snap) {
      return dirHandle.getFileHandle(FILE_NAME, { create: true }).then(function (fh) {
        return fh.createWritable().then(function (w) {
          return w.write(JSON.stringify(snap, null, 2)).then(function () { return w.close(); });
        });
      });
    }).then(function () {
      syncState.lastSync = nowISO(); syncState.error = null;
      return true;
    }).catch(function (e) {
      syncState.error = e.message;
      audit('diskSync', FILE_NAME, 'failed', e.message);
      return false;
    });
  }

  function scheduleSync() {
    if (!dirHandle) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(saveToDisk, 800);
  }

  function connectDisk() {
    if (!global.showDirectoryPicker) return Promise.reject(new Error('当前浏览器不支持目录授权，请使用 Chrome / Edge'));
    return global.showDirectoryPicker({ mode: 'readwrite' }).then(function (handle) {
      dirHandle = handle;
      syncState.enabled = true;
      return setSetting('diskDirHandle', handle).then(function () { return saveToDisk(); }).then(function () {
        audit('diskConnect', handle.name, 'success');
        return handle.name;
      });
    });
  }

  function resumeDisk() {
    return getSetting('diskDirHandle', null).then(function (handle) {
      if (!handle) return null;
      var q = handle.queryPermission ? handle.queryPermission({ mode: 'readwrite' }) : 'granted';
      if (q === 'granted') { dirHandle = handle; syncState.enabled = true; saveToDisk(); return handle.name; }
      return null; // 需用户手势重新授权
    });
  }

  function requestDiskResume() {
    return getSetting('diskDirHandle', null).then(function (handle) {
      if (!handle) return Promise.reject(new Error('尚未授权目录'));
      return handle.requestPermission({ mode: 'readwrite' }).then(function (p) {
        if (p !== 'granted') throw new Error('未获得写入权限');
        dirHandle = handle; syncState.enabled = true;
        return saveToDisk().then(function () { return handle.name; });
      });
    });
  }

  function exportJSON() {
    return snapshot().then(function (snap) {
      var blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '李颖的工作台_' + today() + '.json';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      audit('export', 'all', 'success');
      return true;
    });
  }

  function importJSON(file) {
    return readText(file).then(function (text) {
      var snap = JSON.parse(text);
      if (!snap.data || typeof snap.data !== 'object') throw new Error('文件格式不正确');
      return Promise.all(Object.keys(snap.data).map(function (n) {
        if (STORES.indexOf(n) < 0 || n === 'auditLogs') return Promise.resolve();
        return putMany(n, snap.data[n] || []);
      })).then(function () { audit('importJSON', file.name, 'success'); return true; });
    });
  }

  /* ---------- CSV 解析（Excel 另存为 CSV，兼容 UTF-8 / GBK） ---------- */
  function readText(file) {
    return file.arrayBuffer().then(function (buf) {
      var text;
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); }
      catch (e) { text = new TextDecoder('gbk').decode(buf); }
      return text.replace(/^\uFEFF/, '');
    });
  }

  function parseCSV(text) {
    var rows = [], row = [], field = '', inQuotes = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
        } else field += c;
      } else if (c === '"') inQuotes = true;
      else if (c === ',') { row.push(field.trim()); field = ''; }
      else if (c === '\n') { row.push(field.trim()); rows.push(row); row = []; field = ''; }
      else if (c !== '\r') field += c;
    }
    if (field !== '' || row.length) { row.push(field.trim()); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (v) { return v !== ''; }); });
  }

  /* 把 CSV 表头映射为客户字段（表头以用户实际数据为准） */
  function csvToCustomers(file) {
    return readText(file).then(function (text) {
      var rows = parseCSV(text);
      if (rows.length < 2) throw new Error('CSV 至少需要表头和一行数据');
      var head = rows[0].map(function (h) { return h.trim(); });
      var alias = {
        name: ['客户名称', '客户名', 'name', '公司', 'company'],
        country: ['国家', 'country'],
        contact: ['联系人', 'contact'],
        email: ['邮箱', 'email', 'e-mail'],
        tier: ['客户分层', '分层', 'tier'],
        tags: ['标签', 'tags'],
        lastContact: ['最近沟通', 'lastContact'],
        nextFollow: ['下次回访', 'nextFollow']
      };
      var map = {};
      head.forEach(function (h, i) {
        Object.keys(alias).forEach(function (k) {
          if (alias[k].some(function (a) { return a.toLowerCase() === h.toLowerCase(); })) map[k] = i;
        });
      });
      var out = rows.slice(1).map(function (r) {
        var o = { source: 'excel' };
        Object.keys(map).forEach(function (k) { o[k] = r[map[k]] || ''; });
        o.name = o.name || r[0];
        o.tier = o.tier || '新潜在客户';
        o.tags = o.tags ? String(o.tags).split(/[、,，|]/).filter(Boolean) : [];
        return o;
      });
      return putMany('customers', out);
    });
  }

  /* ---------- 出核对：抽样验证展示值与源值一致 ---------- */
  function verify(storeName, id, field, expected) {
    return get(storeName, id).then(function (row) {
      return !!row && String(row[field]) === String(expected);
    });
  }

  function getSyncState() { return Object.assign({}, syncState, { hasHandle: !!dirHandle }); }

  return {
    init: openDB,
    getAll: getAll, get: get, put: put, putMany: putMany, remove: remove, clear: clear,
    getSetting: getSetting, setSetting: setSetting,
    onChange: onChange, audit: audit,
    connectDisk: connectDisk, resumeDisk: resumeDisk, requestDiskResume: requestDiskResume,
    saveToDisk: saveToDisk, exportJSON: exportJSON, importJSON: importJSON,
    csvToCustomers: csvToCustomers, parseCSV: parseCSV, readText: readText,
    verify: verify, getSyncState: getSyncState, today: today, uid: uid,
    STORES: STORES
  };
})(window);
