// 开卡资格规则引擎。
// 间隔一律从「上次拿奖励日期」(lastBonusOn) 起算；没有该日期时用开卡日 + 3 个月估算，并标注“估算”。
// 关卡不重置时钟。所有规则均为公开的银行条款口径，估算值永远标明是估算。

import type { HeldCard } from '../types';
import { MARRIOTT_PAIR, PRODUCT_MAP, SAPPHIRE_FAMILY } from '../data/catalog';
import { addDays, addMonths, fmtShort, todayStr } from './dates';
import { ruleNoteEn, t } from './i18n';

export interface Eligibility {
  status: 'eligible' | 'not_yet' | 'unknown';
  light: 'green' | 'red' | 'gray';
  nextEligibleOn: string | null;
  estimated: boolean;
  note: string;
  /** 与另一张卡的冲突提示（如 Marriott 交叉限制），无则为 null。 */
  conflict?: string | null;
}

function latestBonus(cards: HeldCard[]): string | null {
  const ds = cards.map((c) => c.lastBonusOn).filter((d): d is string => !!d);
  if (ds.length === 0) return null;
  return ds.sort().at(-1) ?? null;
}

/** 上次拿奖励日：有实录用实录；没有时按开卡日 + 3 个月估算（奖励一般开卡后约 3 个月到账）。 */
function effectiveBonusOn(card: HeldCard): { date: string | null; estimated: boolean } {
  if (card.lastBonusOn) return { date: card.lastBonusOn, estimated: false };
  if (card.openedOn) return { date: addMonths(card.openedOn, 3), estimated: true };
  return { date: null, estimated: false };
}

function estimateFromOpened(card: HeldCard, months: number, today: string): Eligibility {
  if (card.openedOn) {
    const next = addMonths(card.openedOn, months + 3);
    return {
      status: today >= next ? 'eligible' : 'not_yet',
      light: today >= next ? 'green' : 'red',
      nextEligibleOn: next,
      estimated: true,
      note: t('churn.estimateFromOpened'),
    };
  }
  return {
    status: 'unknown',
    light: 'gray',
    nextEligibleOn: null,
    estimated: false,
    note: t('churn.noDates'),
  };
}

