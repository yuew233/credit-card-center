// 导入 / 导出：纯函数，可在 node 里单测。
// 备份格式 v2（2026-11-28）：{"app":"credit-card-center","version":2,"exportedAt":"<ISO>",
//   "cards":[...],"uses":[...],"ignoredBenefits":[{"bank","cardName","benefitName"}]}
// 本地只存三样：卡单、使用记录、已忽略的福利。福利、年费、返现率、转分都是应用本体，
// 不进备份、不靠导入，随部署更新。
// v1 旧文件（带 benefits / earnRates / transferRates / currencyValues）仍可导入：
// 其中的使用记录按旧福利 id 翻译成（卡 + 福利名），其余参考数据直接忽略。
// 导入是“合并”：卡按（银行 + 卡名）匹配，使用记录按 id 匹配，忽略项按（卡 + 福利名）匹配。
// 卡只需要银行 + 卡名就能导入；开卡日期等字段未知时存为 null，界面显示“待确认”，绝不编造日期。
// 校验失败时整个导入不执行（不做部分导入）。

import type {
  AppState,
  BenefitUse,
  CurrencyValue,
  EarnRate,
  HeldCard,
  TransferBonus,
  TransferRate,
} from '../types';
import { PRODUCT_MAP } from '../data/catalog';
import { benefitKey } from './derived';
import { uid } from './dates';

export interface ExportFile {
  app: 'credit-card-center';
  version: 2;
  exportedAt: string;
  cards: HeldCard[];
  uses: BenefitUse[];
  ignoredBenefits: { bank: string; cardName: string; benefitName: string }[];
}

export function buildExportFile(state: AppState): ExportFile {
  const cardById = new Map(state.cards.map((c) => [c.id, c]));
  const ignoredBenefits: ExportFile['ignoredBenefits'] = [];
  for (const key of state.ignoredBenefits) {
    const [cardId, benefitName] = key.split('::');
    const card = cardById.get(cardId);
    if (!card || !benefitName) continue;
    ignoredBenefits.push({ bank: card.bank, cardName: card.name, benefitName });
  }
  return {
    app: 'credit-card-center',
    version: 2,
    exportedAt: new Date().toISOString(),
    cards: state.cards,
    uses: state.uses,
    ignoredBenefits,
  };
}

// ---------- 解析工具 ----------

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function has(obj: Record<string, unknown>, ...keys: string[]): boolean {
  return keys.some((k) => k in obj && obj[k] !== undefined && obj[k] !== null);
}

function pick<T>(obj: Record<string, unknown>, ...keys: string[]): T | undefined {
  for (const k of keys) if (k in obj && obj[k] !== undefined) return obj[k] as T;
  return undefined;
}

function optStr(obj: Record<string, unknown>, ...keys: string[]): string {
  const v = pick<unknown>(obj, ...keys);
  return typeof v === 'string' ? v : '';
}

function reqStr(obj: Record<string, unknown>, ...keys: string[]): string {
  const v = optStr(obj, ...keys);
  if (!v) throw new Error(`缺少字段：${keys[0]}`);
  return v;
}

function optNum(obj: Record<string, unknown>, ...keys: string[]): number | null {
  const v = pick<unknown>(obj, ...keys);
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
}

function optBool(obj: Record<string, unknown>, ...keys: string[]): boolean {
  const v = pick<unknown>(obj, ...keys);
  return v === true;
}

function optDate(obj: Record<string, unknown>, ...keys: string[]): string | null {
  const v = pick<unknown>(obj, ...keys);
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  return null;
}

function strId(v: unknown): string | undefined {
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string' && v) return v;
  return undefined;
}

function asArray(v: unknown, label: string): unknown[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new Error(`${label} 应为数组`);
  return v;
}

// ---------- 规范化 ----------

export interface NormalizedCard {
  id?: string;
  bank: string;
  name: string;
  productId: string | null;
  kind: 'personal' | 'business';
  annualFee: number | null;
  status: 'open' | 'closed';
  openedOn: string | null;
  closedOn: string | null;
  lastBonusOn: string | null;
  bonusReceived: boolean | null;
  note: string;
  present: Set<string>;
}

