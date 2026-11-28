// 类型定义
// 所有日期均为 YYYY-MM-DD 字符串；金额为美元，FN 类福利用 amount + unit '积分' 表示。

export type Cycle = 'annual' | 'monthly' | 'semiannual' | 'multi_year' | 'per_stay' | 'one_time';
export type CycleAnchor = 'calendar' | 'anniversary';

export interface BenefitTemplate {
  name: string;
  amount: number;
  unit: string; // '' 或 '积分'
  kind: 'cash' | 'perk';
  cycle: Cycle;
  cycleAnchor: CycleAnchor;
  cycleMonths?: number; // multi_year 用，如 48
  half?: 1 | 2; // semiannual 用
  expiresOn?: string; // one_time 用
  fnFromYear2?: boolean; // 免房晚：开卡第二年起才发放
  group?: string; // 如 'doordash'：同组福利合并显示为一张卡
  subLabel?: string; // 合并卡内的分项名，如 '餐饮' / '超市'
  note: string;
}

export type ChurnRuleType =
  | 'none' // 无间隔规则，只看 5/24
  | 'unknown' // 规则待确认
  | 'lifetime' // 一生一次（AmEx 各卡）
  | 'months_since_bonus' // 距上次拿奖励满 N 个月
  | 'ever_had' // 曾经持有过就可能拿不到新奖励
  | 'sapphire_family' // 蓝宝石家族：48 个月 + 家族内只能同时持有一张
  | 'ink_family' // Ink Cash / Unlimited 同一奖励家族
  | 'marriott_cross'; // Marriott 24 个月交叉限制

export interface ChurnRule {
  type: ChurnRuleType;
  months?: number;
  note: string;
}

export interface CardProduct {
  id: string; // slug，如 'chase-sapphire-reserve'
  bank: string;
  name: string;
  annualFee: number | null; // null = 未填
  kind: 'personal' | 'business';
  benefits: BenefitTemplate[];
  churn: ChurnRule;
}

export interface HeldCard {
  id: string;
  productId: string | null; // null = 自定义卡（不在目录里）
  bank: string;
  name: string;
  kind: 'personal' | 'business';
  // 仅自定义卡（不在目录里）使用：目录卡的年费以产品目录为准，不存在本地
  annualFee: number | null;
  status: 'open' | 'closed';
  openedOn: string | null;
  closedOn: string | null;
  lastBonusOn: string | null; // 上次拿开卡奖励的日期（开卡间隔从这里算）
  bonusReceived: boolean | null; // 是否拿过该卡奖励；null = 待确认
  note: string;
}

/**
 * 派生福利：不是存下来的数据，是打开时由“持卡 + 产品目录”算出来的。
 * 福利、年费、返现率都是应用本体（目录 / 参考表），本地只存“有哪张卡”、
 * 使用记录和“忽略哪项福利”。
 */
export interface DerivedBenefit extends BenefitTemplate {
  cardId: string;
  /** 唯一键：`${cardId}::${name}`，使用记录和忽略列表都按它认 */
  key: string;
  ignored: boolean;
}

export interface BenefitUse {
  id: string;
  cardId: string;
  benefitName: string;
  amount: number;
  usedOn: string; // YYYY-MM-DD
  note: string;
}

/** 本地状态只含三样：卡单、使用记录、已忽略的福利。其他一切（福利、年费、返现率、转分）都来自应用本体。 */
export interface AppState {
  cards: HeldCard[];
  uses: BenefitUse[];
  ignoredBenefits: string[]; // DerivedBenefit.key 的集合
}

/** 应用本体里的产品返现率：一张产品卡在某个类别下的返现。刷哪张的“我的卡”行由此派生。 */
export interface ProductEarnRate {
  productId: string;
  category: string;
  rateText: string;
  reason: string;
  note: string;
  rank: number; // 1 = 该类别下这张卡是首选；2+ = 次选；0 = 可考虑
  quarterly: boolean; // 季度轮换类别
  validUntil: string | null;
  pending: boolean; // 待确认
  verifiedOn: string;
}

export interface EarnRate {
  bank: string;
  cardName: string;
  category: string;
  categoryLabel: string;
  rank: number; // 0 = 未持有、可考虑；1 = 首选；2+ = 次选（市面上的卡 rank 固定为 0，用 marketRank 排位）
  rateText: string;
  reason: string;
  note: string;
  pending: boolean; // 待确认
  quarterly: boolean; // 季度轮换类别
  validUntil: string | null;
  verifiedOn: string;
  source: 'mine' | 'market'; // mine = 自己持有的卡，market = 市面上的卡（未持有）
  marketRank: number | null; // 市面上的卡在同类里的排位（1 = 市场最佳）
  feeText: string; // 市面上的卡：年费 / 上限等一句话说明
  sourceNote: string; // 市面上的卡：费率来源
}

export interface TransferBonus {
  currency: string;
  partner: string;
  bonusPct: number;
  endsOn: string;
  note: string;
  verifiedOn: string;
}

export interface TransferRate {
  currency: string;
  partner: string;
  kind: 'airline' | 'hotel';
  ratioFrom: number;
  ratioTo: number;
  star: boolean;
  starReason: string;
  valueCents: number | null;
  valueLow: number | null;
  valueHigh: number | null;
  arrival: string;
  minTransfer: number | null;
  note: string;
  verifiedOn: string;
}

export interface CurrencyValue {
  currency: string;
  valueCents: number;
  note: string;
  verifiedOn: string;
}