export function evaluateCard(card: HeldCard, allCards: HeldCard[], today: Date): Eligibility {
  const todayS = todayStr(today);
  const product = card.productId ? PRODUCT_MAP.get(card.productId) : undefined;
  if (!product) {
    return {
      status: 'unknown',
      light: 'gray',
      nextEligibleOn: null,
      estimated: false,
      note: t('churn.custom'),
    };
  }
  const rule = product.churn;
  const familyCards = (ids: string[]) => allCards.filter((c) => c.productId && ids.includes(c.productId));

  switch (rule.type) {
    case 'none':
      return {
        status: 'eligible',
        light: 'green',
        nextEligibleOn: null,
        estimated: false,
        note: card.status === 'open' ? t('churn.noRuleOpen') : t('churn.noRule'),
      };
    case 'unknown':
      return {
        status: 'unknown',
        light: 'gray',
        nextEligibleOn: null,
        estimated: false,
        note: ruleNoteEn(rule.note),
      };
    case 'lifetime': {
      if (card.bonusReceived === true) {
        return { status: 'not_yet', light: 'red', nextEligibleOn: null, estimated: false, note: t('churn.lifetimeTaken') };
      }
      if (card.bonusReceived === false) {
        return { status: 'eligible', light: 'green', nextEligibleOn: null, estimated: false, note: t('churn.lifetimeNotTaken') };
      }
      // 未填是否拿过：按开卡日 + 3 个月估算奖励到账日；已过该日视为已拿过（Space 站同口径）
      const eff = effectiveBonusOn(card);
      if (eff.date && todayS >= eff.date) {
        return { status: 'not_yet', light: 'red', nextEligibleOn: null, estimated: true, note: t('churn.lifetimeTaken') };
      }
      return { status: 'unknown', light: 'gray', nextEligibleOn: null, estimated: false, note: t('churn.lifetimeUnknown') };
    }
    case 'ever_had': {
      const everHeld = allCards.some((c) => c.productId === product.id);
      if (everHeld) {
        return {
          status: 'not_yet',
          light: 'red',
          nextEligibleOn: null,
          estimated: false,
          note: t('churn.everHad'),
        };
      }
      return { status: 'eligible', light: 'green', nextEligibleOn: null, estimated: false, note: t('churn.everHadNo') };
    }
    case 'months_since_bonus': {
      const months = rule.months ?? 24;
      const lb = card.lastBonusOn;
      if (lb) {
        const next = addMonths(lb, months);
        return {
          status: todayS >= next ? 'eligible' : 'not_yet',
          light: todayS >= next ? 'green' : 'red',
          nextEligibleOn: next,
          estimated: false,
          note: t('churn.monthsSinceBonus', { months }),
        };
      }
      return estimateFromOpened(card, months, todayS);
    }
    case 'sapphire_family': {
      const months = rule.months ?? 48;
      const fam = familyCards(SAPPHIRE_FAMILY);
      const otherOpen = fam.some((c) => c.id !== card.id && c.status === 'open');
      const lb = latestBonus(fam);
      if (lb) {
        const next = addMonths(lb, months);
        if (otherOpen && card.status !== 'open') {
          return {
            status: 'not_yet',
            light: 'red',
            nextEligibleOn: next,
            estimated: false,
            note: t('churn.sapphireBoth', { months }),
          };
        }
        return {
          status: todayS >= next ? 'eligible' : 'not_yet',
          light: todayS >= next ? 'green' : 'red',
          nextEligibleOn: next,
          estimated: false,
          note: t('churn.sapphireMonths', { months }),
        };
      }
      if (otherOpen && card.status !== 'open') {
        return { status: 'not_yet', light: 'red', nextEligibleOn: null, estimated: false, note: t('churn.sapphireOneOpen') };
      }
      return estimateFromOpened(card, months, todayS);
    }
    case 'ink_family': {
      // Space 站同口径：Ink Cash / Unlimited 同一奖励家族，固定不可（奖励已用）
      return { status: 'not_yet', light: 'red', nextEligibleOn: null, estimated: false, note: t('churn.inkTaken') };
    }
    case 'marriott_cross': {
      const months = rule.months ?? 24;
      const counterpartId = MARRIOTT_PAIR[product.id];
      const counterpart = counterpartId ? allCards.filter((c) => c.productId === counterpartId) : [];
      const selfEff = effectiveBonusOn(card);
      const otherEffs = counterpart
        .map((c) => effectiveBonusOn(c))
        .filter((e): e is { date: string; estimated: boolean } => e.date !== null);
      const otherLatest = otherEffs.sort((a, b) => (a.date < b.date ? -1 : 1)).at(-1) ?? null;
      const candidates = [selfEff, otherLatest].filter(
        (e): e is { date: string; estimated: boolean } => !!e && e.date !== null,
      );
      const latest = candidates.sort((a, b) => (a.date < b.date ? -1 : 1)).at(-1) ?? null;
      // AmEx 本卡也是一生一次：已拿过（或按开卡日估算奖励已到账）即不可
      if (product.id === 'amex-marriott-brilliant') {
        if (card.bonusReceived === true) {
          return { status: 'not_yet', light: 'red', nextEligibleOn: null, estimated: false, note: t('churn.marriottLifetime'), conflict: t('churn.marriottConflictBrilliant') };
        }
        if (card.bonusReceived !== false && selfEff.date && todayS >= selfEff.date) {
          return { status: 'not_yet', light: 'red', nextEligibleOn: null, estimated: true, note: t('churn.marriottLifetime'), conflict: t('churn.marriottConflictBrilliant') };
        }
      }
      if (latest) {
        const next = addMonths(latest.date, months);
        let conflict: string | null = null;
        if (product.id === 'chase-marriott-boundless' && otherLatest) {
          const bonus = otherLatest.estimated
            ? `${fmtShort(otherLatest.date)}，${t('churn.estShort')}`
            : fmtShort(otherLatest.date);
          conflict = t('churn.marriottConflictBoundless', { bonus });
        } else if (product.id === 'amex-marriott-brilliant') {
          conflict = t('churn.marriottConflictBrilliant');
        }
        return {
          status: todayS >= next ? 'eligible' : 'not_yet',
          light: todayS >= next ? 'green' : 'red',
          nextEligibleOn: next,
          estimated: latest.estimated,
          note: t('churn.marriottCross', { months }),
          conflict,
        };
      }
      return estimateFromOpened(card, months, todayS);
    }
    default:
      return { status: 'unknown', light: 'gray', nextEligibleOn: null, estimated: false, note: ruleNoteEn(rule.note) };
  }
}

/** 5/24：过去 24 个月内开的个人卡数量（商业卡不计入）。以开卡日 + 24 个月为截止口径。 */
export function fiveTwentyFour(cards: HeldCard[], today: Date): number {
  const t = todayStr(today);
  return cards.filter(
    (c) => c.kind === 'personal' && c.openedOn && c.openedOn <= t && addMonths(c.openedOn, 24) > t,
  ).length;
}

export interface FiveTwentyFourEntry {
  card: HeldCard;
  /** 掉出 5/24 窗口的日期（开卡日 + 24 个月）。 */
  dropOutOn: string;
}