export interface NormalizedBenefit {
  id?: string;
  cardId?: string;
  cardBank?: string;
  cardName?: string;
  name: string;
  ignored: boolean;
}

export interface NormalizedUse {
  id?: string;
  cardId?: string;
  cardBank?: string;
  cardName?: string;
  benefitId?: string;
  benefitName?: string;
  amount: number;
  usedOn: string;
  note: string;
}

export interface NormalizedIgnored {
  bank: string;
  cardName: string;
  benefitName: string;
}

export interface ParsedImport {
  version: 1 | 2;
  cards: NormalizedCard[];
  benefits: NormalizedBenefit[];
  uses: NormalizedUse[];
  ignored: NormalizedIgnored[];
  // v1 文件里带的参考数据：解析出来只为翻译旧使用记录，合并时直接忽略
  earnRates: EarnRate[];
  transferRates: TransferRate[];
  transferBonuses: TransferBonus[];
  currencyValues: CurrencyValue[];
}

function normalizeCard(raw: unknown, i: number): NormalizedCard {
  if (!isObj(raw)) throw new Error(`cards[${i}] 不是一个对象`);
  const name = reqStr(raw, 'name', 'name');
  const bank = optStr(raw, 'bank', 'bank');
  const present = new Set<string>();
  for (const [c, s] of [
    ['kind', 'kind'],
    ['status', 'status'],
    ['annualFee', 'annual_fee'],
    ['bonusReceived', 'bonus_received'],
    ['note', 'note'],
    ['productId', 'product_id'],
  ] as const) {
    if (has(raw, c, s)) present.add(c);
  }
  const kindRaw = pick<unknown>(raw, 'kind', 'kind');
  const kind: 'personal' | 'business' = kindRaw === 'business' ? 'business' : 'personal';
  const statusRaw = pick<unknown>(raw, 'status', 'status');
  const status: 'open' | 'closed' = statusRaw === 'closed' ? 'closed' : 'open';
  const annualFee = optNum(raw, 'annualFee', 'annual_fee');
  const bonusRaw = pick<unknown>(raw, 'bonusReceived', 'bonus_received');
  const bonusReceived = typeof bonusRaw === 'boolean' ? bonusRaw : null;
  return {
    id: strId(pick(raw, 'id', 'id')),
    bank,
    name,
    productId: typeof pick(raw, 'productId', 'product_id') === 'string' ? (pick(raw, 'productId', 'product_id') as string) : null,
    kind,
    annualFee,
    status,
    openedOn: optDate(raw, 'openedOn', 'opened_on'),
    closedOn: optDate(raw, 'closedOn', 'closed_on'),
    lastBonusOn: optDate(raw, 'lastBonusOn', 'last_bonus_on'),
    bonusReceived,
    note: optStr(raw, 'note', 'note'),
    present,
  };
}

function normalizeBenefit(raw: unknown, i: number): NormalizedBenefit {
  if (!isObj(raw)) throw new Error(`benefits[${i}] 不是一个对象`);
  const name = reqStr(raw, 'name', 'name');
  return {
    id: strId(pick(raw, 'id', 'id')),
    cardId: strId(pick(raw, 'cardId', 'card_id')),
    cardBank: typeof pick(raw, 'cardBank', 'card_bank') === 'string' ? (pick(raw, 'cardBank', 'card_bank') as string) : undefined,
    cardName: typeof pick(raw, 'cardName', 'card_name') === 'string' ? (pick(raw, 'cardName', 'card_name') as string) : undefined,
    name,
    ignored: optBool(raw, 'ignored', 'ignored'),
  };
}

