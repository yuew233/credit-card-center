// 中英文切换：界面文字双语，卡名、银行名、伙伴名和用户输入的数据不翻译。
// 默认中文，选择记在 localStorage。t() 缺 key 时回退显示 key 本身。

import { createContext, useContext } from 'react';

export type Lang = 'zh' | 'en';

const LANG_KEY = 'credit-card-center-lang';

function readInitialLang(): Lang {
  try {
    return localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'zh';
  } catch {
    return 'zh';
  }
}

let current: Lang = typeof localStorage !== 'undefined' ? readInitialLang() : 'zh';

export function getLang(): Lang {
  return current;
}

export function setLangModule(l: Lang): void {
  current = l;
  try {
    localStorage.setItem(LANG_KEY, l);
  } catch {
    /* ignore */
  }
}

export const STRINGS: Record<string, { zh: string; en: string }> = {
  // ---- App ----
  'app.title': { zh: '卡包', en: 'Cards' },
  'app.subtitle': { zh: '', en: '' },
  'tab.reimburse': { zh: '报销', en: 'Reimbursements' },
  'tab.holdings': { zh: '持卡', en: 'Cards' },
  'tab.transfers': { zh: '转分', en: 'Transfers' },
  'tab.earn': { zh: '刷哪张', en: 'Best Card' },
  'tab.settings': { zh: '设置', en: 'Settings' },
  'btn.import': { zh: '导入', en: 'Import' },
  'btn.sample': { zh: '示例卡', en: 'Samples' },
  'btn.export': { zh: '导出', en: 'Export' },
  'btn.clear': { zh: '清空', en: 'Clear' },
  'confirm.clear': { zh: '清空全部数据？', en: 'Clear all data?' },
  'msg.cleared': { zh: '已清空。', en: 'Cleared.' },
  'msg.sampleLoaded': { zh: '示例 {n} 张（假数据）', en: '{n} sample cards (fake)' },
  'msg.sampleFailed': { zh: '加载失败', en: 'Load failed' },
  'msg.imported': { zh: '已导入 {cards} 卡 · {uses} 记录 · {ignored} 忽略', en: 'Imported {cards} cards · {uses} records · {ignored} ignored' },
  'msg.importFailed': { zh: '导入失败：{err}', en: 'Import failed: {err}' },
  'welcome.title': { zh: '导入卡片', en: 'Import cards' },
  'welcome.li1': { zh: '导入备份', en: 'Import backup' },
  'welcome.li2': { zh: '或加载示例卡', en: 'Or load samples' },
  'welcome.li3': { zh: '或在「持卡」手动添加', en: 'Or add manually in Cards' },
  'welcome.note': { zh: '数据仅存本浏览器', en: 'Data stays in this browser' },
  'app.footer': { zh: '以银行官网为准 · 转分不可逆', en: 'Issuer terms govern · Transfers irreversible' },
  'app.version': { zh: 'v1.8.26', en: 'v1.8.26' },

  // ---- 通用 ----
  'common.unknownDate': { zh: '待确认', en: 'To confirm' },
  'common.save': { zh: '保存', en: 'Save' },
  'common.cancel': { zh: '取消', en: 'Cancel' },
  'common.close': { zh: '关闭', en: 'Close' },
  'common.collapse': { zh: '收起', en: 'Collapse' },
  'common.edit': { zh: '编辑', en: 'Edit' },
  'common.delete': { zh: '删除', en: 'Delete' },
  'common.add': { zh: '添加', en: 'Add' },
  'common.allBanks': { zh: '全部银行', en: 'All banks' },
  'common.yes': { zh: '是', en: 'Yes' },
  'common.no': { zh: '否', en: 'No' },
  'common.note': { zh: '备注', en: 'Note' },
  'common.info': { zh: '说明', en: 'Details' },
  'common.unknown': { zh: '未知', en: 'Unknown' },

  // ---- 报销 ----
  'reimburse.total': { zh: '本期未用总额 ${total}', en: 'Unused this period: ${total}' },
  'reimburse.totalNote': { zh: '本期 · 不含免房晚', en: 'This period · excl. free nights' },
  'reimburse.unused': { zh: '未用', en: 'Unused' },
  'reimburse.used': { zh: '已用', en: 'Used' },
  'reimburse.all': { zh: '全部', en: 'All' },
  'reimburse.noCards': { zh: '暂无卡片', en: 'No cards' },
  'reimburse.goAddCard': { zh: '＋ 添加', en: '＋ Add' },
  'reimburse.noBenefits': { zh: '无', en: 'None' },
  'reimburse.remaining': { zh: '{amount}', en: '{amount}' },
  'reimburse.until': { zh: '{date}', en: '{date}' },
  'reimburse.notCounted': { zh: '', en: '' },
  'reimburse.notStarted': { zh: '第二年起 · {date}', en: 'Year 2 · {date}' },
  'reimburse.notStartedNoDate': { zh: '第二年起', en: 'Year 2' },
  'reimburse.usedThisPeriod': { zh: '已用 {amount}', en: 'Used {amount}' },
  'reimburse.markUsed': { zh: '标记已用', en: 'Mark used' },
  'reimburse.slideMarkUsed': { zh: '滑动标记已用 ››', en: 'Slide to mark used ››' },
  'reimburse.slidePrefix': { zh: '滑动', en: 'Slide' },
  'reimburse.markedUsed': { zh: '✓ 已用', en: '✓ Used' },
  'reimburse.logAmountPh': { zh: '记一笔金额', en: 'Log an amount' },
  'reimburse.log': { zh: '记录', en: 'Log' },
  'reimburse.ignore': { zh: '忽略', en: 'Ignore' },
  'reimburse.ignoreConfirmTitle': { zh: '忽略这项报销？', en: 'Ignore this credit?' },
  'reimburse.ignoreConfirm': { zh: '「{name}」将收进底部「已忽略」区，不计入未用总额。可随时恢复。', en: '“{name}” will move to the Ignored section and stop counting toward your unused total. You can restore it anytime.' },
  'reimburse.editNamePh': { zh: '福利名称', en: 'Benefit name' },
  'reimburse.editAmountPh': { zh: '额度', en: 'Amount' },
  'reimburse.editNotePh': { zh: '说明', en: 'Note' },
  'reimburse.deleteBenefit': { zh: '删除', en: 'Delete' },
  'reimburse.deleteConfirm': { zh: '确定删除「{name}」吗？', en: 'Delete “{name}”?' },
  'reimburse.ignored': { zh: '已忽略（{n}）', en: 'Ignored ({n})' },
  'reimburse.restore': { zh: '恢复', en: 'Restore' },
  'reimburse.doordashNote': { zh: '自提有最低消费', en: 'Pickup minimum applies' },
  'reimburse.doordashUsed': { zh: '（已用）', en: '(used)' },
  'reimburse.expiringSoon': { zh: '临期', en: 'Expiring soon' },
  'reimburse.summaryUnusedTitle': { zh: '未用', en: 'Unused' },
  'reimburse.summaryUnusedSub': { zh: '本期美元额度', en: 'Dollar allowances, this period' },
  'reimburse.summaryExpiringTitle': { zh: '临期', en: 'Expiring' },
  'reimburse.summaryExpiringUnit': { zh: ' 项', en: ' items' },
  'reimburse.summaryExpiringSub': { zh: '45 天内', en: 'Within 45 days' },
  'reimburse.summaryExpiringNone': { zh: '无', en: 'None' },
  'reimburse.bankSummary': { zh: '{cards} 卡 · {items} 项', en: '{cards} cards · {items} items' },
  'reimburse.cardSummary': { zh: '{items} 项', en: '{items} items' },
  'reimburse.howto': { zh: '点按标记/撤销 · 眼睛忽略', en: 'Tap to mark/undo · Eye to ignore' },
  'period.anniversary': { zh: '周年', en: 'Anniversary' },
  'period.calendarYear': { zh: '自然年', en: 'Calendar year' },
  'period.monthly': { zh: '每月', en: 'Monthly' },
  'period.semiH1': { zh: '上半年', en: 'H1' },
  'period.semiH2': { zh: '下半年', en: 'H2' },
  'period.multiYear': { zh: '每 {n} 月', en: 'Every {n} mo' },
  'period.perStay': { zh: '每次入住', en: 'Per stay' },
  'period.oneTime': { zh: '一次性', en: 'One-time' },

  // ---- 持卡 ----
  'holdings.eligible': { zh: '可开', en: 'Eligible' },
  'holdings.notYet': { zh: '不可开', en: 'Not eligible' },
  'holdings.unknown': { zh: '待确认', en: 'To confirm' },
  'holdings.f524': { zh: '5/24', en: '5/24' },
  'holdings.all': { zh: '全部', en: 'All' },
  'holdings.canOpen': { zh: '可开', en: 'Eligible' },
  'holdings.cannotOpen': { zh: '不可开', en: 'Not eligible' },
  'holdings.addCard': { zh: '＋ 添加卡片', en: '+ Add card' },
  'holdings.productLabel': { zh: '卡产品', en: 'Card' },
  'holdings.openedOn': { zh: '开卡日期', en: 'Opened date' },
  'holdings.lastBonusLabel': { zh: '上次奖励', en: 'Last bonus' },
  'holdings.addHint': { zh: '设置页可导入备份', en: 'Import in Settings' },
  'holdings.empty': { zh: '无', en: 'None' },
  'holdings.footNote': { zh: '自上次奖励起算 · 关卡不重置', en: 'From last bonus · Closing doesn\'t reset' },
  'holdings.open': { zh: '持有中', en: 'Open' },
  'holdings.closed': { zh: '已关卡', en: 'Closed' },
  'holdings.openWithCount': { zh: '持有 · {n}', en: 'Open · {n}' },
  'holdings.closedWithCount': { zh: '已关 · {n}', en: 'Closed · {n}' },
  'holdings.statusEligible': { zh: '可申请', en: 'Eligible' },
  'holdings.statusNotYet': { zh: '不可申请', en: 'Not eligible' },
  'holdings.lastBonusEst': { zh: '估 {date}', en: 'Est. {date}' },
  'holdings.f524Title': { zh: '5/24', en: '5/24' },
  'holdings.f524ListTitle': { zh: '{n} 张', en: '{n} cards' },
  'holdings.f524ClosedNote': { zh: '（已关）', en: ' (closed)' },
  'holdings.f524Dropout': { zh: ' 掉出', en: ' drops off' },
  'holdings.f524UnknownNote': { zh: '{n} 张日期未知，未计入', en: '{n} undated cards excluded' },
  'holdings.rulesP1': { zh: 'Chase 5/24（商业卡不计）· Sapphire 48 个月', en: 'Chase 5/24 (business excl.) · Sapphire 48 mo' },
  'holdings.rulesP2': { zh: 'AmEx 一生一次 · Marriott 交叉限制见下', en: 'AmEx once/lifetime · Marriott cross-limits below' },
  'holdings.rulesP3a': { zh: 'Marriott：', en: 'Marriott: ' },
  'holdings.rulesP3Link': { zh: '来源', en: 'Source' },
  'holdings.rulesP3b': { zh: 'Boundless/Bold ↔ Brilliant：奖励后 24 个月互限（+90 天新卡限制）；可同时持有。Bountiful、Marriott Business、Bevy 不互限。', en: 'Boundless/Bold ↔ Brilliant: 24-mo cross-limit (+90-day new-card limit); holding both OK. Bountiful / Marriott Business / Bevy exempt.' },
  'holdings.rulesP3c': { zh: 'Brilliant {date} 开 → Boundless 约 {year} 年底可拿', en: 'Brilliant {date} → Boundless ~end {year}' },
  'holdings.rulesP4': { zh: 'Ink Cash/Unlimited 同家族 · Preferred 曾持有可能无奖励（申请前提示）· 关卡不重置', en: 'Ink Cash/Unlimited same family · Preferred ever-held may block (pre-check shown) · Closing doesn\'t reset' },
  'holdings.rulesP5': { zh: 'Citi AA 48 个月 · Ink 24 个月', en: 'Citi AA 48 mo · Ink 24 mo' },
  'holdings.statusUnknown': { zh: '待确认', en: 'To confirm' },
  'holdings.rule': { zh: '规则', en: 'Rule' },
  'holdings.business': { zh: '商业卡', en: 'Business' },
  'holdings.personal': { zh: '个人卡', en: 'Personal' },
  'holdings.nextEligible': { zh: '下次 {date}', en: 'Next {date}' },
  'holdings.estimated': { zh: '（估算）', en: '(estimated)' },
  'holdings.closedOn': { zh: '关卡日期', en: 'Closed date' },
  'holdings.closedOnHint': { zh: '关卡日期', en: 'Closed date' },
  'holdings.lastBonus': { zh: '上次拿奖励', en: 'Last bonus' },
  'holdings.bonusReceived': { zh: '是否拿过奖励', en: 'Bonus received' },
  'holdings.annualFee': { zh: '年费', en: 'Annual fee' },
  'holdings.annualFeeUnknown': { zh: '未知', en: 'Unknown' },
  'holdings.deleteConfirm': { zh: '删除「{name}」？', en: 'Delete “{name}”?' },
  'churn.noRule': { zh: '只看 5/24', en: '5/24 only' },
  'churn.noRuleOpen': { zh: '持有中 · 只看 5/24', en: 'Open · 5/24 only' },
  'churn.lifetimeTaken': { zh: '一生一次 · 已拿', en: 'Once/lifetime · received' },
  'churn.lifetimeNotTaken': { zh: '一生一次 · 未拿', en: 'Once/lifetime · not received' },
  'churn.lifetimeUnknown': { zh: '一生一次 · 待确认', en: 'Once/lifetime · unconfirmed' },
  'churn.everHad': { zh: '曾持有 · 可能无奖励', en: 'Ever held · bonus may be denied' },
  'churn.everHadNo': { zh: '未持有过', en: 'Never held' },
  'churn.monthsSinceBonus': { zh: '距奖励 {months} 个月', en: '{months} mo since bonus' },
  'churn.estimateFromOpened': { zh: '按开卡日估算', en: 'Estimated from opened date' },
  'churn.noDates': { zh: '缺日期', en: 'Dates missing' },
  'churn.sapphireBoth': { zh: 'Sapphire 只能持一 · {months} 个月', en: 'One Sapphire only · {months} mo' },
  'churn.sapphireMonths': { zh: 'Sapphire {months} 个月', en: 'Sapphire {months} mo' },
  'churn.sapphireOneOpen': { zh: 'Sapphire 只能持一', en: 'One Sapphire only' },
  'churn.inkTaken': { zh: 'Ink 家族已拿', en: 'Ink family bonus received' },
  'churn.inkUnknown': { zh: 'Ink 家族待确认', en: 'Ink family unconfirmed' },
  'churn.inkOk': { zh: 'Ink 家族未拿', en: 'Ink family not received' },
  'churn.marriottLifetime': { zh: '一生一次 · 已拿', en: 'Once/lifetime · received' },
  'churn.marriottCross': { zh: 'Marriott 交叉 {months} 个月', en: 'Marriott cross-limit {months} mo' },
  'churn.marriottConflictBoundless': { zh: 'Brilliant 奖励 {bonus} 后 24 个月内 Boundless 无奖励 · Bountiful 可申', en: 'No Boundless bonus within 24 mo of Brilliant {bonus} · Bountiful OK' },
  'churn.marriottConflictBrilliant': { zh: '24 个月内 Boundless 无奖励', en: 'No Boundless bonus for 24 mo' },
  'churn.estShort': { zh: '估算', en: 'estimated' },
  'churn.custom': { zh: '自定义卡', en: 'Custom card' },

  // ---- 转分 ----
  'transfers.warnShort': { zh: '转分不可逆', en: 'Transfers are irreversible' },
  'transfers.warn': { zh: '确认账户一致', en: 'Confirm account match' },
  'transfers.valueLine': { zh: '¢/点', en: '¢/pt' },
  'transfers.verifiedOn': { zh: '{date}', en: '{date}' },
  'transfers.bonusTitle': { zh: '+{pct}% → {to}', en: '+{pct}% → {to}' },
  'transfers.centsPerPt': { zh: '美分/点', en: 'cents/pt' },
  'transfers.starTitle': { zh: '推荐', en: 'Recommended' },
  'transfers.byPartner': { zh: '伙伴', en: 'Partner' },
  'transfers.byBank': { zh: '银行', en: 'Bank' },
  'transfers.count': { zh: '{n} 条', en: '{n}' },
  'transfers.bonuses': { zh: '奖励', en: 'Bonuses' },
  'transfers.noBonuses': { zh: '无', en: 'None' },
  'transfers.ended': { zh: '已结束（{n}）', en: 'Ended ({n})' },
  'transfers.endedOn': { zh: '{date} 结束', en: 'Ended {date}' },
  'transfers.until': { zh: '至 {date}', en: 'Ends {date}' },
  'transfers.expiringSoon': { zh: '临期', en: 'Ending soon' },
  'transfers.sources': { zh: '{n}', en: '{n}' },
  'transfers.airline': { zh: '航司', en: 'Airline' },
  'transfers.hotel': { zh: '酒店', en: 'Hotel' },
  'transfers.showRest': { zh: '其余 {n}', en: '{n} more' },
  'transfers.hideRest': { zh: '收起', en: 'Collapse' },
  'transfers.calc': { zh: '换算器', en: 'Calculator' },
  'transfers.calcCurrency': { zh: '积分', en: 'Points' },
  'transfers.calcPartner': { zh: '转到', en: 'Transfer to' },
  'transfers.calcAmount': { zh: '点数', en: 'Points' },
  'transfers.calcOut': { zh: '到账', en: '→' },
  'transfers.calcBonusIn': { zh: '+{pct}% 已计入', en: '+{pct}% included' },
  'transfers.ratio': { zh: '{ratio}', en: '{ratio}' },
  'transfers.ratioAfter': { zh: '加成 {ratio}', en: 'Bonus {ratio}' },
  'transfers.usdValue': { zh: '{value}', en: '{value}' },
  'transfers.minTransfer': { zh: '最低 {n}', en: 'Min {n}' },
  'transfers.arrival': { zh: '到账 {text}', en: 'Arrival {text}' },
  'transfers.verified': { zh: '{date}', en: '{date}' },
  'transfers.edit': { zh: '编辑这条', en: 'Edit this' },
  'transfers.cancelEdit': { zh: '取消编辑', en: 'Cancel edit' },
  'transfers.editRatio': { zh: '比例', en: 'Ratio' },
  'transfers.editStar': { zh: '★ 推荐', en: '★ Recommended' },
  'transfers.editStarReason': { zh: '理由', en: 'Why' },
  'transfers.editNote': { zh: '备注', en: 'Note' },
  'transfers.miles': { zh: '里程', en: 'miles' },
  'transfers.points': { zh: '积分', en: 'points' },

  // ---- 刷哪张 ----
  'earn.banner': { zh: '{cats} 5% · 至 {until} · 上限 $1,500', en: '{cats} 5% · until {until} · $1,500 cap' },
  'earn.noBanner': { zh: '', en: '' },
  'earn.showAll': { zh: '全部', en: 'All' },
  'earn.showMine': { zh: '我的', en: 'Mine' },
  'earn.myBest': { zh: '📌 最佳', en: '📌 Best' },
  'earn.bestLabel': { zh: '最佳', en: 'Best' },
  'earn.marketBest': { zh: '★ 市场', en: '★ Market' },
  'earn.marketN': { zh: '市场 #{n}', en: 'Market #{n}' },
  'earn.gapHigher': { zh: '+{gap}pp', en: '+{gap}pp' },
  'earn.gapLower': { zh: '-{gap}pp', en: '-{gap}pp' },
  'earn.legend': { zh: 'UR 2.05¢ · MR 2.0¢ · Citi 1.95¢ · CapOne 1.85¢', en: 'UR 2.05¢ · MR 2.0¢ · Citi 1.95¢ · CapOne 1.85¢' },
  'earn.expandMine': { zh: '其余 {n}', en: '{n} more' },
  'earn.collapseMine': { zh: '收起', en: 'Collapse' },
  'earn.expandMarket': { zh: '市场其余 {n}', en: '{n} more market' },
  'earn.collapseMarket': { zh: '收起', en: 'Collapse' },
  'earn.addOne': { zh: '＋ 加一条', en: '+ Add one' },
  'earn.addCardPh': { zh: '卡名，如 Venture X', en: 'Card name, e.g. Venture X' },
  'earn.addRatePh': { zh: '返现 / 倍率，如 2x', en: 'Cashback / multiplier, e.g. 2x' },
  'earn.addReasonPh': { zh: '理由', en: 'Reason' },
  'earn.editRate': { zh: '返现 / 倍率', en: 'Cashback / multiplier' },
  'earn.ratePh': { zh: '如 5% / 3x', en: 'e.g. 5% / 3x' },
  'earn.editReason': { zh: '理由', en: 'Reason' },
  'earn.editNote': { zh: '备注', en: 'Note' },
  'earn.editPending': { zh: '待确认', en: 'To confirm' },
  'earn.deleteConfirm': { zh: '确定删除「{name}」这条吗？', en: 'Delete the “{name}” row?' },
  'earn.rankSecond': { zh: '次选', en: 'Also good' },
  'earn.rankConsider': { zh: '可考虑', en: 'Consider' },
  'earn.expired': { zh: '已过期', en: 'Expired' },
  'earn.pendingBadge': { zh: '待确认', en: 'To confirm' },
  'earn.unverifiedRate': { zh: '待确认', en: 'To confirm' },
  'earn.marketSource': { zh: '{source}', en: '{source}' },
  'earn.marketVerified': { zh: '{date}', en: '{date}' },
  'earn.footNote': { zh: '「待确认」勿据此决策', en: 'Don\'t act on unconfirmed rows' },
  // ---- 设置 ----
  'settings.title': { zh: '设置', en: 'Settings' },
  'settings.language': { zh: '语言', en: 'Language' },
  'settings.theme': { zh: '主题', en: 'Theme' },
  'settings.themeLight': { zh: '浅色', en: 'Light' },
  'settings.themeDark': { zh: '深色', en: 'Dark' },
  'settings.changelog': { zh: '更新记录', en: 'Changelog' },
  'settings.changelogOpen': { zh: '查看每个版本的更改', en: 'View changes by version' },
  'settings.data': { zh: '数据', en: 'Data' },
  'settings.localNote': { zh: '数据只保存在浏览器 localStorage，不上传服务器。换浏览器或清缓存会丢，记得导出备份。', en: 'Data stays in this browser’s localStorage, never uploaded. Switching browsers or clearing cache loses it — export a backup.' },

  'dates.unknown': { zh: '未知', en: 'Unknown' },
};