/** 5/24 明细：过去 24 个月内开的个人卡（已关卡也计入），按开卡日期升序。 */
export function fiveTwentyFourDetail(cards: HeldCard[], today: Date): FiveTwentyFourEntry[] {
  const t = todayStr(today);
  const cutoff = addMonths(t, -24);
  return cards
    .filter((c) => c.kind === 'personal' && c.openedOn && c.openedOn > cutoff && c.openedOn <= t)
    .sort((a, b) => (a.openedOn! < b.openedOn! ? -1 : 1))
    .map((card) => ({ card, dropOutOn: addMonths(card.openedOn!, 24) }));
}

/** Amex charge card 产品（不占 5 张信用卡槽位）：Gold / Platinum / Green / Centurion 及联名版。 */
const AMEX_CHARGE_IDS = new Set([
  'amex-gold',
  'amex-platinum',
  'amex-green',
  'amex-centurion',
  'amex-platinum-for-schwab',
  'amex-platinum-for-morgan-stanley',
  'amex-platinum-for-goldman-sachs',
]);

function isAmexCharge(card: HeldCard): boolean {
  if (card.productId) return AMEX_CHARGE_IDS.has(card.productId);
  // 自定义卡只能按卡名猜：纯 Gold/Platinum/Green/Centurion 视为 charge（Delta Gold 等联名卡是信用卡，不在此列）
  return /^(gold|platinum|green|centurion)$/i.test(card.name.trim());
}

export interface ApplicationRules {
  /** 5/24 当前计数（过去 24 个月开的个人卡，已关也计；商业卡不计） */
  f524: number;
  /** 下一张掉出 5/24 的日期（窗口内最老一张开卡日 + 24 个月），无则 null */
  nextDropOutOn: string | null;
  /** 开卡日未知的个人卡张数：未计入 5/24，计数可能偏低 */
  unknownPersonal: number;
  /** Chase 2/30：过去 30 天开的 Chase 卡数（含商业卡）/ 上限 2 */
  chase30: number;
  /** Citi 1/8：过去 8 天开的 Citi 个人卡数 / 上限 1 */
  citi8: number;
  /** Citi 2/65：过去 65 天开的 Citi 个人卡数 / 上限 2 */
  citi65: number;
  /** 近 6 个月跨银行开的个人卡数（Citi 近期开卡警示的输入，非官方规则） */
  recentPersonal6: number;
  /** 近 12 个月跨银行开的个人卡数（同上） */
  recentPersonal12: number;
  /**
   * Citi 近期开卡警示：2026-12 拒信 dp 显示 Citi 新增类似 5/24 的规则，
   * 跨银行近期开卡/HP 太多触发拒绝；确切阈值未官方公布。
   * 这里用近 6 个月 ≥3 张或近 12 个月 ≥5 张作保守警示线（非确定规则）。
   */
  citiRecentWarn: boolean;
  /** Amex 信用卡槽位：持有中的 Amex 信用卡数（charge card 不计）/ 上限 5 */
  amexSlots: number;
}

/** 申请规则计数器：全部按开卡日期动态计算，开卡日未知的卡不计入（并单独计数提示）。 */
export function applicationRules(cards: HeldCard[], today: Date): ApplicationRules {
  const t = todayStr(today);
  const openedWithin = (days: number, pred: (c: HeldCard) => boolean) =>
    cards.filter(
      (c) => pred(c) && c.openedOn && c.openedOn <= t && c.openedOn > addDays(t, -days),
    ).length;
  const detail = fiveTwentyFourDetail(cards, today);
  const recentPersonal = (months: number) =>
    cards.filter(
      (c) =>
        c.kind === 'personal' && c.openedOn && c.openedOn <= t && c.openedOn > addMonths(t, -months),
    ).length;
  const recentPersonal6 = recentPersonal(6);
  const recentPersonal12 = recentPersonal(12);
  return {
    f524: detail.length,
    nextDropOutOn: detail[0]?.dropOutOn ?? null,
    unknownPersonal: cards.filter((c) => c.kind === 'personal' && !c.openedOn).length,
    chase30: openedWithin(30, (c) => c.bank === 'Chase'),
    citi8: openedWithin(8, (c) => c.bank === 'Citi' && c.kind === 'personal'),
    citi65: openedWithin(65, (c) => c.bank === 'Citi' && c.kind === 'personal'),
    recentPersonal6,
    recentPersonal12,
    citiRecentWarn: recentPersonal6 >= 3 || recentPersonal12 >= 5,
    amexSlots: cards.filter(
      (c) => c.bank === 'Amex' && c.status === 'open' && !isAmexCharge(c),
    ).length,
  };
}