function normalizeUse(raw: unknown, i: number): NormalizedUse {
  if (!isObj(raw)) throw new Error(`uses[${i}] 不是一个对象`);
  const amount = optNum(raw, 'amount', 'amount') ?? 0;
  const usedOn = optDate(raw, 'usedOn', 'used_on');
  if (!usedOn) throw new Error(`uses[${i}] 缺少有效的 usedOn 日期`);
  return {
    id: strId(pick(raw, 'id', 'id')),
    cardId: strId(pick(raw, 'cardId', 'card_id')),
    cardBank: typeof pick(raw, 'cardBank', 'card_bank') === 'string' ? (pick(raw, 'cardBank', 'card_bank') as string) : undefined,
    cardName: typeof pick(raw, 'cardName', 'card_name') === 'string' ? (pick(raw, 'cardName', 'card_name') as string) : undefined,
    benefitId: strId(pick(raw, 'benefitId', 'benefit_id')),
    benefitName: typeof pick(raw, 'benefitName', 'benefit_name') === 'string' ? (pick(raw, 'benefitName', 'benefit_name') as string) : undefined,
    amount,
    usedOn,
    note: optStr(raw, 'note', 'note'),
  };
}

function normalizeIgnored(raw: unknown, i: number): NormalizedIgnored {
  if (!isObj(raw)) throw new Error(`ignoredBenefits[${i}] 不是一个对象`);
  return {
    bank: optStr(raw, 'bank', 'bank'),
    cardName: reqStr(raw, 'cardName', 'card_name'),
    benefitName: reqStr(raw, 'benefitName', 'benefit_name'),
  };
}

function normalizeEarnRate(raw: unknown, i: number): EarnRate {
  if (!isObj(raw)) throw new Error(`earnRates[${i}] 不是一个对象`);
  const category = reqStr(raw, 'category', 'category');
  const cardName = reqStr(raw, 'cardName', 'card_name');
  const sourceRaw = pick<unknown>(raw, 'source', 'source');
  const marketRank = optNum(raw, 'marketRank', 'market_rank');
  return {
    bank: optStr(raw, 'bank', 'bank'),
    cardName,
    category,
    categoryLabel: optStr(raw, 'categoryLabel', 'category_label') || category,
    rank: optNum(raw, 'rank', 'rank') ?? 99,
    rateText: optStr(raw, 'rateText', 'rate_text'),
    reason: optStr(raw, 'reason', 'reason'),
    note: optStr(raw, 'note', 'note'),
    pending: optBool(raw, 'pending', 'pending'),
    quarterly: optBool(raw, 'quarterly', 'quarterly'),
    validUntil: optDate(raw, 'validUntil', 'valid_until'),
    verifiedOn: optStr(raw, 'verifiedOn', 'verified_on'),
    source: sourceRaw === 'market' ? 'market' : 'mine',
    marketRank,
    feeText: optStr(raw, 'feeText', 'fee_text'),
    sourceNote: optStr(raw, 'sourceNote', 'source_note'),
  };
}

function normalizeTransferRate(raw: unknown, i: number): TransferRate {
  if (!isObj(raw)) throw new Error(`transferRates[${i}] 不是一个对象`);
  const currency = reqStr(raw, 'currency', 'currency');
  const partner = reqStr(raw, 'partner', 'partner');
  const kindRaw = pick<unknown>(raw, 'kind', 'kind');
  return {
    currency,
    partner,
    kind: kindRaw === 'hotel' ? 'hotel' : 'airline',
    ratioFrom: optNum(raw, 'ratioFrom', 'ratio_from') ?? 1,
    ratioTo: optNum(raw, 'ratioTo', 'ratio_to') ?? 1,
    star: optBool(raw, 'star', 'star'),
    starReason: optStr(raw, 'starReason', 'star_reason'),
    valueCents: optNum(raw, 'valueCents', 'value_cents'),
    valueLow: optNum(raw, 'valueLow', 'value_low'),
    valueHigh: optNum(raw, 'valueHigh', 'value_high'),
    arrival: optStr(raw, 'arrival', 'arrival'),
    minTransfer: optNum(raw, 'minTransfer', 'min_transfer'),
    note: optStr(raw, 'note', 'note'),
    verifiedOn: optStr(raw, 'verifiedOn', 'verified_on'),
  };
}

