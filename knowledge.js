/* ============================================================
   李颖的工作台 · 外贸实操知识库 + 每周话术轮换 + 翻译词典
   说明：HS 编码等归类信息为常见参考，最终以海关/货代确认为准。
   ============================================================ */
(function (global) {
  'use strict';

  /* ---------- 六分类实操方案 ---------- */
  var TOPICS = {
    '报价核算': [
      {
        keywords: ['FOB', 'fob', '报价', '核算', '成本', '怎么算'],
        q: 'FOB 报价怎么核算？',
        steps: [
          '列出采购成本：向供应商确认假睫毛单价（含包装），记录供应商名称与报价日期。',
          '加国内费用：国内运输 + 包装耗材 + 报关费 + 港杂费，按单摊到每个 SKU。',
          '换算币种：(采购成本 + 国内费用) ÷ 当日汇率。',
          '加利润：FOB = 上述金额 × (1 + 目标利润率)，利润率建议按客户分级设定。',
          '在台账登记报价版本与有效期，避免同一客户前后报价不一致。'
        ],
        templates: [
          'Dear {客户},\\nPlease find attached our quotation for {产品} under FOB {港口} terms, valid for 15 days.\\nBest regards, Liying',
          'Hi {客户},\\nAttached is our best FOB {港口} offer for {产品}. Price is based on {数量} pcs and valid till {日期}.\\nThanks, Liying',
          '{客户} 您好，\\n附件为 {产品} 的 FOB {港口} 报价单，有效期至 {日期}。如需调整数量或包装，我可重新核算。\\n李颖'
        ],
        note: '假睫毛常涉及退税，核算时确认供应商能否提供增值税发票，这会影响最终成本。'
      },
      {
        keywords: ['CIF', 'cif', '运费', '保险', '到岸'],
        q: 'CIF / 含运费报价怎么算？',
        steps: [
          '先按上条算出 FOB 价。',
          '向货代确认海运/空运运费，按体积重或实际重取大者。',
          '保险费 = (FOB + 运费) × 保险费率（通常 0.1%–0.3%，以货代确认为准）。',
          'CIF = FOB + 运费 + 保险费，报价时写明目的港。'
        ],
        templates: [
          'Dear {客户},\\nOur CIF {目的港} price for {产品} is {价格}/pc, including freight and insurance.\\nLiying',
          'Hi {客户},\\nFor CIF {目的港}, the price is {价格}. Lead time {天数} days after deposit.\\nThanks, Liying'
        ],
        note: '运费波动大，CIF 报价有效期建议不超过 7–15 天，并在报价单注明。'
      },
      {
        keywords: ['样品费', 'sample fee', '快递费', '免费样品'],
        q: '样品费和快递费怎么收？',
        steps: [
          '样品费按成本价收取，快递费按实际到付或预付。',
          '明确告知客户：正式下单后样品费可抵扣货款。',
          '在订单台账的"样品跟进"待办中记录寄出日期与单号。',
          '客户签收后 3–5 天主动询问反馈。'
        ],
        templates: [
          'Hi {客户},\\nSample fee is {金额}, courier fee {金额}. We will deduct the sample fee from your first order.\\nLiying',
          'Dear {客户},\\nSamples are being prepared. Tracking No: {单号}. Please let me know once received.\\nLiying'
        ],
        note: '高价值定制样品建议收全款，普通现货样品可灵活处理。'
      }
    ],

    'HS 编码查询': [
      {
        keywords: ['HS', 'hs编码', '海关编码', '假睫毛编码', '归类'],
        q: '假睫毛出口 HS 编码怎么归类？',
        steps: [
          '先确认材质：化纤（化纤毛）、真人发、动物毛，材质不同归类不同。',
          '常见参考：化纤制假睫毛多归入 6704.20（假发、假睫毛类，人造材料制）；其他材质可能归入 6704.11 / 6704.19。',
          '把品名、材质、用途、品牌、型号五项要素整理给货代，让货代在报关行系统复核。',
          '首次出口前建议向海关或专业报关行书面确认，避免归类错误导致查验或退税问题。'
        ],
        templates: [
          '您好，请帮忙确认以下产品的 HS 编码：品名 {产品}，材质 {材质}，用途 {用途}，是否可退税？谢谢。',
          'Hi, could you help confirm the HS code for {产品} made of {材质}? We need it for customs declaration. Thanks.'
        ],
        note: '⚠️ 以上为常见归类参考，不是最终结论。以海关/货代书面确认为准，不要直接沿用他人编码。'
      },
      {
        keywords: ['胶水', '睫毛胶', '胶水编码', '危险品'],
        q: '睫毛胶水出口编码和运输注意什么？',
        steps: [
          '胶水可能归入 3506（粘合剂）或 3304（美容制剂），取决于成分与用途，需按实际成分确认。',
          '胶水通常含溶剂，空运/海运可能需要危险品鉴定（MSDS / 运输鉴定书）。',
          '向供应商索取 MSDS 和成分表，交给货代判定运输条件。',
          '单独在报关资料中列明胶水项，不要与假睫毛混报。'
        ],
        templates: [
          '您好，睫毛胶水需要出口，请问是否按危险品运输？需要哪些资料（MSDS/鉴定书）？',
          'Hi, we are shipping lash glue. Could you advise if it requires dangerous goods documentation?'
        ],
        note: '⚠️ 胶水的运输条件必须由货代/承运人确认，不要自行按普货申报。'
      }
    ],

    '报关资料': [
      {
        keywords: ['报关', '资料', '单据', '发票', '装箱单', '提单'],
        q: '出口报关需要准备哪些资料？',
        steps: [
          '商业发票 Commercial Invoice：品名、数量、单价、总价、币种、贸易术语。',
          '装箱单 Packing List：箱数、毛重、净重、体积、每箱明细。',
          '买卖合同 / 形式发票：与发票金额一致。',
          '报关委托书：委托货代报关。',
          '提单确认件 B/L：核对收货人、通知方、目的港、件重尺。',
          '特殊项：胶水的 MSDS、品牌授权（如有）、原产地证（客户要求时）。'
        ],
        templates: [
          'Hi {客户},\\nAttached are the commercial invoice and packing list for shipment {订单号}. Please confirm before we submit customs.\\nLiying',
          '您好，报关资料已整理好：发票、装箱单、委托书、提单确认件。请核对收货人信息后回复确认。'
        ],
        note: '发票金额、装箱单重量、提单件重尺三处必须一致，不一致是查验高发原因。'
      },
      {
        keywords: ['查验', '报关被查', '放行'],
        q: '报关被查验怎么办？',
        steps: [
          '第一时间联系货代，确认查验类型（机检/人工开箱）和原因。',
          '核对申报要素是否与实际货物一致：品名、材质、数量、重量。',
          '补充资料（MSDS、成分说明、产品图片）给报关行。',
          '记录查验产生的仓储/查验费，评估是否向客户说明。',
          '放行后在台账更新节点，并同步客户。'
        ],
        templates: [
          'Hi {客户},\\nCustoms inspection is ongoing. We are coordinating with the forwarder and will update you once released.\\nLiying'
        ],
        note: '查验期间不要催促客户付款或发货承诺，先解决放行。'
      }
    ],

    '议价谈判': [
      {
        keywords: ['压价', '降价', '议价', '太贵', '便宜', 'discount'],
        q: '客户压价 15%，怎么谈？',
        steps: [
          '先问清对方目标价的依据：是竞品报价、预算限制还是测试订单。',
          '不直接降价，先交换条件：提高 MOQ、改付款方式（如 100% 预付）、减少包装、去掉赠品。',
          '给出阶梯报价：1000 件 / 3000 件 / 5000 件不同单价，让客户看到量的价值。',
          '强调差异化：毛质、胶条工艺、款式更新速度、售后补损。',
          '最低价要设内部底线，超过底线转上级或放弃，不要无底线让利。'
        ],
        templates: [
          'Hi {客户},\\nI understand your target price. At {数量} pcs we can offer {价格}, but for {目标价} we would need {条件}. Would that work for you?\\nLiying',
          'Dear {客户},\\nOur price reflects the {工艺} quality and {服务}. If we increase the order to {数量}, I can apply {折扣} discount.\\nBest, Liying',
          '{客户} 您好，理解您的预算。这个价格对应的是 {材质} 和 {工艺}。如果数量提升到 {数量}，我可以申请 {折扣} 的阶梯价。'
        ],
        note: '降价必须换条件，否则客户会认为还有空间，下次继续压。'
      },
      {
        keywords: ['运费', '包邮', '免运费', 'freight'],
        q: '客户要求包邮怎么处理？',
        steps: [
          '核算运费占货值比例，超过 5% 不建议全包。',
          '改为阶梯条件：订单满 {金额} 包邮，或客户承担一半。',
          '在报价中把运费单列，让客户看到成本构成。',
          '把包邮作为促销条件绑定首单或季度返单。'
        ],
        templates: [
          'Hi {客户},\\nFreight is {金额}. We can cover half if the order reaches {数量} pcs.\\nLiying'
        ],
        note: '不要默默承担运费，客户不会因此增加忠诚度，只会形成预期。'
      }
    ],

    '尾款催收': [
      {
        keywords: ['尾款', '催收', '催款', '未付款', 'balance', '逾期'],
        q: '尾款逾期怎么催收？',
        steps: [
          '到期前 3 天：温和提醒，附对账单和付款信息。',
          '到期当天：确认客户是否已安排付款，询问预计时间。',
          '逾期 3 天：明确说明影响货期，要求给出具体付款日期。',
          '逾期 7 天：暂停排产/发货，升级到负责人，同时保留书面记录。',
          '逾期 15 天以上：评估是否走法律或信保途径，停止新订单承接。'
        ],
        templates: [
          'Hi {客户},\\nHope you are well. Just a friendly reminder that the balance of {金额} for order {订单号} is due on {日期}. Payment details attached.\\nLiying',
          'Dear {客户},\\nWe noticed the balance of {金额} is still pending. Could you please confirm the payment date? Delivery schedule depends on receipt.\\nLiying',
          '{客户} 您好，{订单号} 的尾款 {金额} 尚未到账。为不影响交期，烦请今日安排付款，并把水单发我核实。谢谢。'
        ],
        note: '催收全程书面留痕（邮件/WhatsApp），避免口头承诺无法追溯。'
      }
    ],

    '客诉处理': [
      {
        keywords: ['客诉', '投诉', '破损', '质量', '退货', '少货', 'complaint'],
        q: '客户投诉货不对板 / 破损怎么办？',
        steps: [
          '先响应后定责：24 小时内回复，表示已收到并正在核实，不急于辩解。',
          '要求客户提供证据：照片、视频、订单号、箱号，标注损坏数量。',
          '核对出货记录与装箱照片，判断是生产问题还是运输问题。',
          '给出方案：补发、下次订单抵扣、或部分退款，明确执行时间。',
          '内部记录供应商名称与批次，作为后续供应商评估依据。'
        ],
        templates: [
          'Hi {客户},\\nThank you for letting us know. I am sorry for the inconvenience. Could you please send photos/videos of the {问题} and the box number? We will check and get back within 24 hours.\\nLiying',
          'Dear {客户},\\nWe have reviewed your case. To resolve this, we can {方案}. Please confirm and we will proceed immediately.\\nLiying'
        ],
        note: '不要在证据未核实前承诺全额赔偿，也不要让客户等待超过 24 小时无回复。'
      }
    ]
  };

  /* ---------- 每周话术轮换 ---------- */
  var WEEK_PHRASES = [
    '感谢您的信任，我们会严格按确认的样品标准发货。',
    '如需新品目录或色卡，我可以随时发给您。',
    '本周工厂排产已确认，货期稳定。',
    '样品反馈收到后，我会在 24 小时内给您方案。',
    '长期合作客户我们优先安排生产和售后。'
  ];

  function weekIndex() {
    var epoch = Date.UTC(2026, 0, 5); // 2026-01-05 周一
    var days = Math.floor((Date.now() - epoch) / 86400000);
    return Math.abs(Math.floor(days / 7));
  }

  function currentPhrase() { return WEEK_PHRASES[weekIndex() % WEEK_PHRASES.length]; }

  function pickTemplate(item) {
    if (!item.templates || !item.templates.length) return '';
    return item.templates[weekIndex() % item.templates.length];
  }

  /* ---------- 问答匹配 ---------- */
  function answer(question, category) {
    var q = String(question || '').toLowerCase();
    var pool = [];
    Object.keys(TOPICS).forEach(function (cat) {
      if (category && category !== cat) return;
      TOPICS[cat].forEach(function (item) { pool.push({ cat: cat, item: item }); });
    });
    var best = null, bestScore = 0;
    pool.forEach(function (entry) {
      var score = 0;
      entry.item.keywords.forEach(function (k) { if (q.indexOf(k.toLowerCase()) >= 0) score += k.length >= 3 ? 2 : 1; });
      if (score > bestScore) { bestScore = score; best = entry; }
    });
    if (!best || bestScore === 0) {
      return {
        found: false,
        category: category || '未匹配',
        text: '这个问题我暂时没有收录可直接落地的方案。你可以换一个更具体的问法，例如「客户压价怎么谈」「尾款逾期怎么催」。\n\n本周提示：' + currentPhrase()
      };
    }
    return {
      found: true,
      category: best.cat,
      question: best.item.q,
      steps: best.item.steps,
      template: pickTemplate(best.item),
      note: best.item.note || '',
      weeklyPhrase: currentPhrase()
    };
  }

  function listCategories() { return Object.keys(TOPICS); }

  /* ---------- 本地外贸短语词典（离线可用） ---------- */
  var DICT = [
    { zh: '报价', en: 'quotation', fr: 'devis', de: 'Angebot', es: 'cotización' },
    { zh: '样品', en: 'sample', fr: 'échantillon', de: 'Muster', es: 'muestra' },
    { zh: '定金', en: 'deposit', fr: 'acompte', de: 'Anzahlung', es: 'depósito' },
    { zh: '尾款', en: 'balance', fr: 'solde', de: 'Restbetrag', es: 'saldo' },
    { zh: '货期', en: 'delivery time', fr: 'délai de livraison', de: 'Lieferzeit', es: 'plazo de entrega' },
    { zh: '包装', en: 'package', fr: 'emballage', de: 'Verpackung', es: 'embalaje' },
    { zh: '海运', en: 'sea freight', fr: 'fret maritime', de: 'Seefracht', es: 'flete marítimo' },
    { zh: '空运', en: 'air freight', fr: 'fret aérien', de: 'Luftfracht', es: 'flete aéreo' },
    { zh: '报关', en: 'customs declaration', fr: 'déclaration en douane', de: 'Zollanmeldung', es: 'declaración de aduana' },
    { zh: '发票', en: 'invoice', fr: 'facture', de: 'Rechnung', es: 'factura' },
    { zh: '请查收附件', en: 'please find attached', fr: 'veuillez trouver ci-joint', de: 'anbei finden Sie', es: 'adjunto encontrará' },
    { zh: '谢谢', en: 'thank you', fr: 'merci', de: 'danke', es: 'gracias' }
  ];

  var LANG_KEY = { 'ZH': 'zh', 'EN': 'en', 'FR': 'fr', 'DE': 'de', 'ES': 'es' };

  function localTranslate(text, fromLang, toLang) {
    var from = LANG_KEY[fromLang] || 'en';
    var to = LANG_KEY[toLang] || 'zh';
    var out = String(text || '').trim();
    var hit = false;
    var lower = out.toLowerCase();
    DICT.forEach(function (row) {
      var src = row[from], dst = row[to];
      if (!src || !dst) return;
      var re = new RegExp(src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig');
      if (re.test(lower)) { out = out.replace(re, dst); hit = true; }
    });
    return hit ? out : null;
  }

  /* ---------- 在线翻译（可选，失败降级本地） ---------- */
  var ONLINE_LANG = { 'ZH': 'zh-CN', 'EN': 'en', 'FR': 'fr', 'DE': 'de', 'ES': 'es' };
  function onlineTranslate(text, from, to) {
    var pair = (ONLINE_LANG[from] || 'en') + '|' + (ONLINE_LANG[to] || 'zh-CN');
    var url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=' + encodeURIComponent(pair);
    return fetch(url, { signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        if (!j.responseData || !j.responseData.translatedText) throw new Error('无译文');
        return j.responseData.translatedText;
      });
  }

  global.Knowledge = {
    TOPICS: TOPICS,
    answer: answer,
    listCategories: listCategories,
    currentPhrase: currentPhrase,
    weekIndex: weekIndex,
    localTranslate: localTranslate,
    onlineTranslate: onlineTranslate,
    DICT: DICT
  };
})(window);
