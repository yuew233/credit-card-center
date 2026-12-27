// 派生数据：本地只存“有哪一张卡”、使用记录和忽略项；
// 福利、年费、返现率全部由这里从应用本体（产品目录 / 参考表）算出来。
// 这些是纯函数，方便单测。

import type { CardProduct, DerivedBenefit, EarnRate, HeldCard } from '../types';
import { PRODUCT_MAP } from '../data/catalog';
import { EARN_RATES, PRODUCT_EARN_RATES } from '../data/reference';
import { categoryLabel } from './categories';

export function productForCard(card: HeldCard): CardProduct | undefined {
  return card.productId ? PRODUCT_MAP.get(card.productId) : undefined;
}

/** 年费：目录卡以产品目录为准；自定义卡（不在目录里）用本地存的年费。 */
export function annualFeeForCard(card: HeldCard): number | null {
  const product = productForCard(card);
  if (product) return product.annualFee;
  return card.annualFee;
}

/** 福利的唯一键：使用记录和忽略列表都按它认。 */
export function benefitKey(cardId: string, benefitName: string): string {
  return `${cardId}::${benefitName}`;
}

/** 由持卡派生福利：只算持有中的卡；福利模板全部来自产品目录。 */
export function derivedBenefits(cards: HeldCard[], ignored: Set<string>): DerivedBenefit[] {
  const out: DerivedBenefit[] = [];
  for (const card of cards) {
    if (card.status !== 'open') continue;
    const product = productForCard(card);
    if (!product) continue;
    for (const t of product.benefits) {
      const key = benefitKey(card.id, t.name);
      out.push({ ...t, cardId: card.id, key, ignored: ignored.has(key) });
    }
  }
  return out;
}

/** 由持卡派生“我的卡”返现行：每种产品只出一份（两张同产品卡不重复）。 */
export function derivedMineEarnRates(cards: HeldCard[]): EarnRate[] {
  const byProduct = new Map<string, HeldCard>();
  for (const card of cards) {
    if (card.status !== 'open') continue;
    if (!card.productId) continue;
    if (!byProduct.has(card.productId)) byProduct.set(card.productId, card);
  }
  const out: EarnRate[] = [];
  for (const row of PRODUCT_EARN_RATES) {
    const card = byProduct.get(row.productId);
    if (!card) continue;
    out.push({
      bank: card.bank,
      cardName: card.name,
      category: row.category,
      categoryLabel: categoryLabel(row.category, row.category),
      rank: row.rank,
      rateText: row.rateText,
      reason: row.reason,
      note: row.note,
      pending: row.pending,
      quarterly: row.quarterly,
      validUntil: row.validUntil,
      verifiedOn: row.verifiedOn,
      source: 'mine',
      marketRank: null,
      feeText: '',
      sourceNote: '',
    });
  }
  return out;
}

/** 市面上的卡返现行：应用本体里的市场行，直接取用。 */
export function marketEarnRates(): EarnRate[] {
  return EARN_RATES;
}

/** 持卡页视觉权重：由 catalog 属性推导，不写死个人卡。
 *  高年费（≥$250）、福利多（≥4 项）或「其他」类别兜底最佳（rank 1）→ 常用卡放大；
 *  其余紧凑。自定义卡只看本地年费。 */
export function isHeavyCard(card: HeldCard): boolean {
  const fee = annualFeeForCard(card);
  if (fee !== null && fee >= 250) return true;
  const product = productForCard(card);
  if (!product) return false;
  if (product.benefits.length >= 4) return true;
  return PRODUCT_EARN_RATES.some(
    (r) => r.productId === product.id && r.category === 'misc' && r.rank === 1,
  );
}