function normalizeTransferBonus(raw: unknown, i: number): TransferBonus {
  if (!isObj(raw)) throw new Error(`transferBonuses[${i}] 不是一个对象`);
  return {
    currency: reqStr(raw, 'currency', 'currency'),
    partner: reqStr(raw, 'partner', 'partner'),
    bonusPct: optNum(raw, 'bonusPct', 'bonus_pct') ?? 0,
    endsOn: optDate(raw, 'endsOn', 'ends_on') ?? '',
    note: optStr(raw, 'note', 'note'),
    verifiedOn: optStr(raw, 'verifiedOn', 'verified_on'),
  };
}

function normalizeCurrencyValue(raw: unknown, i: number): CurrencyValue {
  if (!isObj(raw)) throw new Error(`currencyValues[${i}] 不是一个对象`);
  return {
    currency: reqStr(raw, 'currency', 'currency'),
    valueCents: optNum(raw, 'valueCents', 'value_cents') ?? 0,
    note: optStr(raw, 'note', 'note'),
    verifiedOn: optStr(raw, 'verifiedOn', 'verified_on'),
  };
}

/** 解析并完整校验一个导入文件；任何问题都抛错，调用方不做部分导入。 */
export function parseImportFile(text: string): ParsedImport {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('不是有效的 JSON 文件');
  }
  if (!isObj(data)) throw new Error('文件顶层应为一个对象');
  const app = pick<unknown>(data, 'app', 'app');
  if (app !== undefined && app !== 'credit-card-center') throw new Error('不是信用卡中心的备份文件');
  const versionRaw = pick<unknown>(data, 'version', 'version');
  const version: 1 | 2 = versionRaw === 2 ? 2 : 1;
  if (versionRaw !== undefined && versionRaw !== 1 && versionRaw !== 2) {
    throw new Error(`不支持的备份版本：${String(versionRaw)}`);
  }
  const hasCards = 'cards' in data;
  const hasUses = 'uses' in data;
  const hasIgnored = 'ignoredBenefits' in data || 'ignored_benefits' in data;
  const hasBenefits = 'benefits' in data;
  const hasEarn = 'earnRates' in data || 'earn_rates' in data;
  const hasTransfer = 'transferRates' in data || 'transfer_rates' in data;
  const hasBonus = 'transferBonuses' in data || 'transfer_bonuses' in data;
  const hasCurrency = 'currencyValues' in data || 'currency_values' in data;
  if (!hasCards && !hasUses && !hasIgnored && !hasBenefits && !hasEarn && !hasTransfer && !hasBonus && !hasCurrency) {
    throw new Error('文件里没有找到任何数据（需要 cards / uses / ignoredBenefits 其中至少一个）');
  }
  return {
    version,
    cards: asArray(pick(data, 'cards', 'cards'), 'cards').map((x, i) => normalizeCard(x, i)),
    benefits: asArray(pick(data, 'benefits', 'benefits'), 'benefits').map((x, i) => normalizeBenefit(x, i)),
    uses: asArray(pick(data, 'uses', 'uses'), 'uses').map((x, i) => normalizeUse(x, i)),
    ignored: asArray(pick(data, 'ignoredBenefits', 'ignored_benefits'), 'ignoredBenefits').map((x, i) => normalizeIgnored(x, i)),
    earnRates: asArray(pick(data, 'earnRates', 'earn_rates'), 'earnRates').map((x, i) => normalizeEarnRate(x, i)),
    transferRates: asArray(pick(data, 'transferRates', 'transfer_rates'), 'transferRates').map((x, i) => normalizeTransferRate(x, i)),
    transferBonuses: asArray(pick(data, 'transferBonuses', 'transfer_bonuses'), 'transferBonuses').map((x, i) => normalizeTransferBonus(x, i)),
    currencyValues: asArray(pick(data, 'currencyValues', 'currency_values'), 'currencyValues').map((x, i) => normalizeCurrencyValue(x, i)),
  };
}

// ---------- 合并 ----------

export interface ImportSummary {
  cardsAdded: number;
  cardsUpdated: number;
  usesAdded: number;
  ignoredAdded: number;
}

