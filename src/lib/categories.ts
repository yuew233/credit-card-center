// 刷哪张的分类是应用本体：键、显示名、顺序都在代码里，随部署更新。
// 备份文件里只有用户自己的卡和这些卡的返现行（mine），不含分类定义和市场行。
// 打开时：市场行一律取代码里最新的，本地存的旧市场行丢弃；自己的卡的行保留。
// 导入时：文件里的市场行直接忽略，只合入 mine 行，且显示名以这里为准。

export const CATEGORY_ORDER = [
  'costco',
  'grocery',
  'discount',
  'amazon',
  'dining',
  'gas',
  'utilities',
  'travel',
  'online',
  'pharmacy',
  'misc',
];

export const CATEGORY_LABELS: Record<string, string> = {
  costco: 'Costco 店内（批发仓储）',
  grocery: '超市 Grocery · MCC 5411',
  discount: '折扣店 Discount Stores · MCC 5310',
  amazon: 'Amazon',
  dining: '餐饮 Dining',
  gas: '加油',
  utilities: '水电 Utilities',
  travel: '旅行（机票 / 酒店）',
  online: '网购',
  pharmacy: '药店',
  misc: '其他 Misc',
};

import { dataEn } from './i18n';

export function categoryLabel(key: string, fallback = ''): string {
  return dataEn(CATEGORY_LABELS[key] ?? fallback);
}

// v1.7.1：卡片标题只留短名，英文名 / MCC 等细节进 tooltip，压缩态竖排也用短名。
export const CATEGORY_SHORT_LABELS: Record<string, string> = {
  costco: 'Costco',
  grocery: '超市',
  discount: '折扣店',
  amazon: 'Amazon',
  dining: '餐饮',
  gas: '加油',
  utilities: '水电',
  travel: '旅行',
  online: '网购',
  pharmacy: '药店',
  misc: '其他',
};

export const CATEGORY_DETAILS: Record<string, string> = {
  costco: 'Costco 店内（批发仓储）',
  grocery: 'Grocery · MCC 5411',
  discount: 'Discount Stores · MCC 5310',
  dining: 'Dining',
  utilities: 'Utilities',
  travel: '机票 / 酒店',
  misc: 'Misc',
};

export function categoryShortLabel(key: string, fallback = ''): string {
  return dataEn(CATEGORY_SHORT_LABELS[key] ?? fallback);
}

export function categoryDetail(key: string): string | null {
  const d = CATEGORY_DETAILS[key];
  return d ? dataEn(d) : null;
}
