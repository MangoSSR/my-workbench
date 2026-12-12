/* ============================================================
   李颖的世界时钟 · 主程序（v2.3）
   - 页面1 全球市场时钟：23 国 + 工作时间 + 北京时间换算（纯本地）
   - 页面2 区号查国家：E.164 国际电话区号 → 国家/地区即时查询（纯本地）
   - 页面3 在线翻译：输入即译（700ms 防抖），公共免费接口 + 本地短语表，无密钥、无数据留存
   - 时钟与区号页不联网；仅翻译页按用户实际输入才发送文本
   ============================================================ */
(function () {
  'use strict';

  function $(sel, root) { return (root || document).querySelector(sel); }
  /* formatToParts 返回的是字符串（如 "03"），先转数字再补零，否则 "03"<10 会再补一个 0 变成 "003" */
  function pad(n) { n = parseInt(n, 10); return (n < 10 ? '0' : '') + n; }

  /* ------------------------------------------------------------
     时钟页：国家/城市清单（work = 当地时间工作时段）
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

  /* ------------------------------------------------------------
     区号页：ITU-T E.164 国家区号数据（来源：ITU 官方 E.164 分配表）
     格式：区号 | 国家/地区 | IANA时区 | 分区 [| 上班 | 下班 | 工作日]
     工作日：1=周一 … 7=周日；未填时按分区默认值
     ------------------------------------------------------------ */
  var CALL_RAW = [
    /* 亚洲 */
    '86|中国|Asia/Shanghai|亚太',
    '852|中国香港|Asia/Hong_Kong|亚太',
    '853|中国澳门|Asia/Macau|亚太',
    '886|中国台湾|Asia/Taipei|亚太',
    '81|日本|Asia/Tokyo|亚太',
    '82|韩国|Asia/Seoul|亚太',
    '84|越南|Asia/Ho_Chi_Minh|亚太',
    '66|泰国|Asia/Bangkok|亚太',
    '65|新加坡|Asia/Singapore|亚太',
    '60|马来西亚|Asia/Kuala_Lumpur|亚太',
    '62|印度尼西亚|Asia/Jakarta|亚太',
    '63|菲律宾|Asia/Manila|亚太',
    '64|新西兰|Pacific/Auckland|大洋洲',
    '91|印度|Asia/Kolkata|亚太|10|19|12345',
    '92|巴基斯坦|Asia/Karachi|亚太',
    '93|阿富汗|Asia/Kabul|亚太',
    '94|斯里兰卡|Asia/Colombo|亚太',
    '95|缅甸|Asia/Yangon|亚太',
    '976|蒙古|Asia/Ulaanbaatar|亚太',
    '977|尼泊尔|Asia/Kathmandu|亚太',
    '850|朝鲜|Asia/Pyongyang|亚太',
    '855|柬埔寨|Asia/Phnom_Penh|亚太',
    '856|老挝|Asia/Vientiane|亚太',
    '880|孟加拉国|Asia/Dhaka|亚太',
    '960|马尔代夫|Indian/Maldives|亚太',
    '975|不丹|Asia/Thimphu|亚太',
    '670|东帝汶|Asia/Dili|亚太',
    '673|文莱|Asia/Brunei|亚太',
    '674|瑙鲁|Pacific/Nauru|大洋洲',
    '675|巴布亚新几内亚|Pacific/Port_Moresby|大洋洲',
    '676|汤加|Pacific/Tongatapu|大洋洲',
    '677|所罗门群岛|Pacific/Guadalcanal|大洋洲',
    '678|瓦努阿图|Pacific/Efate|大洋洲',
    '679|斐济|Pacific/Fiji|大洋洲',
    '680|帕劳|Pacific/Palau|大洋洲',
    '682|库克群岛|Pacific/Rarotonga|大洋洲',
    '683|纽埃|Pacific/Niue|大洋洲',
    '685|萨摩亚|Pacific/Apia|大洋洲',
    '686|基里巴斯|Pacific/Tarawa|大洋洲',
    '687|新喀里多尼亚|Pacific/Noumea|大洋洲',
    '688|图瓦卢|Pacific/Funafuti|大洋洲',
    '689|法属波利尼西亚|Pacific/Tahiti|大洋洲',
    '690|托克劳|Pacific/Fakaofo|大洋洲',
    '691|密克罗尼西亚|Pacific/Pohnpei|大洋洲',
    '692|马绍尔群岛|Pacific/Majuro|大洋洲',
    '672|诺福克岛|Pacific/Norfolk|大洋洲',
    '681|瓦利斯和富图纳|Pacific/Wallis|大洋洲',
    '61|澳大利亚|Australia/Sydney|大洋洲',
    /* 中东（周日至周四工作） */
    '971|阿联酋|Asia/Dubai|中东|9|18|71234',
    '966|沙特阿拉伯|Asia/Riyadh|中东|9|17|71234',
    '974|卡塔尔|Asia/Qatar|中东|9|17|71234',
    '965|科威特|Asia/Kuwait|中东|9|17|71234',
    '973|巴林|Asia/Bahrain|中东|9|17|71234',
    '968|阿曼|Asia/Muscat|中东|9|17|71234',
    '964|伊拉克|Asia/Baghdad|中东|9|17|71234',
    '962|约旦|Asia/Amman|中东|9|17|71234',
    '961|黎巴嫩|Asia/Beirut|中东|9|17|71234',
    '963|叙利亚|Asia/Damascus|中东|9|17|71234',
    '967|也门|Asia/Aden|中东|9|17|71234',
    '970|巴勒斯坦|Asia/Hebron|中东|9|17|71234',
    '972|以色列|Asia/Jerusalem|中东|9|17|71234',
    '98|伊朗|Asia/Tehran|中东|9|17|71234',
    /* 欧洲 */
    '44|英国|Europe/London|欧洲',
    '44|根西岛|Europe/Guernsey|欧洲',
    '44|泽西岛|Europe/Jersey|欧洲',
    '44|马恩岛|Europe/Isle_of_Man|欧洲',
    '49|德国|Europe/Berlin|欧洲',
    '33|法国|Europe/Paris|欧洲',
    '34|西班牙|Europe/Madrid|欧洲',
    '39|意大利|Europe/Rome|欧洲',
    '39|圣马力诺|Europe/San_Marino|欧洲',
    '379|梵蒂冈|Europe/Vatican|欧洲',
    '40|罗马尼亚|Europe/Bucharest|欧洲',
    '41|瑞士|Europe/Zurich|欧洲',
    '43|奥地利|Europe/Vienna|欧洲',
    '45|丹麦|Europe/Copenhagen|欧洲',
    '46|瑞典|Europe/Stockholm|欧洲',
    '47|挪威|Europe/Oslo|欧洲',
    '48|波兰|Europe/Warsaw|欧洲',
    '30|希腊|Europe/Athens|欧洲',
    '31|荷兰|Europe/Amsterdam|欧洲',
    '32|比利时|Europe/Brussels|欧洲',
    '36|匈牙利|Europe/Budapest|欧洲',
    '350|直布罗陀|Europe/Gibraltar|欧洲',
    '351|葡萄牙|Europe/Lisbon|欧洲',
    '352|卢森堡|Europe/Luxembourg|欧洲',
    '353|爱尔兰|Europe/Dublin|欧洲',
    '354|冰岛|Atlantic/Reykjavik|欧洲',
    '355|阿尔巴尼亚|Europe/Tirane|欧洲',
    '356|马耳他|Europe/Malta|欧洲',
    '357|塞浦路斯|Asia/Nicosia|欧洲',
    '358|芬兰|Europe/Helsinki|欧洲',
    '359|保加利亚|Europe/Sofia|欧洲',
    '370|立陶宛|Europe/Vilnius|欧洲',
    '371|拉脱维亚|Europe/Riga|欧洲',
    '372|爱沙尼亚|Europe/Tallinn|欧洲',
    '373|摩尔多瓦|Europe/Chisinau|欧洲',
    '374|亚美尼亚|Asia/Yerevan|欧洲',
    '375|白俄罗斯|Europe/Minsk|欧洲',
    '376|安道尔|Europe/Andorra|欧洲',
    '377|摩纳哥|Europe/Monaco|欧洲',
    '380|乌克兰|Europe/Kyiv|欧洲',
    '381|塞尔维亚|Europe/Belgrade|欧洲',
    '382|黑山|Europe/Podgorica|欧洲',
    '383|科索沃|Europe/Belgrade|欧洲',
    '385|克罗地亚|Europe/Zagreb|欧洲',
    '386|斯洛文尼亚|Europe/Ljubljana|欧洲',
    '387|波黑|Europe/Sarajevo|欧洲',
    '389|北马其顿|Europe/Skopje|欧洲',
    '420|捷克|Europe/Prague|欧洲',
    '421|斯洛伐克|Europe/Bratislava|欧洲',
    '423|列支敦士登|Europe/Vaduz|欧洲',
    '7|俄罗斯|Europe/Moscow|欧洲',
    '7|哈萨克斯坦|Asia/Almaty|亚太',
    '298|法罗群岛|Atlantic/Faroe|欧洲',
    '299|格陵兰|America/Nuuk|北美',
    /* 北美（+1 北美编号计划：列出主要国家/地区，含多地时区） */
    '1|美国 · 东部|America/New_York|北美',
    '1|美国 · 中部|America/Chicago|北美',
    '1|美国 · 山地|America/Denver|北美',
    '1|美国 · 太平洋|America/Los_Angeles|北美',
    '1|加拿大 · 东部|America/Toronto|北美',
    '1|加拿大 · 西部|America/Vancouver|北美',
    '1|波多黎各|America/Puerto_Rico|北美',
    '1|牙买加|America/Jamaica|北美',
    '1|巴哈马|America/Nassau|北美',
    '1|多米尼加|America/Santo_Domingo|北美',
    '1|特立尼达和多巴哥|America/Port_of_Spain|北美',
    '1|巴巴多斯|America/Barbados|北美',
    '1|巴布达和安提瓜|America/Antigua|北美',
    '1|开曼群岛|America/Cayman|北美',
    '1|美属维尔京群岛|America/St_Thomas|北美',
    '1|关岛|Pacific/Guam|大洋洲',
    '1|北马里亚纳群岛|Pacific/Saipan|大洋洲',
    '52|墨西哥|America/Mexico_City|北美',
    '53|古巴|America/Havana|北美',
    '501|伯利兹|America/Belize|北美',
    '502|危地马拉|America/Guatemala|北美',
    '503|萨尔瓦多|America/El_Salvador|北美',
    '504|洪都拉斯|America/Tegucigalpa|北美',
    '505|尼加拉瓜|America/Managua|北美',
    '506|哥斯达黎加|America/Costa_Rica|北美',
    '507|巴拿马|America/Panama|北美',
    '509|海地|America/Port-au-Prince|北美',
    '590|瓜德罗普|America/Guadeloupe|北美',
    '594|法属圭亚那|America/Cayenne|南美',
    '596|马提尼克|America/Martinique|北美',
    '599|库拉索|America/Curacao|北美',
    '297|阿鲁巴|America/Aruba|北美',
    '508|圣皮埃尔和密克隆|America/Miquelon|北美',
    /* 南美 */
    '54|阿根廷|America/Argentina/Buenos_Aires|南美',
    '55|巴西|America/Sao_Paulo|南美',
    '56|智利|America/Santiago|南美',
    '57|哥伦比亚|America/Bogota|南美|8|17|12345',
    '58|委内瑞拉|America/Caracas|南美',
    '51|秘鲁|America/Lima|南美',
    '591|玻利维亚|America/La_Paz|南美',
    '592|圭亚那|America/Guyana|南美',
    '593|厄瓜多尔|America/Guayaquil|南美',
    '595|巴拉圭|America/Asuncion|南美',
    '597|苏里南|America/Paramaribo|南美',
    '598|乌拉圭|America/Montevideo|南美',
    '500|福克兰群岛|Atlantic/Stanley|南美',
    /* 非洲 */
    '20|埃及|Africa/Cairo|非洲',
    '27|南非|Africa/Johannesburg|非洲',
    '212|摩洛哥|Africa/Casablanca|非洲',
    '213|阿尔及利亚|Africa/Algiers|非洲',
    '216|突尼斯|Africa/Tunis|非洲',
    '218|利比亚|Africa/Tripoli|非洲',
    '211|南苏丹|Africa/Juba|非洲',
    '220|冈比亚|Africa/Banjul|非洲',
    '221|塞内加尔|Africa/Dakar|非洲',
    '222|毛里塔尼亚|Africa/Nouakchott|非洲',
    '223|马里|Africa/Bamako|非洲',
    '224|几内亚|Africa/Conakry|非洲',
    '225|科特迪瓦|Africa/Abidjan|非洲',
    '226|布基纳法索|Africa/Ouagadougou|非洲',
    '227|尼日尔|Africa/Niamey|非洲',
    '228|多哥|Africa/Lome|非洲',
    '229|贝宁|Africa/Porto-Novo|非洲',
    '230|毛里求斯|Indian/Mauritius|非洲',
    '231|利比里亚|Africa/Monrovia|非洲',
    '232|塞拉利昂|Africa/Freetown|非洲',
    '233|加纳|Africa/Accra|非洲',
    '234|尼日利亚|Africa/Lagos|非洲',
    '235|乍得|Africa/Ndjamena|非洲',
    '236|中非|Africa/Bangui|非洲',
    '237|喀麦隆|Africa/Douala|非洲',
    '238|佛得角|Atlantic/Cape_Verde|非洲',
    '239|圣多美和普林西比|Africa/Sao_Tome|非洲',
    '240|赤道几内亚|Africa/Malabo|非洲',
    '241|加蓬|Africa/Libreville|非洲',
    '242|刚果（布）|Africa/Brazzaville|非洲',
    '243|刚果（金）|Africa/Kinshasa|非洲',
    '244|安哥拉|Africa/Luanda|非洲',
    '245|几内亚比绍|Africa/Bissau|非洲',
    '246|迭戈加西亚|Indian/Chagos|非洲',
    '247|阿森松岛|Etc/GMT|非洲',
    '248|塞舌尔|Indian/Mahe|非洲',
    '249|苏丹|Africa/Khartoum|非洲',
    '250|卢旺达|Africa/Kigali|非洲',
    '251|埃塞俄比亚|Africa/Addis_Ababa|非洲',
    '252|索马里|Africa/Mogadishu|非洲',
    '253|吉布提|Africa/Djibouti|非洲',
    '254|肯尼亚|Africa/Nairobi|非洲',
    '255|坦桑尼亚|Africa/Dar_es_Salaam|非洲',
    '256|乌干达|Africa/Kampala|非洲',
    '257|布隆迪|Africa/Bujumbura|非洲',
    '258|莫桑比克|Africa/Maputo|非洲',
    '260|赞比亚|Africa/Lusaka|非洲',
    '261|马达加斯加|Indian/Antananarivo|非洲',
    '262|留尼汪|Indian/Reunion|非洲',
    '262|马约特|Indian/Mayotte|非洲',
    '263|津巴布韦|Africa/Harare|非洲',
    '264|纳米比亚|Africa/Windhoek|非洲',
    '265|马拉维|Africa/Blantyre|非洲',
    '266|莱索托|Africa/Maseru|非洲',
    '267|博茨瓦纳|Africa/Gaborone|非洲',
    '268|斯威士兰|Africa/Mbabane|非洲',
    '269|科摩罗|Indian/Comoro|非洲',
    '290|圣赫勒拿|Atlantic/St_Helena|非洲',
    '291|厄立特里亚|Africa/Asmara|非洲',
    '90|土耳其|Europe/Istanbul|欧洲',
    '992|塔吉克斯坦|Asia/Dushanbe|亚太',
    '993|土库曼斯坦|Asia/Ashgabat|亚太',
    '994|阿塞拜疆|Asia/Baku|亚太',
    '995|格鲁吉亚|Asia/Tbilisi|亚太',
    '996|吉尔吉斯斯坦|Asia/Bishkek|亚太',
    '998|乌兹别克斯坦|Asia/Tashkent|亚太'
  ];

  var TAG_DEFAULT = {
    '欧洲':   [9, 18, '12345'],
    '北美':   [9, 17, '12345'],
    '中东':   [9, 17, '71234'],
    '亚太':   [9, 18, '12345'],
    '南美':   [9, 18, '12345'],
    '非洲':   [9, 17, '12345'],
    '大洋洲': [9, 17, '12345']
  };

  var CALLS = CALL_RAW.map(function (line) {
    var f = line.split('|');
    var def = TAG_DEFAULT[f[3]] || TAG_DEFAULT['欧洲'];
    return {
      code: f[0], name: f[1], tz: f[2], tag: f[3],
      workStart: f[4] ? +f[4] : def[0],
      workEnd:   f[5] ? +f[5] : def[1],
      workdays:  (f[6] || def[2]).split('').map(Number)
    };
  });

  var WEEK = ['日', '一', '二', '三', '四', '五', '六'];
  var WEEKDAY_NUM = { 'Sun': 7, 'Mon': 1, 'Tue': 2, 'Wed': 3, 'Thu': 4, 'Fri': 5, 'Sat': 6,
                      '周日': 7, '周一': 1, '周二': 2, '周三': 3, '周四': 4, '周五': 5, '周六': 6 };

  /* 取某时区当下的日期时间各字段（非法时区回退 UTC，避免整页崩） */
  function parts(tz, date) {
    var use = tz;
    try { new Intl.DateTimeFormat('en-US', { timeZone: use }); } catch (e) { use = 'UTC'; }
    var ps = new Intl.DateTimeFormat('zh-CN', {
      timeZone: use, year: 'numeric', month: '2-digit', day: '2-digit',
      weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
    }).formatToParts(date);
    var o = {}; ps.forEach(function (x) { if (x.type !== 'literal') o[x.type] = x.value; });
    return o;
  }

  function offset(tz, date) {
    var use = tz;
    try { new Intl.DateTimeFormat('en-US', { timeZone: use }); } catch (e) { use = 'UTC'; }
    var p = new Intl.DateTimeFormat('en-US', {
      timeZone: use, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
    }).formatToParts(date);
    var o = {}; p.forEach(function (x) { if (x.type !== 'literal') o[x.type] = x.value; });
    var utcMs = Date.UTC(+o.year, +o.month - 1, +o.day, parseInt(o.hour, 10) % 24, +o.minute, +o.second);
    return Math.round((utcMs - Math.floor(date.getTime() / 1000) * 1000) / 60000);
  }

  function weekdayNum(p) { return WEEKDAY_NUM[p.weekday] || 1; }

  function workState(z, p, h) {
    var wd = weekdayNum(p);
    var isWorkday = z.workdays.indexOf(wd) >= 0;
    var inHours = h >= z.workStart && h < z.workEnd;
    if (isWorkday && inHours) return { state: 'work', label: '工作中', isWorkday: true };
    if (!isWorkday) return { state: 'off', label: '休息日', isWorkday: false };
    return { state: 'rest', label: '非工作时间', isWorkday: true };
  }

  function toBeijingWindow(z, startHour, endHour, date) {
    var delta = Math.round((offset('Asia/Shanghai', date) - offset(z.tz, date)) / 60);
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

  /* ---------------- 时钟页渲染 ---------------- */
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

  var callCards = []; /* 区号页当前渲染出的卡片引用 */

  /* ---------------- 区号查询 ---------------- */
  function normalizeQuery(raw) {
    var q = String(raw || '').trim();
    if (!q) return { type: 'empty', value: '' };
    var digits = q.replace(/\D/g, '');
    if (/^[a-zA-Z\u4e00-\u9fa5]/.test(q) && !/^\d/.test(q)) {
      return { type: 'name', value: q.toLowerCase() };
    }
    if (!digits) return { type: 'none', value: q };
    if (digits.indexOf('00') === 0 && digits.length > 2) digits = digits.slice(2);
    return { type: 'digits', value: digits };
  }

  function searchCalls(raw) {
    var q = normalizeQuery(raw);
    if (q.type === 'empty') return { list: CALLS.slice(), note: '共收录 ' + CALLS.length + ' 个国家/地区记录 · 输入区号即时筛选', empty: false };
    if (q.type === 'none') return { list: [], note: '未识别到区号或国家名', empty: true };

    if (q.type === 'name') {
      var byName = CALLS.filter(function (c) { return c.name.toLowerCase().indexOf(q.value) >= 0; });
      return { list: byName, note: byName.length ? '按名称匹配「' + raw + '」· ' + byName.length + ' 条结果' : '没有匹配「' + raw + '」的国家/地区', empty: !byName.length };
    }

    var d = q.value;
    var exact = CALLS.filter(function (c) { return c.code === d; });
    if (exact.length) return { list: exact, note: '区号 +' + d + ' · ' + exact.length + ' 个国家/地区' + (exact.length > 1 ? '（共享区号）' : ''), empty: false };

    var prefixes = CALLS.filter(function (c) { return c.code.indexOf(d) === 0; });
    if (prefixes.length) {
      return { list: prefixes.slice(0, 60), note: '以 +' + d + ' 开头的区号 · ' + prefixes.length + ' 条' + (prefixes.length > 60 ? '（仅显示前 60 条）' : ''), empty: false };
    }

    /* 输入可能是完整号码：取最长的已知区号前缀 */
    var len = Math.min(d.length, 4);
    while (len > 1) {
      var pre = d.slice(0, len);
      var hit = CALLS.filter(function (c) { return c.code === pre; });
      if (hit.length) {
        return { list: hit, note: '已按区号 +' + pre + ' 匹配（后面的 ' + (d.length - len) + ' 位为地区/用户号码）', empty: false };
      }
      len--;
    }
    return { list: [], note: '未收录区号 +' + d + ' · 可试试更短的区号或国家名', empty: true };
  }

  function renderCodeResults(raw) {
    var box = $('#codeResults');
    if (!box) return;
    var r = searchCalls(raw);
    if ($('#codeResultNote')) $('#codeResultNote').textContent = r.note;
    callCards = [];
    if (r.empty) {
      box.innerHTML = '<div class="code-empty"><strong>没有找到结果</strong><span>' + r.note + '</span><span class="code-empty-tip">提示：+1 为北美共享区号，+44 为英国，+971 为阿联酋；也可直接输入国家名</span></div>';
      return;
    }
    box.innerHTML = '';
    r.list.forEach(function (c) {
      var d = document.createElement('div');
      d.className = 'code-card';
      d.innerHTML =
        '<div class="code-card-head">' +
          '<span class="code-badge">+' + c.code + '</span>' +
          '<div class="code-card-title"><strong>' + c.name + '</strong><span>' + c.tag + ' · ' + c.tz + '</span></div>' +
          '<span class="tz-status" data-r="s"></span>' +
        '</div>' +
        '<div class="code-card-body">' +
          '<div class="code-metric"><span>当地时间</span><b data-r="local">--:--:--</b></div>' +
          '<div class="code-metric"><span>当地日期</span><b data-r="date">—</b></div>' +
          '<div class="code-metric"><span>工作时间</span><b data-r="work">—</b></div>' +
          '<div class="code-metric"><span>对应北京时间</span><b data-r="bj">—</b></div>' +
          '<div class="code-metric"><span>与北京时差</span><b data-r="diff">—</b></div>' +
          '<div class="code-metric"><span>联系提示</span><b data-r="next">—</b></div>' +
        '</div>';
      box.appendChild(d);
      callCards.push({
        data: c,
        el: {
          s: $('[data-r="s"]', d), local: $('[data-r="local"]', d), date: $('[data-r="date"]', d),
          work: $('[data-r="work"]', d), bj: $('[data-r="bj"]', d),
          diff: $('[data-r="diff"]', d), next: $('[data-r="next"]', d)
        }
      });
    });
    updateCallCards(new Date());
  }

  function updateCallCards(now) {
    if (!callCards.length) return;
    var baseOff = offset('Asia/Shanghai', now);
    callCards.forEach(function (card) {
      var c = card.data, e = card.el;
      var p = parts(c.tz, now), h = parseInt(p.hour, 10) % 24;
      var ws = workState(c, p, h);
      var df = Math.round((offset(c.tz, now) - baseOff) / 60);
      e.local.textContent = pad(h) + ':' + pad(p.minute) + ':' + pad(p.second);
      e.date.textContent = p.year + '-' + p.month + '-' + p.day + ' · 周' + p.weekday.replace(/^周/, '');
      e.work.textContent = pad(c.workStart) + ':00 – ' + pad(c.workEnd) + ':00';
      e.bj.textContent = toBeijingWindow(c, c.workStart, c.workEnd, now);
      e.diff.textContent = (df >= 0 ? '+' : '') + df + ' 小时';
      e.next.textContent = nextChange(c, h, ws.isWorkday) || (ws.state === 'off' ? '当地休息日' : '可联系');
      e.s.textContent = ws.label;
      e.s.className = 'tz-status ' + ws.state;
    });
  }

  /* ============================================================
     在线翻译（公共免费接口 · 无密钥）
     - 自动检测源语言；长文本按 500 字符上限自动分段
     - 本地外贸短语表优先，未命中才联网；失败如实提示，不编造
     ============================================================ */
  var TR_API = 'https://api.mymemory.translated.net/get';
  var TR_MAX = 500;                 /* 接口单次字符上限 */
  var TR_LIMIT = 5000;              /* 客户端软上限，避免过长等待 */
  var TR_LANG = {
    autodetect: '自动检测', 'zh-CN': '中文（简体）', en: '英语', fr: '法语', de: '德语',
    es: '西班牙语', it: '意大利语', pt: '葡萄牙语', ja: '日语', ko: '韩语',
    ru: '俄语', ar: '阿拉伯语', nl: '荷兰语'
  };
  /* 本地外贸常用短句：命中即本地返回，不联网 */
  var TR_LOCAL = [
    { 'zh-CN': '请提供报价单和样品。', en: 'Please send us your quotation and samples.', fr: 'Veuillez nous envoyer votre devis et vos échantillons.', de: 'Bitte senden Sie uns Ihr Angebot und Ihre Muster.', es: 'Por favor, envíenos su presupuesto y muestras.' },
    { 'zh-CN': '请问什么时候可以发货？', en: 'When can you ship the goods?', fr: 'Quand pouvez-vous expédier la marchandise ?', de: 'Wann können Sie die Ware versenden?', es: '¿Cuándo puede enviar la mercancía?' },
    { 'zh-CN': '尾款什么时候可以安排？', en: 'When can the balance be arranged?', fr: 'Quand le solde peut-il être réglé ?', de: 'Wann kann die Restzahlung erfolgen?', es: '¿Cuándo se puede pagar el saldo?' },
    { 'zh-CN': '请确认订单。', en: 'Please confirm the order.', fr: 'Veuillez confirmer la commande.', de: 'Bitte bestätigen Sie die Bestellung.', es: 'Por favor, confirme el pedido.' },
    { 'zh-CN': '样品已寄出。', en: 'The samples have been sent.', fr: 'Les échantillons ont été envoyés.', de: 'Die Muster wurden versendet.', es: 'Las muestras han sido enviadas.' },
    { 'zh-CN': '请发送报价。', en: 'Please send us your quotation.', fr: 'Veuillez nous envoyer votre devis.', de: 'Bitte senden Sie uns Ihr Angebot.', es: 'Por favor, envíenos su presupuesto.' },
    { 'zh-CN': '能否确认交货日期？', en: 'Could you please confirm the delivery date?', fr: 'Pouvez-vous confirmer la date de livraison ?', de: 'Können Sie den Liefertermin bestätigen?', es: '¿Podría confirmar la fecha de entrega?' },
    { 'zh-CN': '谢谢，期待您的回复。', en: 'Thank you, looking forward to your reply.', fr: 'Merci, dans l’attente de votre réponse.', de: 'Vielen Dank, ich freue mich auf Ihre Antwort.', es: 'Gracias, espero su respuesta.' }
  ];
  var trSeq = 0;          /* 防竞态：输入变化后旧结果作废 */
  var trDetected = '';    /* 最近一次检测到的源语言 */

  function trNorm(s) { return String(s || '').trim().replace(/[\s。.!?！？，,；;]+$/g, '').toLowerCase(); }

  function trLocalLookup(text, from, to) {
    var key = trNorm(text);
    if (!key) return null;
    var langs = Object.keys(TR_LANG).filter(function (l) { return l !== 'autodetect'; });
    for (var i = 0; i < TR_LOCAL.length; i++) {
      var row = TR_LOCAL[i];
      var hit = null;
      if (from === 'autodetect' || from === 'zh-CN') {
        if (trNorm(row['zh-CN']) === key) hit = 'zh-CN';
      }
      if (!hit && (from === 'autodetect' || langs.indexOf(from) >= 0)) {
        var scan = from === 'autodetect' ? langs.filter(function (l) { return l !== 'zh-CN'; }) : [from];
        for (var j = 0; j < scan.length; j++) { if (trNorm(row[scan[j]]) === key) { hit = scan[j]; break; } }
      }
      if (hit && row[to]) return { text: row[to], from: hit, local: true };
    }
    return null;
  }

  /* 按句读边界切分，每段不超过 TR_MAX 字符 */
  function trSplit(text) {
    var clean = String(text).replace(/\r\n?/g, '\n');
    var parts = [], buf = '';
    var breaks = /[。！？!?；;\n]/;
    for (var i = 0; i < clean.length; i++) {
      buf += clean.charAt(i);
      var atLimit = buf.length >= TR_MAX;
      if (atLimit || (breaks.test(clean.charAt(i)) && buf.length >= TR_MAX * 0.55)) {
        parts.push(buf);
        buf = '';
      }
    }
    if (buf.trim()) parts.push(buf);
    if (!parts.length && clean) parts = [clean];
    return parts.map(function (p) { return p.trim(); }).filter(Boolean);
  }

  function trFetchOnce(text, from, to) {
    var langpair = (from === 'autodetect' ? 'autodetect' : from) + '|' + to;
    var url = TR_API + '?q=' + encodeURIComponent(text) + '&langpair=' + encodeURIComponent(langpair);
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 15000);
    var opts = ctrl ? { signal: ctrl.signal } : {};
    return fetch(url, opts).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (d) {
      clearTimeout(timer);
      if (d.responseStatus !== 200) throw new Error(d.responseDetails || ('接口状态 ' + d.responseStatus));
      var t = d.responseData && d.responseData.translatedText;
      if (typeof t !== 'string' || !t) throw new Error('接口未返回译文');
      var detected = (d.responseData.detectedLanguage || '').trim();
      return { text: t, detected: detected };
    }).catch(function (e) {
      clearTimeout(timer);
      throw e;
    });
  }

  function trFetch(text, from, to) {
    return trFetchOnce(text, from, to).catch(function () {
      return trFetchOnce(text, from, to);   /* 网络抖动重试一次 */
    });
  }

  function trDetectLabel(code) {
    if (!code) return '';
    if (TR_LANG[code]) return TR_LANG[code];
    var base = code.split('-')[0].toLowerCase();
    if (TR_LANG[base]) return TR_LANG[base];
    if (base === 'zh') return '中文';
    return code;
  }

  function trSetStatus(msg, kind) {
    var el = $('#trStatus');
    if (!el) return;
    el.textContent = msg || '';
    el.className = 'tr-status' + (kind ? ' ' + kind : '');
  }

  function trShow(text, note) {
    var out = $('#trOutput');
    if (!out) return;
    out.innerHTML = '';
    var pre = document.createElement('div');
    pre.textContent = text;
    out.appendChild(pre);
    trSetStatus(note || '', note && note.indexOf('失败') >= 0 ? 'error' : 'ok');
  }

  function trTranslate() {
    var input = $('#trInput');
    if (!input) return;
    var raw = input.value;
    var text = raw.trim();
    var from = $('#trSource').value, to = $('#trTarget').value;
    var mySeq = ++trSeq;
    if (!text) {
      $('#trOutput').innerHTML = '<div class="tr-placeholder">翻译结果会显示在这里</div>';
      $('#trDetect').textContent = '';
      trSetStatus('');
      return;
    }
    if (text.length > TR_LIMIT) {
      trShow('', '文本过长（' + text.length + ' 字符），请先精简到 ' + TR_LIMIT + ' 字符以内');
      return;
    }
    if (from === to) {
      trShow(text, '源语言与目标语言相同，已原文显示');
      return;
    }

    /* 1) 本地短语表优先 */
    var local = trLocalLookup(text, from, to);
    if (local) {
      trDetected = local.from;
      $('#trDetect').textContent = '本地短语表命中 · 源语言：' + trDetectLabel(local.from);
      trShow(local.text, '本地短语表 · 未联网');
      return;
    }

    /* 2) 在线接口分段翻译 */
    var segs = trSplit(text);
    var results = [], detected = '';
    $('#trDetect').textContent = '自动翻译中…';
    trSetStatus('自动翻译中 · 0 / ' + segs.length + ' 段');

    var chain = Promise.resolve();
    segs.forEach(function (seg, idx) {
      chain = chain.then(function () {
        if (mySeq !== trSeq) return;
        return trFetch(seg, from, to).then(function (r) {
          results.push(r.text);
          if (r.detected) detected = r.detected;
          trSetStatus('翻译中 · ' + (idx + 1) + ' / ' + segs.length + ' 段');
        });
      });
    });

    chain.then(function () {
      if (mySeq !== trSeq) return;
      var out = results.join('');
      trDetected = detected;
      $('#trDetect').textContent = from === 'autodetect'
        ? '检测到源语言：' + (trDetectLabel(detected) || '未知')
        : '源语言：' + trDetectLabel(from);
      var same = trNorm(out) === trNorm(text);
      trShow(out, same
        ? '接口原样返回，该短句可能无对应译文（未编造结果）'
        : '翻译完成' + (segs.length > 1 ? ' · 已合并 ' + segs.length + ' 段' : ''));
    }).catch(function (e) {
      if (mySeq !== trSeq) return;
      $('#trDetect').textContent = '';
      trShow('', '翻译失败：' + (e && e.name === 'AbortError' ? '请求超时' : ((e && e.message) || '网络不可用')) + ' · 请检查网络后重试');
    });
  }

  /* ---------------- 页面切换 ---------------- */
  var PAGE_META = {
    timezone: { title: '全球市场时钟', sub: '具体国家 · 工作时间 · 北京时间换算' },
    code:     { title: '区号查国家',   sub: '输入国际区号 → 国家/地区 · 当地时间与可联系窗口' },
    translate:{ title: '在线翻译',     sub: '双栏对照 · 自动检测 · 中英法德西等多语言互译' }
  };

  function gotoPage(page) {
    document.querySelectorAll('.nav-item').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-page') === page);
    });
    document.querySelectorAll('.page').forEach(function (s) {
      s.classList.toggle('active', s.id === 'page-' + page);
    });
    var m = PAGE_META[page];
    if (m) {
      var t = $('.topbar-title'), s = $('.topbar-sub');
      if (t) t.textContent = m.title;
      if (s) s.textContent = m.sub;
    }
    if (page === 'code' && $('#codeInput')) setTimeout(function () { $('#codeInput').focus(); }, 0);
    if (page === 'translate') {
      var ss = $('#trSource'), tt = $('#trTarget');
      if (ss && $('#trSourceLabel')) $('#trSourceLabel').textContent = TR_LANG[ss.value] || ss.value;
      if (tt && $('#trTargetLabel')) $('#trTargetLabel').textContent = TR_LANG[tt.value] || tt.value;
      if ($('#trInput')) setTimeout(function () { $('#trInput').focus(); }, 0);
    }
    var sidebar = $('#sidebar'), scrim = $('#scrim');
    if (sidebar) sidebar.classList.remove('open');
    if (scrim) scrim.classList.remove('show');
  }

  /* ---------------- 每秒刷新 ---------------- */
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

    updateCallCards(now);
  }

  function init() {
    buildCards();
    var d = new Date(), wk = WEEK[d.getDay()];
    if ($('#todayChip')) $('#todayChip').textContent = d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 · 周' + wk;
    if ($('#marketCount')) $('#marketCount').textContent = ZONES.length;

    document.querySelectorAll('.nav-item').forEach(function (b) {
      b.addEventListener('click', function () { gotoPage(b.getAttribute('data-page')); });
    });
    var mt = $('#menuToggle'), scrim = $('#scrim'), sidebar = $('#sidebar');
    if (mt && sidebar) mt.addEventListener('click', function () { sidebar.classList.toggle('open'); if (scrim) scrim.classList.toggle('show'); });
    if (scrim && sidebar) scrim.addEventListener('click', function () { sidebar.classList.remove('open'); scrim.classList.remove('show'); });

    var input = $('#codeInput');
    if (input) {
      input.addEventListener('input', function () { renderCodeResults(input.value); });
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); renderCodeResults(input.value); } });
      renderCodeResults('');
    }
    if ($('#codeClear')) $('#codeClear').addEventListener('click', function () {
      if (input) { input.value = ''; input.focus(); }
      renderCodeResults('');
    });
    document.querySelectorAll('.quick-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        if (input) input.value = b.getAttribute('data-code') || '';
        renderCodeResults(input ? input.value : '');
      });
    });

    /* 在线翻译事件：输入即译，无需点按钮 */
    var trInput = $('#trInput'), trSource = $('#trSource'), trTarget = $('#trTarget');
    var trTimer = null;
    function trSchedule(delay) {
      if (trTimer) clearTimeout(trTimer);
      trSeq++;   /* 作废进行中的翻译，避免旧结果覆盖 */
      var text = trInput ? trInput.value.trim() : '';
      if (!text) {
        trSetStatus('');
        if ($('#trOutput')) $('#trOutput').innerHTML = '<div class="tr-placeholder">翻译结果会显示在这里</div>';
        return;
      }
      trSetStatus('等待输入…');
      trTimer = setTimeout(function () { trTimer = null; trTranslate(); }, delay == null ? 700 : delay);
    }
    function trSyncCount() {
      if (!trInput || !$('#trCount')) return;
      var n = trInput.value.length;
      $('#trCount').textContent = n + ' / ' + TR_LIMIT;
      $('#trCount').classList.toggle('over', n > TR_LIMIT);
    }
    if (trInput) {
      trInput.addEventListener('input', function () { trSyncCount(); trSchedule(700); });
      trInput.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); if (trTimer) { clearTimeout(trTimer); trTimer = null; } trTranslate(); }
      });
    }
    if (trSource) trSource.addEventListener('change', function () {
      if ($('#trSourceLabel')) $('#trSourceLabel').textContent = TR_LANG[trSource.value] || trSource.value;
      trSchedule(120);
    });
    if (trTarget) trTarget.addEventListener('change', function () {
      if ($('#trTargetLabel')) $('#trTargetLabel').textContent = TR_LANG[trTarget.value] || trTarget.value;
      trSchedule(120);
    });
    if ($('#trClear')) $('#trClear').addEventListener('click', function () {
      if (trTimer) { clearTimeout(trTimer); trTimer = null; }
      if (trInput) { trInput.value = ''; trInput.focus(); }
      trSeq++;
      trSyncCount();
      if ($('#trOutput')) $('#trOutput').innerHTML = '<div class="tr-placeholder">翻译结果会显示在这里</div>';
      if ($('#trDetect')) $('#trDetect').textContent = '';
      trSetStatus('');
    });
    if ($('#trSwap')) $('#trSwap').addEventListener('click', function () {
      if (!trSource || !trTarget) return;
      var a = trSource.value, b = trTarget.value;
      trSource.value = (a === 'autodetect' && trDetected) ? trDetected : b;
      trTarget.value = (a === 'autodetect' && trDetected) ? 'zh-CN' : a;
      if ($('#trSourceLabel')) $('#trSourceLabel').textContent = TR_LANG[trSource.value] || trSource.value;
      if ($('#trTargetLabel')) $('#trTargetLabel').textContent = TR_LANG[trTarget.value] || trTarget.value;
      trSchedule(120);
    });
    if ($('#trCopy')) $('#trCopy').addEventListener('click', function () {
      var out = $('#trOutput');
      if (!out) return;
      var t = out.textContent.trim();
      if (!t || out.querySelector('.tr-placeholder')) { trSetStatus('暂无译文可复制', 'error'); return; }
      var done = function () { trSetStatus('已复制到剪贴板', 'ok'); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(done).catch(function () {
          var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta);
          ta.select(); try { document.execCommand('copy'); done(); } catch (e) { trSetStatus('复制失败，请手动选择文本', 'error'); }
          document.body.removeChild(ta);
        });
      } else {
        var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta);
        ta.select(); try { document.execCommand('copy'); done(); } catch (e) { trSetStatus('复制失败，请手动选择文本', 'error'); }
        document.body.removeChild(ta);
      }
    });
    if ($('#trSpeak')) $('#trSpeak').addEventListener('click', function () {
      var out = $('#trOutput');
      if (!out || !('speechSynthesis' in window)) { trSetStatus('当前浏览器不支持朗读', 'error'); return; }
      var t = out.textContent.trim();
      if (!t || out.querySelector('.tr-placeholder')) { trSetStatus('暂无译文可朗读', 'error'); return; }
      try {
        speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(t);
        u.lang = trTarget ? trTarget.value : 'zh-CN';
        speechSynthesis.speak(u);
        trSetStatus('正在朗读', 'ok');
      } catch (e) { trSetStatus('朗读失败', 'error'); }
    });
    document.querySelectorAll('.tr-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        if (!trInput) return;
        if (trTimer) { clearTimeout(trTimer); trTimer = null; }
        trInput.value = b.getAttribute('data-text') || '';
        trSyncCount();
        trTranslate();
      });
    });

    update();
    setInterval(update, 1000);

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () {}); });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