// 卡名规范化：去尾部括号备注（半角和全角都去，如 "Sapphire Reserve (CSR)"、"Ink Business Unlimited（第二张）"），忽略大小写。
// 用户手写导入文件时常写简称（"Sapphire Reserve"），规范化后仍能匹配到目录产品。福利、年费、返现率由目录派生，不存在本地。
function normalizeCardName(name: string): string {
  return name.replace(/\s*[（(][^)）]*[)）]\s*$/, '').trim().toLowerCase();
}

export function resolveProductId(c: NormalizedCard): string | null {
  if (c.productId && PRODUCT_MAP.has(c.productId)) return c.productId;
  const byName = [...PRODUCT_MAP.values()].find((p) => p.name === c.name && (!c.bank || p.bank === c.bank));
  if (byName) return byName.id;
  const norm = normalizeCardName(c.name);
  const byNorm = [...PRODUCT_MAP.values()].filter(
    (p) => normalizeCardName(p.name) === norm && (!c.bank || p.bank === c.bank),
  );
  if (byNorm.length === 1) return byNorm[0].id;
  // “Premier”→“Premier / Strata Premier”：取目录名中 " / " 前的部分匹配。
  const byFirstPart = [...PRODUCT_MAP.values()].filter(
    (p) => normalizeCardName(p.name).split(' / ')[0] === norm && (!c.bank || p.bank === c.bank),
  );
  if (byFirstPart.length === 1) return byFirstPart[0].id;
  // 兜底：去括号后的名字是目录产品名的前缀时取目录顺序第一位（如老名字 “Ink Business”→ Ink Business Preferred）。
  // 只是尽力而为的匹配，名字本身不改；匹配不到时返回 null，分类显示待确认。
  const byPrefix = [...PRODUCT_MAP.values()].filter(
    (p) => norm.length > 0 && normalizeCardName(p.name).startsWith(norm) && (!c.bank || p.bank === c.bank),
  );
  if (byPrefix.length >= 1) return byPrefix[0].id;
  return null;
}

