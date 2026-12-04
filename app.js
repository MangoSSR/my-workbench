/* ============================================================
   李颖的工作台 · 主程序 v1.0
   数据由 Store 管理；本文件负责渲染、交互与自动化规则。
   ============================================================ */
(function () {
  'use strict';

  var PAGE_META = {
    dashboard: { title: '工作台首页', sub: '假睫毛及周边产品 · B2B 外贸业务' },
    customers: { title: '客户分层跟进管理', sub: '客户档案 · 沟通记录 · 询盘报价 · 样品寄送' },
    orders: { title: '询盘 & 订单台账', sub: '新询盘 → 待报价 → 洽谈 → 排产 → 出货 → 归档' },
    qa: { title: '外贸实操答疑专区', sub: '报价核算 · HS 编码 · 报关 · 议价 · 催收 · 客诉' },
    timezone: { title: '全球时区时钟', sub: '客户当地时间 · 最佳联系时段 · 自动处理夏令时' },
    schedule: { title: '日程计划管理', sub: '每日待办 · 周 / 月业绩目标拆解' },
    analytics: { title: '业务数据统计复盘', sub: '每日业务台账 · 月度薅美刀收益看板' }
  };

  var TIERS = ['新潜在客户', '意向洽谈客户', '成交老客户', '沉睡客户'];
  var STAGES = ['新询盘', '待报价', '洽谈订单', '排产生产', '待出货', '已完结归档'];
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var state = {
    customers: [], orders: [], tasks: [], ledger: [], translations: [], tags: [],
    tier: '全部', stage: '全部', qaCategory: '', goalPeriod: 'week',
    goals: { week: {}, month: {} }, profitRate: 0.3, taskDate: Store.today()
  };

  /* ================= 通用工具 ================= */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function money(v) { return num(v).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function sum(rows, key) { return rows.reduce(function (a, r) { return a + num(r[key]); }, 0); }

  var toastTimer;
  function toast(msg, kind) {
    var t = $('#toast');
    t.textContent = msg;
    t.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = 'toast'; }, 2800);
  }

  function openModal(title, body, foot) {
    $('#modalTitle').textContent = title;
    $('#modalBody').innerHTML = body || '';
    $('#modalFoot').innerHTML = foot || '<button class="btn btn-outline" data-modal="cancel">关闭</button>';
    $('#modalMask').classList.add('show');
  }
  function closeModal() { $('#modalMask').classList.remove('show'); }

  function confirmAction(title, message, onYes) {
    openModal(title, '<p class="confirm-msg">' + esc(message) + '</p>',
      '<button class="btn btn-outline" data-modal="cancel">取消</button>' +
      '<button class="btn btn-dark" data-modal="confirm">确认执行</button>');
    $('[data-modal="confirm"]', $('#modalFoot')).onclick = function () { closeModal(); onYes(); };
    $('[data-modal="cancel"]', $('#modalFoot')).onclick = closeModal;
  }

  /* ================= 表单 ================= */
  var CUSTOMER_FIELDS = [
    { k: 'name', l: '客户名称', req: true },
    { k: 'country', l: '国家 / 地区' },
    { k: 'contact', l: '联系人' },
    { k: 'email', l: '邮箱' },
    { k: 'tier', l: '客户分层', type: 'select', opts: TIERS },
    { k: 'tags', l: '客户标签（多个用逗号分隔）' },
    { k: 'lastContact', l: '最近沟通', type: 'date' },
    { k: 'nextFollow', l: '下次回访', type: 'date' }
  ];
  var ORDER_FIELDS = [
    { k: 'no', l: '订单 / 询盘号', req: true },
    { k: 'customer', l: '客户名称' },
    { k: 'product', l: '产品' },
    { k: 'amount', l: '金额 (USD)', type: 'number' },
    { k: 'stage', l: '当前节点', type: 'select', opts: STAGES },
    { k: 'paid', l: '付款进度 %', type: 'number' },
    { k: 'delivery', l: '货期', type: 'date' },
    { k: 'forwarder', l: '货代 / 物流' },
    { k: 'customs', l: '报关资料', type: 'select', opts: ['未开始', '待补单据', '已备齐', '已归档'] },
    { k: 'trackingNo', l: '物流单号' }
  ];
  var LEDGER_FIELDS = [
    { k: 'date', l: '日期', type: 'date', req: true },
    { k: 'inquiries', l: '新增询盘', type: 'number' },
    { k: 'prospects', l: '意向客户', type: 'number' },
    { k: 'quotes', l: '报价次数', type: 'number' },
    { k: 'dealAmount', l: '成交额 (USD)', type: 'number' },
    { k: 'received', l: '回款金额 (USD)', type: 'number' },
    { k: 'supplier', l: '供应商名称' }
  ];

  function formHTML(fields, data) {
    return fields.map(function (f) {
      var v = data && data[f.k] != null ? data[f.k] : '';
      if (Array.isArray(v)) v = v.join(', ');
      var input;
      if (f.type === 'select') {
        input = '<select data-field="' + f.k + '">' + f.opts.map(function (o) {
          return '<option' + (String(o) === String(v) ? ' selected' : '') + '>' + esc(o) + '</option>';
        }).join('') + '</select>';
      } else if (f.type === 'textarea') {
        input = '<textarea data-field="' + f.k + '" rows="3">' + esc(v) + '</textarea>';
      } else {
        input = '<input type="' + (f.type || 'text') + '" data-field="' + f.k + '" value="' + esc(v) + '">';
      }
      return '<label class="form-field"><span>' + esc(f.l) + (f.req ? ' *' : '') + '</span>' + input + '</label>';
    }).join('');
  }

  function readForm(fields) {
    var o = {};
    fields.forEach(function (f) {
      var el = $('[data-field="' + f.k + '"]', $('#modalBody'));
      if (!el) return;
      var v = el.value.trim();
      if (f.k === 'tags') v = v ? v.split(/[,，、|]/).map(function (s) { return s.trim(); }).filter(Boolean) : [];
      else if (f.type === 'number') v = num(v);
      o[f.k] = v;
    });
    return o;
  }

  function saveForm(storeName, fields, id) {
    var data = readForm(fields);
    var promise = id ? Store.get(storeName, id).then(function (old) { return Object.assign({}, old, data); }) : Promise.resolve(data);
    return promise.then(function (rec) { return Store.put(storeName, rec); })
      .then(function () { closeModal(); toast(id ? '已保存修改' : '已新增记录'); })
      .catch(function (e) { toast(e.message, 'error'); });
  }

  function editRecord(storeName, fields, id, title) {
    Store.get(storeName, id).then(function (rec) {
      if (!rec) return toast('记录不存在', 'error');
      openModal(title, formHTML(fields, rec),
        '<button class="btn btn-outline" data-modal="cancel">取消</button>' +
        '<button class="btn btn-dark" data-modal="save">保存</button>');
      $('[data-modal="save"]', $('#modalFoot')).onclick = function () { saveForm(storeName, fields, id); };
      $('[data-modal="cancel"]', $('#modalFoot')).onclick = closeModal;
    });
  }

  /* ================= 演示数据 ================= */
  function seedDemo() {
    return Store.getAll('customers').then(function (cs) {
      if (cs.length) return false;
      var base = { demo: true };
      var customers = [
        { name: 'Léa Beauty SARL', country: '法国', contact: 'Léa Martin', email: 'lea@example.com', tier: '意向洽谈客户', tags: ['高优先级', '批发商'], lastContact: '2026-12-03', nextFollow: '2026-12-05' },
        { name: 'Hans Cosmetics GmbH', country: '德国', contact: 'Hans Weber', email: 'hans@example.com', tier: '意向洽谈客户', tags: ['需样品'], lastContact: '2026-12-02', nextFollow: '2026-12-06' },
        { name: 'Maria Lashes SL', country: '西班牙', contact: 'Maria Ruiz', email: 'maria@example.com', tier: '成交老客户', tags: ['批发商'], lastContact: '2026-11-28', nextFollow: '2026-12-07' },
        { name: 'Emma Beauty Ltd', country: '英国', contact: 'Emma Clark', email: 'emma@example.com', tier: '沉睡客户', tags: ['待报价'], lastContact: '2026-11-25', nextFollow: '2026-12-08' },
        { name: 'Sofia Lash Studio', country: '意大利', contact: 'Sofia Rossi', email: 'sofia@example.com', tier: '新潜在客户', tags: ['高优先级'], lastContact: '2026-12-04', nextFollow: '2026-12-05' }
      ].map(function (o) { return Object.assign({}, base, o, { events: [] }); });
      var orders = [
        { no: 'LY-INQ-2401', customer: 'Léa Beauty SARL', product: '3D 假睫毛 · 混合款', amount: 0, stage: '新询盘', paid: 0, customs: '未开始', trackingSteps: [] },
        { no: 'LY-ORD-2408', customer: 'Maria Lashes SL', product: '磁吸假睫毛套装', amount: 12600, stage: '排产生产', paid: 70, delivery: '2026-12-18', forwarder: '马士基 · 海运', customs: '已备齐', trackingNo: 'MAEU1234567', trackingSteps: [{ at: '2026-12-01', text: '已装箱 · 深圳仓库' }, { at: '2026-12-02', text: '已报关放行 · 盐田港' }, { at: '2026-12-03', text: '海运途中，预计 12-16 到港' }] },
        { no: 'LY-ORD-2405', customer: 'Hans Cosmetics GmbH', product: '自然款假睫毛 · 10 盒装', amount: 8400, stage: '待出货', paid: 100, delivery: '2026-12-10', forwarder: 'DHL · 空运', customs: '已备齐', trackingNo: 'JD0145698721', trackingSteps: [{ at: '2026-12-04', text: '空运已出运' }] },
        { no: 'LY-ORD-2399', customer: 'Emma Beauty Ltd', product: '睫毛胶水 · 周边工具', amount: 5200, stage: '洽谈订单', paid: 30, delivery: '2026-12-22', customs: '待补单据', trackingSteps: [] },
        { no: 'LY-ORD-2380', customer: 'Sofia Lash Studio', product: '彩色纤维假睫毛', amount: 3900, stage: '已完结归档', paid: 100, delivery: '2026-11-28', forwarder: '中远海运 · 海运', customs: '已归档', trackingNo: 'COSU6123456', trackingSteps: [{ at: '2026-11-29', text: '客户签收，订单归档' }] }
      ].map(function (o) { return Object.assign({}, base, o); });
      var tasks = [
        { text: '回复法国客户 Léa 的报价确认', date: Store.today(), done: false, category: '客户跟进' },
        { text: '催收 LY-ORD-2408 尾款', date: Store.today(), done: false, category: '回款' },
        { text: '同步物流进度给西班牙客户', date: Store.today(), done: false, category: '物流提醒' },
        { text: '更新每日业务台账', date: Store.today(), done: false, category: '复盘' }
      ].map(function (o) { return Object.assign({}, base, o); });
      var ledger = [
        { date: '2026-12-04', inquiries: 6, prospects: 3, quotes: 4, dealAmount: 12600, received: 8400, supplier: '东莞某睫毛制品厂', demo: true },
        { date: '2026-12-03', inquiries: 4, prospects: 2, quotes: 5, dealAmount: 8400, received: 5200, supplier: '青岛某睫毛有限公司', demo: true },
        { date: '2026-12-02', inquiries: 5, prospects: 4, quotes: 3, dealAmount: 5200, received: 3900, supplier: '东莞某睫毛制品厂', demo: true },
        { date: '2026-12-01', inquiries: 3, prospects: 1, quotes: 6, dealAmount: 3900, received: 12600, supplier: '义乌某包装材料商行', demo: true }
      ];
      return Promise.all([
        Store.putMany('customers', customers), Store.putMany('orders', orders),
        Store.putMany('tasks', tasks), Store.putMany('ledger', ledger),
        Store.setSetting('tags', ['高优先级', '批发商', '需样品', '待报价', '展会客户'])
      ]).then(function () { return true; });
    });
  }

  /* ================= 状态加载 ================= */
  function loadState() {
    return Promise.all([
      Store.getAll('customers'), Store.getAll('orders'), Store.getAll('tasks'),
      Store.getAll('ledger'), Store.getAll('translations'),
      Store.getSetting('tags', []), Store.getSetting('goals', { week: {}, month: {} }),
      Store.getSetting('profitRate', 0.3)
    ]).then(function (r) {
      state.customers = r[0]; state.orders = r[1]; state.tasks = r[2];
      state.ledger = r[3]; state.translations = r[4]; state.tags = r[5];
      state.goals = r[6]; state.profitRate = num(r[7]) || 0.3;
    });
  }

  function saveGoals() { return Store.setSetting('goals', state.goals); }

  /* ================= 渲染：客户 ================= */
  function renderCustomers() {
    var kw = ($('.search-box input') && $('.search-box input').value || '').trim().toLowerCase();
    var rows = state.customers.filter(function (c) {
      if (state.tier !== '全部' && c.tier !== state.tier) return false;
      if (kw && [c.name, c.country, c.contact, c.email, (c.tags || []).join(' ')].join(' ').toLowerCase().indexOf(kw) < 0) return false;
      return true;
    });
    var body = $('#customerBody');
    if (!body) return;
    body.innerHTML = rows.length ? rows.map(function (c) {
      return '<tr>' +
        '<td><input type="checkbox" data-check="' + c.id + '"></td>' +
        '<td><strong class="link-name" data-customer="' + c.id + '">' + esc(c.name) + '</strong>' + (c.demo ? ' <span class="demo-tag">演示</span>' : '') + '</td>' +
        '<td>' + esc(c.country || '—') + '</td><td>' + esc(c.contact || '—') + '</td><td>' + esc(c.email || '—') + '</td>' +
        '<td>' + (c.tags || []).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</td>' +
        '<td>' + esc(c.lastContact || '—') + '</td><td>' + esc(c.nextFollow || '—') + '</td>' +
        '<td><span class="badge ' + (c.tier === '成交老客户' ? 'badge-dark' : c.tier === '沉睡客户' ? 'badge-gray' : 'badge-light') + '">' + esc(c.tier || '未分层') + '</span></td>' +
        '<td class="op-cell"><button class="icon-btn" data-edit-customer="' + c.id + '" title="编辑"><svg class="ico ico-sm"><use href="#i-edit"/></svg></button>' +
        '<button class="icon-btn danger" data-del-customer="' + c.id + '" title="删除"><svg class="ico ico-sm"><use href="#i-trash"/></svg></button></td></tr>';
    }).join('') : '<tr><td colspan="10" class="empty-cell">暂无客户，点击「新增客户」或「Excel 导入」开始录入</td></tr>';

    $$('.tier-card').forEach(function (card, i) {
      if (TIERS[i]) $('strong', card).textContent = state.customers.filter(function (c) { return c.tier === TIERS[i]; }).length;
    });
    renderCustomerTodos();
    updateBindSelect();
  }

  function renderCustomerTodos() {
    var groups = [
      { title: '每日回访', match: function (c) { return c.nextFollow && c.nextFollow <= Store.today() && c.tier !== '成交老客户'; } },
      { title: '催尾款', match: function (c) { return state.orders.some(function (o) { return o.customer === c.name && o.paid > 0 && o.paid < 100; }); } },
      { title: '样品跟进', match: function (c) { return (c.tags || []).indexOf('需样品') >= 0; } },
      { title: '老客唤醒', match: function (c) { return c.tier === '沉睡客户'; } }
    ];
    var html = groups.map(function (g) {
      var list = state.customers.filter(g.match);
      return '<div class="todo-group"><div class="todo-group-title">' + g.title + ' <span class="count">' + list.length + '</span></div>' +
        (list.length ? list.slice(0, 4).map(function (c) {
          return '<div class="todo-line"><label class="check"><input type="checkbox"><span></span></label><span>' + esc(c.name) + ' · ' + esc(c.country || '') + '</span><button class="mini-link" data-customer="' + c.id + '">查看</button></div>';
        }).join('') : '<div class="todo-line muted">暂无待办</div>') + '</div>';
    }).join('');
    var container = $('.todo-groups');
    if (container) container.innerHTML = html;
  }

  function renderTags() {
    var box = $('.tag-manage');
    if (!box) return;
    box.innerHTML = state.tags.map(function (t) {
      return '<span class="tag-manage-item">' + esc(t) + ' <button data-del-tag="' + esc(t) + '" title="删除标签">×</button></span>';
    }).join('') + '<span class="tag-add" data-action="newTag">+ 添加</span>';
  }

  function openCustomerProfile(id) {
    var c = state.customers.find(function (x) { return x.id === id; });
    if (!c) return;
    var events = c.events || [];
    var html = '<div class="profile-info"><strong>' + esc(c.name) + '</strong><span>' + esc(c.country || '') + ' · ' + esc(c.contact || '') + ' · ' + esc(c.email || '') + '</span>' +
      '<span>分层：' + esc(c.tier || '未分层') + ' ｜ 下次回访：' + esc(c.nextFollow || '未设置') + '</span></div>' +
      '<div class="profile-title">沟通 / 询盘 / 报价 / 样品记录</div>' +
      '<div class="profile-events">' + (events.length ? events.slice().reverse().map(function (e) {
        return '<div class="profile-event"><span class="badge badge-light">' + esc(e.type) + '</span><div><strong>' + esc(e.text) + '</strong><small>' + esc(e.at) + '</small></div></div>';
      }).join('') : '<div class="empty-cell">暂无记录</div>') + '</div>' +
      '<div class="profile-add"><select id="evType"><option>沟通</option><option>询盘</option><option>报价</option><option>样品</option></select>' +
      '<input id="evText" placeholder="记录内容，例如：发送 3D 睫毛报价单"><button class="btn btn-dark btn-sm" id="evAdd">添加记录</button></div>';
    openModal('客户档案 · ' + c.name, html);
    $('#evAdd').onclick = function () {
      var text = $('#evText').value.trim();
      if (!text) return toast('请填写记录内容', 'error');
      var ev = { type: $('#evType').value, text: text, at: Store.today() };
      var updated = Object.assign({}, c, { events: (c.events || []).concat([ev]), lastContact: Store.today() });
      Store.put('customers', updated).then(function () { closeModal(); toast('记录已存入客户档案'); });
    };
  }

  /* ================= 渲染：订单 ================= */
  function renderOrders() {
    var rows = state.orders.filter(function (o) { return state.stage === '全部' || o.stage === state.stage; });
    var body = $('#orderBody');
    if (!body) return;
    body.innerHTML = rows.length ? rows.map(function (o) {
      var paid = num(o.paid);
      return '<tr>' +
        '<td><strong>' + esc(o.no) + '</strong>' + (o.demo ? ' <span class="demo-tag">演示</span>' : '') + '</td>' +
        '<td>' + esc(o.customer || '—') + '</td><td>' + esc(o.product || '—') + '</td>' +
        '<td>' + (num(o.amount) ? '$ ' + money(o.amount) : '待报价') + '</td>' +
        '<td><div class="pay-bar"><i style="width:' + paid + '%"></i></div><small>' + paid + '%' + (paid > 0 && paid < 100 ? ' · 待尾款' : '') + '</small></td>' +
        '<td>' + esc(o.delivery || '—') + '</td><td>' + esc(o.forwarder || '—') + '</td>' +
        '<td><span class="dot-tag ' + (o.customs === '已备齐' || o.customs === '已归档' ? 'green' : '') + '">' + esc(o.customs || '未开始') + '</span></td>' +
        '<td>' + (o.trackingNo ? '<button class="mini-link" data-track="' + o.id + '">' + esc(o.trackingNo) + '</button>' : '—') + '</td>' +
        '<td><span class="badge ' + (o.stage === '已完结归档' ? 'badge-light' : o.stage === '排产生产' ? 'badge-dark' : 'badge-gray') + '">' + esc(o.stage) + '</span></td>' +
        '<td class="op-cell"><button class="icon-btn" data-edit-order="' + o.id + '" title="编辑"><svg class="ico ico-sm"><use href="#i-edit"/></svg></button>' +
        '<button class="icon-btn danger" data-del-order="' + o.id + '" title="删除"><svg class="ico ico-sm"><use href="#i-trash"/></svg></button></td></tr>';
    }).join('') : '<tr><td colspan="11" class="empty-cell">该节点暂无订单</td></tr>';

    $$('.stage-tab').forEach(function (tab) {
      var n = state.stage === '全部' ? state.orders.length : state.orders.filter(function (o) { return o.stage === tab.dataset.stage; }).length;
      var sp = $('span', tab); if (sp) sp.textContent = n;
    });
    renderLogistics();
  }

  function renderLogistics() {
    var tracked = state.orders.filter(function (o) { return o.trackingNo; });
    var box = $('.track-box');
    if (!box || !tracked.length) return;
    var o = tracked[0];
    var steps = o.trackingSteps || [];
    box.innerHTML = '<div class="track-head"><div><strong>' + esc(o.trackingNo) + '</strong><span>' + esc(o.customer || '') + ' · ' + esc(o.forwarder || '') + '</span></div>' +
      '<span class="badge badge-dark">' + esc(o.stage) + '</span></div>' +
      '<ol class="track-steps">' + (steps.length ? steps.map(function (s, i) {
        return '<li class="' + (i === steps.length - 1 ? 'current' : 'done') + '"><i></i><div><strong>' + esc(s.text) + '</strong><span>' + esc(s.at) + '</span></div></li>';
      }).join('') : '<li class="current"><i></i><div><strong>已录入单号，等待节点更新</strong><span>点击「新增节点」记录轨迹</span></div></li>') +
      '<li><i></i><div><strong>客户签收</strong><span>待更新</span></div></li></ol>';
  }

  function openTracking(id) {
    var o = state.orders.find(function (x) { return x.id === id; });
    if (!o) {
      var opts = state.orders.map(function (x) { return '<option value="' + x.id + '">' + esc(x.no) + ' · ' + esc(x.customer || '') + '</option>'; }).join('');
      openModal('录入物流单号', '<label class="form-field"><span>选择订单</span><select id="trackOrderSel">' + opts + '</select></label>' +
        '<label class="form-field"><span>物流单号</span><input id="trackNoInput" placeholder="例如 MAEU1234567"></label>' +
        '<p class="form-hint">轨迹节点为手动录入；如需自动抓取，需接入货代/17TRACK 等接口（需密钥，暂未接入）。</p>',
        '<button class="btn btn-outline" data-modal="cancel">取消</button><button class="btn btn-dark" data-modal="save">保存</button>');
      $('[data-modal="save"]', $('#modalFoot')).onclick = function () {
        var sel = $('#trackOrderSel').value, no = $('#trackNoInput').value.trim();
        if (!no) return toast('请填写物流单号', 'error');
        var order = state.orders.find(function (x) { return x.id === sel; });
        Store.put('orders', Object.assign({}, order, { trackingNo: no })).then(function () { closeModal(); toast('物流单号已录入'); });
      };
      $('[data-modal="cancel"]', $('#modalFoot')).onclick = closeModal;
      return;
    }
    var steps = o.trackingSteps || [];
    openModal('物流轨迹 · ' + o.no,
      '<div class="profile-info"><strong>' + esc(o.trackingNo) + '</strong><span>' + esc(o.customer || '') + ' · ' + esc(o.forwarder || '') + '</span></div>' +
      '<div class="profile-events">' + (steps.length ? steps.slice().reverse().map(function (s) {
        return '<div class="profile-event"><span class="badge badge-light">节点</span><div><strong>' + esc(s.text) + '</strong><small>' + esc(s.at) + '</small></div></div>';
      }).join('') : '<div class="empty-cell">暂无节点</div>') + '</div>' +
      '<div class="profile-add"><input id="trackText" placeholder="新节点描述，例如：已到港待清关"><button class="btn btn-dark btn-sm" id="trackAdd">新增节点</button></div>',
      '<button class="btn btn-outline" data-modal="cancel">关闭</button>');
    $('#trackAdd').onclick = function () {
      var text = $('#trackText').value.trim();
      if (!text) return toast('请填写节点描述', 'error');
      var next = (o.trackingSteps || []).concat([{ at: Store.today(), text: text }]);
      Store.put('orders', Object.assign({}, o, { trackingSteps: next })).then(function () {
        closeModal(); toast('节点已记录，并生成客户同步待办');
        return Store.put('tasks', { text: '同步物流进度给 ' + (o.customer || o.no) + '：' + text, date: Store.today(), done: false, category: '物流提醒' });
      });
    };
    $('[data-modal="cancel"]', $('#modalFoot')).onclick = closeModal;
  }

  /* ================= 渲染：日程 ================= */
  function renderTasks() {
    var rows = state.tasks.filter(function (t) { return t.date === state.taskDate; });
    var list = $('#taskList');
    if (list) {
      list.innerHTML = rows.length ? rows.map(function (t) {
        return '<li><label class="check"><input type="checkbox" data-task-check="' + t.id + '"' + (t.done ? ' checked' : '') + '><span></span></label>' +
          '<div class="task-main' + (t.done ? ' done' : '') + '"><strong>' + esc(t.text) + '</strong><em>' + esc(t.category || '外贸工作') + ' · ' + esc(t.date) + '</em></div>' +
          '<button class="icon-btn danger" data-del-task="' + t.id + '" title="删除"><svg class="ico ico-sm"><use href="#i-trash"/></svg></button></li>';
      }).join('') : '<li class="empty-cell">该日暂无待办</li>';
      var done = rows.filter(function (t) { return t.done; }).length;
      var p = $('.date-progress'); if (p) p.textContent = '已完成 ' + done + ' / ' + rows.length;
    }
    var d = $('#scheduleDate'); if (d) d.textContent = state.taskDate;

    var preview = $('#todoPreview');
    if (preview) {
      var todayRows = state.tasks.filter(function (t) { return t.date === Store.today(); }).slice(0, 6);
      preview.innerHTML = todayRows.length ? todayRows.map(function (t) {
        return '<li><label class="check"><input type="checkbox" data-task-check="' + t.id + '"' + (t.done ? ' checked' : '') + '><span></span></label>' +
          '<div class="todo-main' + (t.done ? ' done' : '') + '"><strong>' + esc(t.text) + '</strong><em>' + esc(t.category || '外贸工作') + '</em></div>' +
          '<span class="pill ' + (t.done ? 'pill-solid' : 'pill-outline') + '">' + (t.done ? '已完成' : '今天') + '</span></li>';
      }).join('') : '<li class="empty-cell">今天暂无待办</li>';
    }
  }

  function rolloverTasks() {
    var todayStr = Store.today();
    return Store.getSetting('lastRollover', '').then(function (last) {
      if (last === todayStr) return;
      return Store.getAll('tasks').then(function (tasks) {
        return Promise.all(tasks.filter(function (t) { return !t.done && t.date < todayStr; }).map(function (t) {
          return Store.put('tasks', Object.assign({}, t, { date: todayStr, rolled: true }));
        }));
      }).then(function () { return Store.setSetting('lastRollover', todayStr); });
    });
  }

  function renderGoals() {
    var g = state.goals[state.goalPeriod] || {};
    var cfg = [
      { k: 'customers', l: '开发客户数', unit: '位' }, { k: 'inquiries', l: '询盘量', unit: '条' },
      { k: 'dealAmount', l: '成交总额', unit: 'USD' }, { k: 'received', l: '回款额度', unit: 'USD' }
    ];
    var items = $$('.goal-item');
    cfg.forEach(function (c, i) {
      var el = items[i]; if (!el) return;
      var target = num(g[c.k]);
      var actual = c.k === 'customers' ? state.customers.length
        : c.k === 'inquiries' ? sum(state.ledger, 'inquiries')
        : c.k === 'dealAmount' ? sum(state.ledger, 'dealAmount') : sum(state.ledger, 'received');
      var pct = target ? Math.min(100, Math.round(actual / target * 100)) : 0;
      $('.goal-top strong', el).textContent = (c.unit === 'USD' ? money(actual) : actual) + ' / ' + (target ? money(target) : '目标待设置') + ' ' + c.unit;
      $('.progress-fill', el).style.width = pct + '%';
      var days = state.goalPeriod === 'week' ? 7 : 30;
      $('small', el).textContent = target ? '每日拆解：约 ' + (c.unit === 'USD' ? money(Math.round(target / days)) : Math.round(target / days * 10) / 10) + ' ' + c.unit : '每日拆解：先设置目标';
    });
  }

  /* ================= 渲染：台账与收益 ================= */
  function renderLedger() {
    var body = $('#ledgerBody');
    if (!body) return;
    var rows = state.ledger.slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    body.innerHTML = rows.length ? rows.map(function (r) {
      return '<tr><td>' + esc(r.date) + '</td><td>' + num(r.inquiries) + '</td><td>' + num(r.prospects) + '</td><td>' + num(r.quotes) + '</td>' +
        '<td>' + money(r.dealAmount) + '</td><td>' + money(r.received) + '</td><td>' + esc(r.supplier || '—') + '</td>' +
        '<td class="op-cell"><button class="icon-btn" data-edit-ledger="' + r.id + '" title="编辑"><svg class="ico ico-sm"><use href="#i-edit"/></svg></button>' +
        '<button class="icon-btn danger" data-del-ledger="' + r.id + '" title="删除"><svg class="ico ico-sm"><use href="#i-trash"/></svg></button></td></tr>';
    }).join('') : '<tr><td colspan="8" class="empty-cell">暂无台账记录</td></tr>';

    var month = Store.today().slice(0, 7);
    var mrows = rows.filter(function (r) { return String(r.date).indexOf(month) === 0; });
    var received = sum(mrows, 'received'), deal = sum(mrows, 'dealAmount');
    var profit = Math.round(received * state.profitRate);
    var cards = $$('.rev-card');
    if (cards[0]) $('.rev-card-value', cards[0]).textContent = '$ ' + money(received);
    if (cards[1]) { $('.rev-card-value', cards[1]).textContent = '$ ' + money(profit); $('.rev-card-foot', cards[1]).textContent = '利润率 ' + Math.round(state.profitRate * 100) + '% · 可在数据管理修改'; }
    if (cards[2]) $('.rev-card-value', cards[2]).innerHTML = state.orders.filter(function (o) { return o.stage === '已完结归档'; }).length + ' <span class="kpi-unit">单</span>';
    var target = num((state.goals.month || {}).received);
    var gp = $('.goal-progress-section');
    if (gp) {
      $('.goal-top strong', gp).textContent = '$ ' + money(received) + ' / ' + (target ? '$ ' + money(target) : '$ 目标待设置');
      $('.progress-fill', gp).style.width = (target ? Math.min(100, Math.round(received / target * 100)) : 0) + '%';
      $('.progress-meta span', gp).textContent = target ? '已完成 ' + (received / target * 100).toFixed(1) + '%' : '先在日程计划设置月度目标';
    }
  }

  function renderDashboard() {
    var todayTasks = state.tasks.filter(function (t) { return t.date === Store.today(); });
    var kpis = $$('.kpi-card');
    if (kpis[0]) { $('.kpi-value', kpis[0]).innerHTML = todayTasks.length + '<span class="kpi-unit">项</span>'; $('.kpi-foot', kpis[0]).textContent = todayTasks.filter(function (t) { return t.done; }).length + ' 项已完成 · ' + todayTasks.filter(function (t) { return !t.done; }).length + ' 项待处理'; }
    if (kpis[1]) { $('.kpi-value', kpis[1]).innerHTML = sum(state.ledger.filter(function (r) { return r.date === Store.today(); }), 'inquiries') + '<span class="kpi-unit">条</span>'; $('.kpi-foot', kpis[1]).textContent = '来自每日业务台账'; }
    if (kpis[2]) { $('.kpi-value', kpis[2]).innerHTML = state.customers.filter(function (c) { return c.tier === '意向洽谈客户'; }).length + '<span class="kpi-unit">位</span>'; $('.kpi-foot', kpis[2]).textContent = '洽谈中 · 待跟进'; }
    if (kpis[3]) { $('.kpi-value', kpis[3]).textContent = '$ ' + money(sum(state.ledger, 'received')); $('.kpi-foot', kpis[3]).textContent = 'USD · 累计回款'; }

    var target = num((state.goals.month || {}).received);
    var got = sum(state.ledger, 'received');
    if ($('#revTarget')) $('#revTarget').textContent = target ? '$ ' + money(target) : '$ 目标待设置';
    var fill = $('.revenue-mini .progress-fill'); if (fill) fill.style.width = (target ? Math.min(100, Math.round(got / target * 100)) : 0) + '%';
    var meta = $('.revenue-mini .progress-meta span'); if (meta) meta.textContent = target ? '已完成 ' + Math.round(got / target * 100) + '%' : '目标未设置';
    var mini = $$('.mini-stats strong');
    if (mini[0]) mini[0].textContent = state.orders.length;
    if (mini[1]) mini[1].textContent = '$ ' + money(Math.round(got * state.profitRate));
    if (mini[2]) mini[2].textContent = '$ ' + money(got);

    $$('.status-strip div').forEach(function (d, i) {
      var s = $('span', d); if (s && STAGES[i]) s.textContent = state.orders.filter(function (o) { return o.stage === STAGES[i]; }).length;
    });
  }

  function renderAll() {
    renderCustomers(); renderTags(); renderOrders(); renderTasks();
    renderGoals(); renderLedger(); renderDashboard();
    var hasDemo = ['customers', 'orders', 'ledger'].some(function (s) {
      return state[s === 'customers' ? 'customers' : s === 'orders' ? 'orders' : 'ledger'].some(function (r) { return r.demo; });
    });
    $$('.demo-hint').forEach(function (el) { el.style.display = hasDemo ? '' : 'none'; });
  }

  /* ================= 翻译 ================= */
  function updateBindSelect() {
    var sel = $('#tpBind'); if (!sel) return;
    var current = sel.value;
    sel.innerHTML = '<option>不绑定客户</option>' + state.customers.map(function (c) {
      return '<option>' + esc(c.name) + ' · ' + esc(c.country || '') + '</option>';
    }).join('');
    sel.value = current;
  }

  function doTranslate() {
    var text = (($('#tpInput') && $('#tpInput').value) || '').trim();
    if (!text) return toast('请输入要翻译的内容', 'error');
    var sels = $$('.tp-select', $('#translatePanel'));
    var from = (sels[0].value.match(/\b(EN|FR|DE|ES|ZH)\b/) || ['EN'])[0];
    var to = (sels[1].value.match(/\b(ZH|EN|FR|DE|ES)\b/) || ['ZH'])[0];
    var out = $('#tpOutputText');
    var local = Knowledge.localTranslate(text, from, to);
    if (local) {
      out.textContent = local + '\n（本地词典匹配）';
      saveTranslation(text, local, from, to);
    } else {
      out.textContent = '正在翻译…';
      Knowledge.onlineTranslate(text, from, to).then(function (res) {
        out.textContent = res + '\n（在线翻译）';
        saveTranslation(text, res, from, to);
      }).catch(function () {
        out.textContent = '未能自动翻译（离线或接口不可用）。可手动填写译文后再保存记录。';
        toast('在线翻译不可用，已降级提示', 'error');
      });
    }
  }

  function saveTranslation(src, dst, from, to) {
    var bind = ($('#tpBind') && $('#tpBind').value) || '不绑定客户';
    Store.put('translations', { source: src, result: dst, from: from, to: to, bind: bind }).then(function () {
      toast('翻译记录已保存' + (bind !== '不绑定客户' ? '并绑定客户' : ''));
    });
  }

  function renderTranslationHistory() {
    var box = $('.tp-history');
    if (!box || !state.translations.length) return;
    var head = '<div class="tp-history-head"><strong>翻译记录</strong><span>自动绑定客户留存</span></div>';
    box.innerHTML = head + state.translations.slice(0, 8).map(function (t) {
      return '<div class="tp-history-item"><div class="th-top"><span class="badge badge-light">' + esc(t.from) + ' → ' + esc(t.to) + '</span><small>' + esc(String(t.createdAt || '').slice(5, 10)) + '</small></div>' +
        '<p>' + esc(t.source) + '</p><div class="th-bottom">' + esc(t.result) + '</div>' +
        '<div class="th-bind">绑定：' + esc(t.bind || '不绑定客户') + '</div></div>';
    }).join('');
  }

  /* ================= 答疑 ================= */
  function appendMsg(role, html) {
    var div = document.createElement('div');
    div.className = 'msg ' + role;
    div.innerHTML = html;
    $('#qaThread').appendChild(div);
    $('#qaThread').scrollTop = $('#qaThread').scrollHeight;
  }

  function formatAnswer(res) {
    if (!res.found) return '<p>' + esc(res.text).replace(/\n/g, '<br>') + '</p>';
    var h = '<p><strong>' + esc(res.question) + '</strong></p><ol class="answer-steps">' +
      res.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>';
    if (res.template) h += '<div class="answer-block"><b>可复制话术（本周版本）</b><pre>' + esc(res.template) + '</pre></div>';
    if (res.note) h += '<div class="answer-note">' + esc(res.note) + '</div>';
    return h;
  }

  function sendQA(question) {
    var q = question || ($('#qaInput') && $('#qaInput').value.trim());
    if (!q) return;
    appendMsg('user', '<p>' + esc(q) + '</p>');
    var res = Knowledge.answer(q, state.qaCategory);
    appendMsg('assistant', formatAnswer(res));
    if ($('#qaInput')) $('#qaInput').value = '';
    Store.put('qaHistory', { question: q, category: res.category, found: res.found });
  }

  /* ================= 数据管理面板 ================= */
  function openDataPanel() {
    var st = Store.getSyncState();
    var html = '<div class="data-panel">' +
      '<div class="data-row"><div><strong>磁盘镜像</strong><p>' + (st.hasHandle ? (st.lastSync ? '最近同步：' + esc(st.lastSync.slice(0, 19).replace('T', ' ')) : '已授权，等待同步') : '尚未授权目录，数据保存在浏览器本地') + '</p></div>' +
      '<button class="btn btn-dark btn-sm" data-action="connectDisk">' + (st.hasHandle ? '重新同步' : '授权文件夹') + '</button></div>' +
      (st.hasHandle ? '<div class="data-row"><div><strong>重新授权</strong><p>浏览器重启后需再次点击以恢复写入权限</p></div><button class="btn btn-outline btn-sm" data-action="resumeDisk">恢复授权</button></div>' : '') +
      '<div class="data-row"><div><strong>导出备份</strong><p>导出全部数据为 JSON 文件</p></div><button class="btn btn-outline btn-sm" data-action="exportData">导出 JSON</button></div>' +
      '<div class="data-row"><div><strong>导入备份</strong><p>从 JSON 文件恢复（不会自动删除现有数据）</p></div><button class="btn btn-outline btn-sm" data-action="importBackup">选择文件</button></div>' +
      '<div class="data-row"><div><strong>利润率设置</strong><p>当前 ' + Math.round(state.profitRate * 100) + '% · 用于收益看板估算</p></div><button class="btn btn-outline btn-sm" data-action="editProfit">修改</button></div>' +
      '<div class="data-row"><div><strong>载入演示数据</strong><p>仅在完全空白时加载一批标注「演示」的示例，方便预览界面；你的真实客户不会被系统虚构或覆盖</p></div><button class="btn btn-outline btn-sm" data-action="loadDemo">载入演示</button></div>' +
      '<div class="data-row danger-row"><div><strong>清空演示数据</strong><p>仅删除标注「演示」的条目，不影响你录入的数据</p></div><button class="btn btn-outline btn-sm" data-action="clearDemo">清空演示</button></div>' +
      '<div class="data-row"><div><strong>存储说明</strong><p>浏览器 IndexedDB 为唯一数据源；磁盘文件是镜像副本，不会反向覆盖。金融/客户敏感数据请自行做好备份。</p></div></div>' +
      '</div>';
    openModal('数据管理 / 磁盘同步', html);
    $('[data-modal="cancel"]', $('#modalFoot')).onclick = closeModal;
  }

  function updateSyncStatus() {
    var el = $('#localStatus'); if (!el) return;
    var st = Store.getSyncState();
    $('span:last-child', el).textContent = st.hasHandle ? '已授权磁盘目录 · 自动同步中' : '数据保存在本机 · 待授权磁盘目录';
  }

  /* ================= 动作分发 ================= */
  function handleAction(action, el) {
    switch (action) {
      case 'newCustomer':
        openModal('新增客户', formHTML(CUSTOMER_FIELDS, { tier: '新潜在客户' }),
          '<button class="btn btn-outline" data-modal="cancel">取消</button><button class="btn btn-dark" data-modal="save">保存</button>');
        $('[data-modal="save"]', $('#modalFoot')).onclick = function () { saveForm('customers', CUSTOMER_FIELDS); };
        $('[data-modal="cancel"]', $('#modalFoot')).onclick = closeModal;
        break;
      case 'importCustomers':
        pickFile('.csv,.txt', function (file) {
          Store.csvToCustomers(file).then(function (r) {
            toast('成功导入 ' + r.added + ' 条' + (r.rejected.length ? '，拒绝 ' + r.rejected.length + ' 条（必填缺失）' : ''));
            if (r.rejected.length) console.warn('被拒绝的脏数据', r.rejected);
          }).catch(function (e) { toast(e.message, 'error'); });
        });
        break;
      case 'newTag':
        openModal('新增客户标签', '<label class="form-field"><span>标签名称</span><input id="tagName" placeholder="例如：展会客户"></label>',
          '<button class="btn btn-outline" data-modal="cancel">取消</button><button class="btn btn-dark" data-modal="save">保存</button>');
        $('[data-modal="save"]', $('#modalFoot')).onclick = function () {
          var v = $('#tagName').value.trim(); if (!v) return toast('请输入标签名称', 'error');
          if (state.tags.indexOf(v) >= 0) return toast('标签已存在', 'error');
          Store.setSetting('tags', state.tags.concat([v])).then(function () { closeModal(); toast('标签已添加'); });
        };
        $('[data-modal="cancel"]', $('#modalFoot')).onclick = closeModal;
        break;
      case 'newOrder':
        openModal('新增询盘 / 订单', formHTML(ORDER_FIELDS, { stage: '新询盘', customs: '未开始', paid: 0 }),
          '<button class="btn btn-outline" data-modal="cancel">取消</button><button class="btn btn-dark" data-modal="save">保存</button>');
        $('[data-modal="save"]', $('#modalFoot')).onclick = function () { saveForm('orders', ORDER_FIELDS); };
        $('[data-modal="cancel"]', $('#modalFoot')).onclick = closeModal;
        break;
      case 'trackOrder': openTracking(); break;
      case 'qaSend': sendQA(); break;
      case 'editGoals':
        var cur = state.goals[state.goalPeriod] || {};
        var f = [
          { k: 'customers', l: '开发客户数', type: 'number' }, { k: 'inquiries', l: '询盘量', type: 'number' },
          { k: 'dealAmount', l: '成交总额 (USD)', type: 'number' }, { k: 'received', l: '回款额度 (USD)', type: 'number' }
        ];
        openModal('设置' + (state.goalPeriod === 'week' ? '本周' : '本月') + '目标', formHTML(f, cur),
          '<button class="btn btn-outline" data-modal="cancel">取消</button><button class="btn btn-dark" data-modal="save">保存并拆解</button>');
        $('[data-modal="save"]', $('#modalFoot')).onclick = function () {
          state.goals[state.goalPeriod] = readForm(f);
          saveGoals().then(function () { closeModal(); toast('目标已保存并拆解到每日'); });
        };
        $('[data-modal="cancel"]', $('#modalFoot')).onclick = closeModal;
        break;
      case 'newLedger':
        openModal('新增每日业务台账', formHTML(LEDGER_FIELDS, { date: Store.today() }),
          '<button class="btn btn-outline" data-modal="cancel">取消</button><button class="btn btn-dark" data-modal="save">保存</button>');
        $('[data-modal="save"]', $('#modalFoot')).onclick = function () { saveForm('ledger', LEDGER_FIELDS); };
        $('[data-modal="cancel"]', $('#modalFoot')).onclick = closeModal;
        break;
      case 'clearLedger':
        confirmAction('清空历史记录', '将删除全部每日业务台账记录（不可恢复）。确定继续吗？', function () {
          Store.clear('ledger').then(function () { toast('台账已清空'); });
        });
        break;
      case 'doTranslate': doTranslate(); break;
      case 'openData': openDataPanel(); break;
      case 'connectDisk':
        Store.connectDisk().then(function (name) { toast('已授权目录：' + name + '，数据将自动同步'); updateSyncStatus(); })
          .catch(function (e) { toast(e.message, 'error'); });
        break;
      case 'resumeDisk':
        Store.requestDiskResume().then(function (name) { toast('已恢复写入：' + name); updateSyncStatus(); })
          .catch(function (e) { toast(e.message, 'error'); });
        break;
      case 'exportData':
        Store.exportJSON().then(function () { toast('备份文件已下载'); }).catch(function (e) { toast(e.message, 'error'); });
        break;
      case 'importBackup':
        pickFile('.json', function (file) {
          confirmAction('导入备份', '导入会把备份中的数据追加到当前工作台，可能出现重复。确定继续吗？', function () {
            Store.importJSON(file).then(function () { toast('备份已导入'); }).catch(function (e) { toast(e.message, 'error'); });
          });
        });
        break;
      case 'editProfit':
        openModal('利润率设置', '<label class="form-field"><span>利润率 %（用于收益看板估算）</span><input type="number" id="profitInput" value="' + Math.round(state.profitRate * 100) + '"></label>',
          '<button class="btn btn-outline" data-modal="cancel">取消</button><button class="btn btn-dark" data-modal="save">保存</button>');
        $('[data-modal="save"]', $('#modalFoot')).onclick = function () {
          var v = num($('#profitInput').value) / 100;
          Store.setSetting('profitRate', v).then(function () { closeModal(); toast('利润率已更新'); });
        };
        $('[data-modal="cancel"]', $('#modalFoot')).onclick = closeModal;
        break;
      case 'loadDemo':
        seedDemo().then(function (added) {
          toast(added ? '演示数据已载入，可在各页面预览，随时清空' : '检测到已有数据，未载入演示（避免覆盖或混入你的真实资料）');
        }).catch(function (e) { toast('载入失败：' + e.message, 'error'); });
        break;
      case 'clearDemo':
        confirmAction('清空演示数据', '仅删除标注「演示」的客户、订单、待办与台账，你录入的数据不受影响。确定继续吗？', function () {
          Promise.all(['customers', 'orders', 'tasks', 'ledger'].map(function (s) {
            return Store.getAll(s).then(function (rows) {
              return Promise.all(rows.filter(function (r) { return r.demo; }).map(function (r) { return Store.remove(s, r.id); }));
            });
          })).then(function () { toast('演示数据已清空'); });
        });
        break;
    }
  }

  function pickFile(accept, cb) {
    var input = document.createElement('input');
    input.type = 'file'; input.accept = accept;
    input.onchange = function () { if (input.files[0]) cb(input.files[0]); };
    input.click();
  }

  /* ================= 事件绑定 ================= */
  function bindEvents() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest('[data-action]');
      if (a) { handleAction(a.dataset.action, a); return; }

      var c = e.target.closest('[data-customer]');
      if (c) { openCustomerProfile(c.dataset.customer); return; }

      var ec = e.target.closest('[data-edit-customer]');
      if (ec) { editRecord('customers', CUSTOMER_FIELDS, ec.dataset.editCustomer, '编辑客户'); return; }

      var dc = e.target.closest('[data-del-customer]');
      if (dc) {
        confirmAction('删除客户', '删除后该客户档案与记录将一并移除，不可恢复。确定删除吗？', function () {
          Store.remove('customers', dc.dataset.delCustomer).then(function () { toast('客户已删除'); });
        }); return;
      }

      var eo = e.target.closest('[data-edit-order]');
      if (eo) { editRecord('orders', ORDER_FIELDS, eo.dataset.editOrder, '编辑订单'); return; }

      var dord = e.target.closest('[data-del-order]');
      if (dord) {
        confirmAction('删除订单', '删除后该订单及物流节点不可恢复。确定删除吗？', function () {
          Store.remove('orders', dord.dataset.delOrder).then(function () { toast('订单已删除'); });
        }); return;
      }

      var tr = e.target.closest('[data-track]');
      if (tr) { openTracking(tr.dataset.track); return; }

      var el = e.target.closest('[data-edit-ledger]');
      if (el) { editRecord('ledger', LEDGER_FIELDS, el.dataset.editLedger, '编辑台账'); return; }

      var dl = e.target.closest('[data-del-ledger]');
      if (dl) {
        confirmAction('删除台账记录', '该条记录将被删除，不可恢复。确定继续吗？', function () {
          Store.remove('ledger', dl.dataset.delLedger).then(function () { toast('记录已删除'); });
        }); return;
      }

      var dt = e.target.closest('[data-del-task]');
      if (dt) { Store.remove('tasks', dt.dataset.delTask).then(function () { toast('待办已删除'); }); return; }

      var dtag = e.target.closest('[data-del-tag]');
      if (dtag) {
        Store.setSetting('tags', state.tags.filter(function (t) { return t !== dtag.dataset.delTag; }))
          .then(function () { toast('标签已删除，客户身上的标签不受影响'); }); return;
      }

      var m = e.target.closest('[data-modal="cancel"]');
      if (m) { closeModal(); return; }

      var tier = e.target.closest('.tier-card');
      if (tier) {
        state.tier = tier.dataset.tier === state.tier ? '全部' : tier.dataset.tier;
        $$('.tier-card').forEach(function (x) { x.classList.toggle('active', x.dataset.tier === state.tier); });
        renderCustomers(); return;
      }

      var stage = e.target.closest('.stage-tab');
      if (stage) {
        state.stage = stage.dataset.stage;
        $$('.stage-tab').forEach(function (x) { x.classList.toggle('active', x === stage); });
        renderOrders(); return;
      }

      var topic = e.target.closest('.qa-topic');
      if (topic) {
        state.qaCategory = topic.textContent.trim();
        $$('.qa-topic').forEach(function (x) { x.classList.toggle('active', x === topic); });
        toast('已限定分类：' + state.qaCategory); return;
      }

      var gt = e.target.closest('.goal-tabs button');
      if (gt) {
        state.goalPeriod = gt.textContent.indexOf('周') >= 0 ? 'week' : 'month';
        $$('.goal-tabs button').forEach(function (x) { x.classList.toggle('active', x === gt); });
        renderGoals(); return;
      }

      var sug = e.target.closest('.msg-suggest button');
      if (sug) { sendQA(sug.textContent.trim()); return; }
    });

    document.addEventListener('change', function (e) {
      if (e.target.matches('[data-task-check]')) {
        var id = e.target.dataset.taskCheck;
        Store.get('tasks', id).then(function (t) { return Store.put('tasks', Object.assign({}, t, { done: e.target.checked })); });
      }
      if (e.target.matches('.search-box input')) renderCustomers();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        if (e.target.id === 'qaInput') { sendQA(); return; }
        if (e.target.id === 'newTaskInput') {
          var v = e.target.value.trim(); if (!v) return;
          Store.put('tasks', { text: v, date: state.taskDate, done: false, category: '外贸工作' }).then(function () { e.target.value = ''; toast('待办已添加'); });
          return;
        }
      }
      if (e.key === 'Escape') closeModal();
    });
  }

  /* ================= 页面 / 面板（外观阶段保留） ================= */
  function gotoPage(page) {
    if (!PAGE_META[page]) return;
    $$('.page').forEach(function (p) { p.classList.toggle('active', p.id === 'page-' + page); });
    $$('.nav-item').forEach(function (n) { n.classList.toggle('active', n.dataset.page === page); });
    $('#pageTitle').textContent = PAGE_META[page].title;
    $('#pageSub').textContent = PAGE_META[page].sub;
    $('.content').scrollTop = 0;
    sidebar.classList.remove('open'); scrim.classList.remove('show');
  }

  var sidebar, scrim, panel;
  function initShell() {
    sidebar = $('#sidebar'); scrim = $('#scrim'); panel = $('#translatePanel');
    $$('.nav-item').forEach(function (i) { i.addEventListener('click', function () { gotoPage(i.dataset.page); }); });
    $$('[data-goto]').forEach(function (b) { b.addEventListener('click', function () { gotoPage(b.dataset.goto); }); });
    $('#openTranslateBtn').addEventListener('click', function () { panel.classList.remove('collapsed'); if (innerWidth <= 1180) scrim.classList.add('show'); });
    $('#closeTranslateBtn').addEventListener('click', function () { panel.classList.add('collapsed'); scrim.classList.remove('show'); });
    $('#openDataBtn').addEventListener('click', openDataPanel);
    $('#menuToggle').addEventListener('click', function () { sidebar.classList.add('open'); scrim.classList.add('show'); });
    scrim.addEventListener('click', function () { sidebar.classList.remove('open'); scrim.classList.remove('show'); if (innerWidth <= 1180) panel.classList.add('collapsed'); });
    $('#modalClose').addEventListener('click', closeModal);
    $('#modalMask').addEventListener('click', function (e) { if (e.target === $('#modalMask')) closeModal(); });
    $('.swap-btn').addEventListener('click', function () {
      var s = $$('.tp-select', panel), a = s[0].value; s[0].value = s[1].value; s[1].value = a;
    });
  }

  /* ================= 时区时钟 ================= */
  function initClocks() {
    var ZONES = [
      { tz: 'Asia/Shanghai', city: '中国 · 北京', note: '你的工作时间', base: true },
      { tz: 'Europe/Paris', city: '法国 · 巴黎', note: 'Léa Beauty SARL' },
      { tz: 'Europe/Berlin', city: '德国 · 柏林', note: 'Hans Cosmetics GmbH' },
      { tz: 'Europe/Madrid', city: '西班牙 · 马德里', note: 'Maria Lashes SL' },
      { tz: 'Europe/London', city: '英国 · 伦敦', note: 'Emma Beauty Ltd' },
      { tz: 'Europe/Rome', city: '意大利 · 罗马', note: 'Sofia Lash Studio' },
      { tz: 'America/New_York', city: '美国东部 · 纽约', note: '北美市场' },
      { tz: 'America/Los_Angeles', city: '美国西部 · 洛杉矶', note: '北美市场' },
      { tz: 'Asia/Dubai', city: '阿联酋 · 迪拜', note: '中东市场' },
      { tz: 'Asia/Tokyo', city: '日本 · 东京', note: '亚太市场' }
    ];
    function pad(n) { return n < 10 ? '0' + n : '' + n; }
    function parts(tz, date) {
      var ps = new Intl.DateTimeFormat('zh-CN', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(date);
      var o = {}; ps.forEach(function (x) { if (x.type !== 'literal') o[x.type] = x.value; }); return o;
    }
    function offset(tz, date) {
      var ps = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(date);
      var o = {}; ps.forEach(function (x) { if (x.type !== 'literal') o[x.type] = x.value; });
      return Math.round((Date.UTC(+o.year, +o.month - 1, +o.day, parseInt(o.hour, 10) % 24, +o.minute, +o.second) - Math.floor(date.getTime() / 1000) * 1000) / 60000);
    }
    var grid = $('#tzGrid');
    ZONES.forEach(function (z) {
      var d = document.createElement('div');
      d.className = 'tz-card' + (z.base ? ' is-base' : '');
      d.innerHTML = '<div class="tz-card-head"><div><strong>' + z.city + '</strong><span>' + z.tz + '</span></div><span class="tz-status" data-r="s"></span></div>' +
        '<div class="tz-time"><span data-r="h">--:--</span><small data-r="sec">:--</small></div><div class="tz-date" data-r="d">—</div>' +
        '<div class="tz-foot"><span>与北京 <b data-r="diff">—</b></span><span>' + z.note + '</span></div>';
      grid.appendChild(d);
      z.el = { s: $('[data-r="s"]', d), h: $('[data-r="h"]', d), sec: $('[data-r="sec"]', d), d: $('[data-r="d"]', d), diff: $('[data-r="diff"]', d) };
    });
    function update() {
      var now = new Date(), baseOff = offset('Asia/Shanghai', now), work = [];
      ZONES.forEach(function (z) {
        var p = parts(z.tz, now), h = parseInt(p.hour, 10) % 24, isWork = h >= 9 && h < 18;
        z.el.h.textContent = pad(h) + ':' + pad(p.minute);
        z.el.sec.textContent = ':' + pad(p.second);
        z.el.d.textContent = p.year + '-' + p.month + '-' + p.day + ' · ' + p.weekday;
        z.el.s.textContent = isWork ? '工作时间' : '非工作时间';
        z.el.s.className = 'tz-status ' + (isWork ? 'work' : 'rest');
        if (z.base) {
          z.el.diff.textContent = '基准';
          $('#baseClock').textContent = pad(h) + ':' + pad(p.minute) + ':' + pad(p.second);
          $('#summaryBase').textContent = pad(h) + ':' + pad(p.minute);
          $('#summaryBaseDate').textContent = (+p.month) + '月' + (+p.day) + '日 · ' + p.weekday;
        } else {
          var df = Math.round((offset(z.tz, now) - baseOff) / 60);
          z.el.diff.textContent = (df > 0 ? '+' : '') + df + ' 小时';
          if (isWork) work.push(z);
        }
      });
      $('#summaryWork').textContent = work.length + ' / ' + (ZONES.length - 1);
      $('#contactNow').innerHTML = work.length ? work.map(function (z) {
        return '<div class="contact-row"><div><strong>' + z.city + '</strong><br><span>' + z.note + '</span></div><span class="mini-badge">可联系</span></div>';
      }).join('') : '<div class="empty-note">当前没有客户处于工作时间（09:00–18:00）</div>';
      $('#bestWindow').innerHTML = ZONES.filter(function (z) { return !z.base; }).map(function (z) {
        var d = Math.round((baseOff - offset(z.tz, now)) / 60);
        var s = ((9 + d) % 24 + 24) % 24, e = ((18 + d) % 24 + 24) % 24;
        return '<div class="best-row"><div><strong>' + z.city + '</strong><br><span>' + z.note + '</span></div><span class="mini-badge">' + pad(s) + ':00 – ' + pad(e) + ':00</span></div>';
      }).join('');
    }
    update(); setInterval(update, 1000);
  }

  /* ================= 启动 ================= */
  function init() {
    initShell(); bindEvents(); initClocks();
    var d = new Date(), wk = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
    $('#todayChip').textContent = d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 · 周' + wk;

    Store.init()
      .then(rolloverTasks)
      .then(loadState)
      .then(function () {
        renderAll(); renderTranslationHistory(); updateSyncStatus();
        gotoPage('dashboard');
        return Store.resumeDisk();
      })
      .then(function () { updateSyncStatus(); })
      .catch(function (e) { toast('初始化失败：' + e.message, 'error'); console.error(e); });

    Store.onChange(function () {
      clearTimeout(init._t);
      init._t = setTimeout(function () {
        loadState().then(function () { renderAll(); renderTranslationHistory(); });
      }, 120);
    });

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () {}); });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