/** 目录里的开卡规则说明（中文原文 → 英文），供 churn 引擎按当前语言取用。 */
export const RULE_NOTE_EN: Record<string, string> = {
  '48 个月规则是否适用待确认，不要按它决策。': '48-mo rule unconfirmed',
  'AmEx 各卡一生一次奖励。': 'Once/lifetime',
  'Citi AA 个人 48 个月': 'Citi AA personal 48 mo',
  'Citi AA 商业 48 个月': 'Citi AA business 48 mo',
  'Ink Cash/Unlimited 同家族 · 一次奖励': 'Ink same family · one bonus',
  'ThankYou 48 个月': 'ThankYou 48 mo',
  '与 Brilliant 交叉 24 个月（+90 天）· 可同时持有':
    'Brilliant cross-limit 24 mo (+90d) · holding both OK',
  '与 Boundless 不互限 · 只看 5/24': 'No Boundless cross-limit · 5/24 only',
  '与 Boundless 交叉 24 个月 · 可同时持有 · 本卡一生一次':
    'Boundless cross-limit 24 mo · holding both OK · once/lifetime',
  '同卡 24 个月（估算，待确认）。': 'Same card 24 mo (est.)',
  '同卡 24 个月': 'Same card 24 mo',
  '无严格间隔规则（首年返现翻倍只给一次）。': 'No strict interval',
  '无间隔规则。': 'No interval',
  '只看 5/24': '5/24 only',
  '只看 5/24 · Prime 5% / 普通 3% 待确认':
    '5/24 only Version unconfirmed: Prime Visa 5%, regular Amazon Visa 3%.',
  '只看 5/24 · 需 Gold $50/年 · 3% 返券商足值':
    '5/24 only Must keep Robinhood Gold ($50/yr) or the card closes; 3% is full value only when redeemed into the brokerage account.',
  '曾持有可能无奖励 · 申请前有提示':
    'Ever held may block · pre-check shown',
  '每张卡一生一次奖励。': 'Once/lifetime',
  'Sapphire 48 个月 · 只能持一':
    'Sapphire 48 mo · one only',
  '间隔规则待确认。': 'Interval unconfirmed',
};

export function ruleNoteEn(note: string): string {
  return current === 'en' ? (RULE_NOTE_EN[note] ?? note) : note;
}

export function t(key: string, vars?: Record<string, string | number>): string {
  const s = STRINGS[key];
  const raw = s ? s[current] : key;
  if (!vars) return raw;
  return Object.entries(vars).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), raw);
}

export interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

export const LangContext = createContext<LangContextValue>({ lang: current, setLang: () => {}, t });

export function useLang(): LangContextValue {
  return useContext(LangContext);
}
