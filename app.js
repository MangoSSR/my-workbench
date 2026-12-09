/* ============================================================
   李颖的世界时钟 · 主程序（精简版 v2.0）
   - 只保留世界时钟：具体国家 + 工作时间 + 北京时间换算窗口
   - 无外部 API、无密钥、无数据上传，纯本地实时计算
   ============================================================ */
(function () {
  'use strict';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  /* ------------------------------------------------------------
     国家/城市清单：按外贸市场分区，work = 当地时间工作时段
     - workStart/workEnd：当地上班/下班小时（24 小时制）
     - workdays：正常工作日（1=周一 … 7=周日）；中东多为周日至周四
     - 时刻与夏令时全部由系统时区数据库计算，不写死时差
     ------------------------------------------------------------ */
  var ZONES = [
    /* 欧洲 */
    { tz: 'Europe/London',        city: '英国 · 伦敦',        tag: '欧洲', workStart: 9,  workEnd: 17, workdays: [1,2,3,4,5] },
    { tz: 'Europe/Paris',         city: '法国 · 巴黎',        tag: '欧洲', workStart: 9,  workEnd: 18, workdays: [1,2,3,4,5] },
    { tz: 'Europe/Berlin',        city: '德国 · 柏林',        tag: '欧洲', workStart: 9,  workEnd: 18, workdays: [1,2,3,4,5] },
    { tz: 'Europe/Madrid',        city: '西班牙 · 马德里',    tag: '欧洲', workStart: 9,  workEnd: 18, workdays: [1,2,3,4,5] },
    { tz: 'Europe/Rome',          city: '意大利 · 罗马',      tag: '欧洲', workStart: 9,  workEnd: 18, workdays: [1,2,3,4,5] },
    { tz: 'Europe/Amsterdam',     city: '荷兰 · 阿姆斯特丹',  tag: '欧洲', workStart: 9,  workEnd: 17, workdays: [1,2,3,4,5] },
    { tz: 'Europe/Warsaw',        city: '波兰 · 华沙',        tag: '欧洲', workStart: 9,  workEnd: 17, workdays: [1,2,3,4,5] },
    { tz: 'Europe/Brussels',      city: '比利时 · 布鲁塞尔',  tag: '欧洲', workStart: 9,  workEnd: 17, workdays: [1,2,3,4,5] },
    { tz: 'Europe/Moscow',        city: '俄罗斯 · 莫斯科',    tag: '欧洲', workStart: 9,  workEnd: 18, workdays: [1,2,3,4,5] },
    /* 北美 */
    { tz: 'America/New_York',     city: '美国 · 纽约（东部）', tag: '北美', workStart: 9,  workEnd: 17, workdays: [1,2,3,4,5] },
    { tz: 'America/Chicago',      city: '美国 · 芝加哥（中部）',tag: '北美', workStart: 9,  workEnd: 17, workdays: [1,2,3,4,5] },
    { tz: 'America/Denver',       city: '美国 · 丹佛（山地）', tag: '北美', workStart: 9,  workEnd: 17, workdays: [1,2,3,4,5] },
    { tz: 'America/Los_Angeles',  city: '美国 · 洛杉矶（西部）',tag: '北美', workStart: 9,  workEnd: 17, workdays: [1,2,3,4,5] },
    { tz: 'America/Toronto',      city: '加拿大 · 多伦多',    tag: '北美', workStart: 9,  workEnd: 17, workdays: [1,2,3,4,5] },
    /* 中东（工作日为周日至周四，周五周六休息） */
    { tz: 'Asia/Dubai',           city: '阿联酋 · 迪拜',      tag: '中东', workStart: 9,  workEnd: 18, workdays: [7,1,2,3,4] },
    { tz: 'Asia/Riyadh',          city: '沙特 · 利雅得',      tag: '中东', workStart: 9,  workEnd: 17, workdays: [7,1,2,3,4] },
    /* 亚太 */
    { tz: 'Asia/Tokyo',           city: '日本 · 东京',        tag: '亚太', workStart: 9,  workEnd: 18, workdays: [1,2,3,4,5] },
    { tz: 'Asia/Seoul',           city: '韩国 · 首尔',        tag: '亚太', workStart: 9,  workEnd: 18, workdays: [1,2,3,4,5] },
    { tz: 'Asia/Singapore',       city: '新加坡',             tag: '亚太', workStart: 9,  workEnd: 18, workdays: [1,2,3,4,5] },
    { tz: 'Asia/Kolkata',         city: '印度 · 孟买',        tag: '亚太', workStart: 10, workEnd: 19, workdays: [1,2,3,4,5] },
    { tz: 'Australia/Sydney',     city: '澳大利亚 · 悉尼',    tag: '亚太', workStart: 9,  workEnd: 17, workdays: [1,2,3,4,5] },
    /* 南美 */
    { tz: 'America/Sao_Paulo',    city: '巴西 · 圣保罗',      tag: '南美', workStart: 9,  workEnd: 18, workdays: [1,2,3,4,5] },
    { tz: 'America/Bogota',       city: '哥伦比亚 · 波哥大',  tag: '南美', workStart: 8,  workEnd: 17, workdays: [1,2,3,4,5] }
  ];

  var WEEK = ['日', '一', '二', '三', '四', '五', '六'];
  var WEEKDAY_NUM = { 'Sun': 7, 'Mon': 1, 'Tue': 2, 'Wed': 3, 'Thu': 4, 'Fri': 5, 'Sat': 6,
                      '周日': 7, '周一': 1, '周二': 2, '周三': 3, '周四': 4, '周五': 5, '周六': 6 };

  /* 取某时区当下的日期时间各字段 */
  function parts(tz, date) {
    var ps = new Intl.DateTimeFormat('zh-CN', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
    }).formatToParts(date);
    var o = {}; ps.forEach(function (x) { if (x.type !== 'literal') o[x.type] = x.value; });
    return o;
  }

  /* 某时区相对 UTC 的偏移（分钟）——用真实时区数据，自动跟随夏令时 */
  function offset(tz, date) {
    var p = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
    }).formatToParts(date);
    var o = {}; p.forEach(function (x) { if (x.type !== 'literal') o[x.type] = x.value; });
    var utcMs = Date.UTC(+o.year, +o.month - 1, +o.day, parseInt(o.hour, 10) % 24, +o.minute, +o.second);
    return Math.round((utcMs - Math.floor(date.getTime() / 1000) * 1000) / 60000);
  }

  function weekdayNum(p) { return WEEKDAY_NUM[p.weekday] || 1; }

  /* 判断此刻是否处于工作时间（含工作日判断） */
  function workState(z, p, h) {
    var wd = weekdayNum(p);
    var isWorkday = z.workdays.indexOf(wd) >= 0;
    var inHours = h >= z.workStart && h < z.workEnd;
    if (isWorkday && inHours) return { state: 'work', label: '工作中', isWorkday: true };
    if (!isWorkday) return { state: 'off', label: '休息日', isWorkday: false };
    return { state: 'rest', label: '非工作时间', isWorkday: true };
  }

  /* 把当地时间窗口换算成北京时间窗口（考虑当天时差，跟随夏令时） */
  function toBeijingWindow(z, startHour, endHour, date) {
    var delta = Math.round((offset('Asia/Shanghai', date) - offset(z.tz, date)) / 60); // 分钟差 → 小时差
    var s = ((startHour + delta) % 24 + 24) % 24;
    var e = ((endHour + delta) % 24 + 24) % 24;
    return pad(s) + ':00 – ' + pad(e) + ':00';
  }

  function nextChange(z, h, isWorkday) {
    if (!isWorkday) return '';
    if (h < z.workStart) return '距上班 ' + (z.workStart - h) + ' 小时';
    if (h < z.workEnd) return '距下班 ' + (z.workEnd - h) + ' 小时';
    return '';
  }

  function buildCards() {
    var grid = $('#tzGrid');
    if (!grid) return;
    var groups = [];
    ZONES.forEach(function (z) { if (groups.indexOf(z.tag) < 0) groups.push(z.tag); });
    groups.forEach(function (g) {
      var label = document.createElement('div');
      label.className = 'tz-group-label';
      label.textContent = g;
      grid.appendChild(label);
      var row = document.createElement('div');
      row.className = 'tz-grid';
      grid.appendChild(row);
      ZONES.forEach(function (z) {
        if (z.tag !== g) return;
        var d = document.createElement('div');
        d.className = 'tz-card';
        d.innerHTML =
          '<div class="tz-card-head">' +
            '<div><strong>' + z.city + '</strong><span>' + z.tz + '</span></div>' +
            '<span class="tz-status" data-r="s"></span>' +
          '</div>' +
          '<div class="tz-time"><span data-r="h">--:--</span><small data-r="sec">:--</small></div>' +
          '<div class="tz-date" data-r="d">—</div>' +
          '<div class="tz-work"><span>工作时间</span><b data-r="w">—</b></div>' +
          '<div class="tz-window"><span>对应北京时间</span><b data-r="bj">—</b></div>' +
          '<div class="tz-foot"><span>与北京 <b data-r="diff">—</b></span><span data-r="next">—</span></div>';
        row.appendChild(d);
        z.el = {
          s: $('[data-r="s"]', d), h: $('[data-r="h"]', d), sec: $('[data-r="sec"]', d),
          d: $('[data-r="d"]', d), w: $('[data-r="w"]', d), bj: $('[data-r="bj"]', d),
          diff: $('[data-r="diff"]', d), next: $('[data-r="next"]', d)
        };
      });
    });
  }

  function update() {
    var now = new Date();
    var baseOff = offset('Asia/Shanghai', now);
    var working = [], resting = [], offday = [];

    ZONES.forEach(function (z) {
      var p = parts(z.tz, now), h = parseInt(p.hour, 10) % 24;
      var ws = workState(z, p, h);
      var df = Math.round((offset(z.tz, now) - baseOff) / 60);

      z.el.h.textContent = pad(h) + ':' + pad(p.minute);
      z.el.sec.textContent = ':' + pad(p.second);
      z.el.d.textContent = p.year + '-' + p.month + '-' + p.day + ' · 周' + p.weekday.replace(/^周/, '');
      z.el.s.textContent = ws.label;
      z.el.s.className = 'tz-status ' + ws.state;
      z.el.w.textContent = pad(z.workStart) + ':00 – ' + pad(z.workEnd) + ':00';
      z.el.bj.textContent = toBeijingWindow(z, z.workStart, z.workEnd, now);
      z.el.diff.textContent = (df >= 0 ? '+' : '') + df + ' 小时';
      z.el.next.textContent = nextChange(z, h, ws.isWorkday) || '—';

      if (ws.state === 'work') working.push(z);
      else if (ws.state === 'off') offday.push(z);
      else resting.push(z);
    });

    var bp = parts('Asia/Shanghai', now);
    if ($('#baseClock')) $('#baseClock').textContent = pad(parseInt(bp.hour,10)%24) + ':' + pad(bp.minute) + ':' + pad(bp.second);
    if ($('#summaryBase')) $('#summaryBase').textContent = pad(parseInt(bp.hour,10)%24) + ':' + pad(bp.minute);
    if ($('#summaryBaseDate')) $('#summaryBaseDate').textContent = (+bp.month) + '月' + (+bp.day) + '日 · 周' + bp.weekday.replace(/^周/, '');
    if ($('#summaryWork')) $('#summaryWork').textContent = working.length + ' / ' + ZONES.length;
    if ($('#summaryRest')) $('#summaryRest').textContent = resting.length + ' / ' + ZONES.length;
    if ($('#summaryOff')) $('#summaryOff').textContent = offday.length + ' / ' + ZONES.length;

    if ($('#contactNow')) {
      $('#contactNow').innerHTML = working.length
        ? working.map(function (z) {
            return '<div class="contact-row"><div><strong>' + z.city + '</strong><br><span>' + z.tag + ' · 当地 ' + pad(z.workStart) + ':00–' + pad(z.workEnd) + ':00</span></div><span class="mini-badge">可联系</span></div>';
          }).join('')
        : '<div class="empty-note">当前没有市场处于工作时间</div>';
    }

    if ($('#bestWindow')) {
      $('#bestWindow').innerHTML = ZONES.map(function (z) {
        return '<div class="best-row"><div><strong>' + z.city + '</strong><br><span>' + z.tag + ' · 工作日 ' + pad(z.workStart) + ':00–' + pad(z.workEnd) + ':00</span></div><span class="mini-badge">' + toBeijingWindow(z, z.workStart, z.workEnd, now) + '</span></div>';
      }).join('');
    }
  }

  function init() {
    buildCards();
    var d = new Date(), wk = WEEK[d.getDay()];
    if ($('#todayChip')) $('#todayChip').textContent = d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 · 周' + wk;
    if ($('#marketCount')) $('#marketCount').textContent = ZONES.length;
    update();
    setInterval(update, 1000);

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () {}); });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