/** 把解析好的导入合并进当前状态（纯函数，不改原状态）。 */
export function mergeImport(prev: AppState, parsed: ParsedImport): { state: AppState; summary: ImportSummary } {
  const state: AppState = structuredClone(prev);
  const summary: ImportSummary = {
    cardsAdded: 0,
    cardsUpdated: 0,
    usesAdded: 0,
    ignoredAdded: 0,
  };

  // ---- 卡：按 id 匹配，其次按（银行 + 卡名）匹配 ----
  // 目录卡的年费以产品目录为准，本地不存；只有自定义卡（匹配不到产品）才保留文件里的年费。
  const cardIdMap = new Map<string, string>(); // 文件里的卡 id -> 合并后状态里的卡 id
  const cardKey = (bank: string, name: string) => `${bank}\x00${name}`;
  const cardByKey = new Map(state.cards.map((c) => [cardKey(c.bank, c.name), c]));
  const cardById = new Map(state.cards.map((c) => [c.id, c]));

  for (const c of parsed.cards) {
    let existing: HeldCard | undefined;
    if (c.id && cardById.has(c.id)) existing = cardById.get(c.id);
    else existing = cardByKey.get(cardKey(c.bank, c.name));
    if (existing) {
      if (c.id) cardIdMap.set(c.id, existing.id);
      // 文件里有的字段覆盖；日期字段只有给了真实日期才覆盖（文件里缺失/未知不抹掉已有日期）
      if (c.present.has('kind')) existing.kind = c.kind;
      if (c.present.has('status')) existing.status = c.status;
      if (c.present.has('bonusReceived')) existing.bonusReceived = c.bonusReceived;
      if (c.present.has('note')) existing.note = c.note;
      if (c.present.has('productId')) existing.productId = resolveProductId(c);
      if (c.openedOn) existing.openedOn = c.openedOn;
      if (c.closedOn) existing.closedOn = c.closedOn;
      if (c.lastBonusOn) existing.lastBonusOn = c.lastBonusOn;
      // 目录卡年费归零（以产品目录为准）；自定义卡才用文件里的年费
      if (existing.productId) existing.annualFee = null;
      else if (c.present.has('annualFee')) existing.annualFee = c.annualFee;
      summary.cardsUpdated += 1;
    } else {
      const productId = resolveProductId(c);
      const card: HeldCard = {
        id: c.id ?? uid(),
        productId,
        bank: c.bank,
        name: c.name,
        kind: c.kind,
        annualFee: productId ? null : c.annualFee,
        status: c.status,
        openedOn: c.openedOn,
        closedOn: c.closedOn,
        lastBonusOn: c.lastBonusOn,
        bonusReceived: c.bonusReceived,
        note: c.note,
      };
      state.cards.push(card);
      cardByKey.set(cardKey(card.bank, card.name), card);
      cardById.set(card.id, card);
      if (c.id) cardIdMap.set(c.id, card.id);
      summary.cardsAdded += 1;
    }
  }

  // ---- 旧福利 id →（卡 + 福利名）：只为翻译 v1 文件的使用记录；福利本身不再存 ----
  const benefitInfo = new Map<string, { cardId: string; name: string }>();
  for (const b of parsed.benefits) {
    let cardId: string | undefined;
    if (b.cardId && cardIdMap.has(b.cardId)) cardId = cardIdMap.get(b.cardId);
    else if (b.cardId && cardById.has(b.cardId)) cardId = b.cardId;
    else if (b.cardBank !== undefined && b.cardName) {
      cardId = cardByKey.get(cardKey(b.cardBank, b.cardName))?.id;
    }
    if (!cardId || !b.id) continue;
    benefitInfo.set(b.id, { cardId, name: b.name });
  }

  // ---- 忽略的福利：按（卡 + 福利名）合并 ----
  const ignoredSet = new Set(state.ignoredBenefits);
  const addIgnored = (bank: string, cardName: string, benefitName: string) => {
    const card = cardByKey.get(cardKey(bank, cardName));
    if (!card) return;
    const key = benefitKey(card.id, benefitName);
    if (!ignoredSet.has(key)) {
      ignoredSet.add(key);
      summary.ignoredAdded += 1;
    }
  };
  for (const ig of parsed.ignored) addIgnored(ig.bank, ig.cardName, ig.benefitName);
  for (const b of parsed.benefits) {
    if (!b.ignored) continue;
    const info = b.id ? benefitInfo.get(b.id) : undefined;
    if (!info) continue;
    const card = cardById.get(info.cardId);
    if (!card) continue;
    addIgnored(card.bank, card.name, info.name);
  }
  state.ignoredBenefits = [...ignoredSet];

  // ---- 使用记录：按 id 匹配，已有的跳过；按（卡 + 福利名）认 ----
  const useIds = new Set(state.uses.map((u) => u.id));
  for (const u of parsed.uses) {
    if (u.id && useIds.has(u.id)) continue;
    let cardId: string | undefined;
    let benefitName: string | undefined;
    if (u.benefitName) {
      benefitName = u.benefitName;
      if (u.cardName) {
        cardId = cardByKey.get(cardKey(u.cardBank ?? '', u.cardName))?.id
          ?? state.cards.find((c) => c.name === u.cardName)?.id;
      } else if (u.cardId && cardById.has(u.cardId)) {
        cardId = u.cardId;
      }
    } else if (u.benefitId) {
      const info = benefitInfo.get(u.benefitId);
      if (info) {
        cardId = info.cardId;
        benefitName = info.name;
      }
    }
    if (!cardId || !benefitName) throw new Error(`使用记录（${u.usedOn} $${u.amount}）找不到对应的卡和福利，无法导入`);
    const use: BenefitUse = { id: u.id ?? uid(), cardId, benefitName, amount: u.amount, usedOn: u.usedOn, note: u.note };
    state.uses.push(use);
    useIds.add(use.id);
    summary.usesAdded += 1;
  }

  // v1 文件里的 earnRates / transferRates / transferBonuses / currencyValues 是参考数据，
  // 现在归应用本体所有，合并时直接忽略（代码里最新的为准）。

  return { state, summary };
}
