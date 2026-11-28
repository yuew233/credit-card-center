// 状态管理：全部存在浏览器 localStorage，不联网、不上传。
// 和打卡器一样：首次打开时为空（只装入可编辑的通用参考数据）；数据只靠用户导入备份或手动添加，
// 只存在这台浏览器里；清空或删除后本地就没了，不会从别处再冒出来。

import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AppState,
  BenefitInstance,
  BenefitTemplate,
  CardProduct,
  EarnRate,
  HeldCard,
  TransferBonus,
  TransferRate,
  CurrencyValue,
} from '../types';
import { CATALOG, PRODUCT_MAP } from '../data/catalog';
import { CURRENCY_VALUES, EARN_RATES, TRANSFER_BONUSES, TRANSFER_RATES } from '../data/reference';
import { uid } from './dates';
import { buildExportFile, mergeImport, parseImportFile, resolveProductId, type ImportSummary, type NormalizedCard } from './io';

const STORAGE_KEY = 'credit-card-center-v1';

export interface ImportCardInput {
  bank?: string;
  name: string;
  productId?: string;
  kind?: 'personal' | 'business';
  annualFee?: number | null;
  status?: 'open' | 'closed';
  openedOn?: string | null;
  closedOn?: string | null;
  lastBonusOn?: string | null;
  bonusReceived?: boolean | null;
  note?: string;
}

export function emptyState(): AppState {
  return {
    cards: [],
    benefits: [],
    uses: [],
    earnRates: [...EARN_RATES],
    transferBonuses: [...TRANSFER_BONUSES],
    transferRates: [...TRANSFER_RATES],
    currencyValues: [...CURRENCY_VALUES],
  };
}

/** 迁移：给 productId 为空的已存卡补一次产品匹配（老版本存下的数据当时匹配不上）。
 *  只补空的，已有的不动；实在匹配不上的继续留空（显示待确认）。返回是否改过。 */
export function migrateProductIds(state: AppState): boolean {
  let changed = false;
  for (const card of state.cards) {
    if (!card.productId) {
      // resolveProductId 只读 productId / bank / name 三个字段。
      const pid = resolveProductId({ productId: null, bank: card.bank, name: card.name } as NormalizedCard);
      if (pid) {
        card.productId = pid;
        changed = true;
      }
    }
  }
  return changed;
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    // 还没存过数据：返回空状态，不装入任何卡片数据（和打卡器一样）。
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const base = emptyState();
    // 刷哪张的市场行是应用本体：每次打开都用代码里最新的，本地存的旧市场行丢弃；
    // 自己的卡的行（mine）保留。分类显示名也不用存的行，以 lib/categories.ts 为准。
    const storedMine = (Array.isArray(parsed.earnRates) ? parsed.earnRates : []).filter(
      (r) => r.source === 'mine',
    );
    const seenMine = new Set<string>();
    const mineRows = storedMine.filter((r) => {
      const k = `${r.category}\x00${r.cardName}`;
      if (seenMine.has(k)) return false;
      seenMine.add(k);
      return true;
    });
    const state: AppState = {
      cards: Array.isArray(parsed.cards) ? parsed.cards : [],
      benefits: Array.isArray(parsed.benefits) ? parsed.benefits : [],
      uses: Array.isArray(parsed.uses) ? parsed.uses : [],
      earnRates: [...base.earnRates, ...mineRows],
      transferBonuses: Array.isArray(parsed.transferBonuses) ? parsed.transferBonuses : base.transferBonuses,
      transferRates: Array.isArray(parsed.transferRates) && parsed.transferRates.length ? parsed.transferRates : base.transferRates,
      currencyValues: Array.isArray(parsed.currencyValues) && parsed.currencyValues.length ? parsed.currencyValues : base.currencyValues,
    };
    // 迁移：老版本存下的卡可能 productId 为空（当时名字匹配不上），现在匹配规则修好了，
    // 打开时自动补一次；已有 productId 的卡不动。改动由 useStore 的 effect 写回 localStorage。
    migrateProductIds(state);
    return state;
  } catch {
    return emptyState();
  }
}

export function benefitInstancesForCard(cardId: string, product: CardProduct | undefined, custom: BenefitTemplate[]): BenefitInstance[] {
  const templates = product ? product.benefits : custom;
  return templates.map((t) => ({ ...t, id: uid(), cardId, ignored: false }));
}

export function useStore() {
  const [state, setState] = useState<AppState>(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // localStorage 写满或不可用时静默失败，不阻塞使用
    }
  }, [state]);

  const update = useCallback((fn: (s: AppState) => AppState) => {
    setState((prev) => fn(structuredClone(prev)));
  }, []);

  /** 添加一张卡（从目录选产品，或自定义）；按产品模板自动生成福利。 */
  const addCard = useCallback(
    (input: ImportCardInput, customBenefits: BenefitTemplate[] = []): string => {
      const id = uid();
      let product: CardProduct | undefined;
      if (input.productId) product = PRODUCT_MAP.get(input.productId);
      if (!product) {
        const byName = CATALOG.find((p) => p.name === input.name && (!input.bank || p.bank === input.bank));
        if (byName) product = byName;
      }
      const card: HeldCard = {
        id,
        productId: product ? product.id : null,
        bank: input.bank ?? product?.bank ?? '',
        name: input.name,
        kind: input.kind ?? product?.kind ?? 'personal',
        annualFee: input.annualFee ?? product?.annualFee ?? null,
        status: input.status ?? 'open',
        openedOn: input.openedOn ?? null,
        closedOn: input.closedOn ?? null,
        lastBonusOn: input.lastBonusOn ?? null,
        bonusReceived: input.bonusReceived ?? null,
        note: input.note ?? '',
      };
      const benefits = benefitInstancesForCard(id, product, customBenefits);
      update((s) => {
        s.cards.push(card);
        s.benefits.push(...benefits);
        return s;
      });
      return id;
    },
    [update],
  );

  const updateCard = useCallback(
    (id: string, patch: Partial<HeldCard>) => {
      update((s) => {
        const c = s.cards.find((x) => x.id === id);
        if (c) Object.assign(c, patch);
        return s;
      });
    },
    [update],
  );

  const deleteCard = useCallback(
    (id: string) => {
      update((s) => {
        s.cards = s.cards.filter((c) => c.id !== id);
        const benefitIds = new Set(s.benefits.filter((b) => b.cardId === id).map((b) => b.id));
        s.benefits = s.benefits.filter((b) => b.cardId !== id);
        s.uses = s.uses.filter((u) => !benefitIds.has(u.benefitId));
        return s;
      });
    },
    [update],
  );

  const addBenefit = useCallback(
    (cardId: string, template: BenefitTemplate) => {
      update((s) => {
        s.benefits.push({ ...template, id: uid(), cardId, ignored: false });
        return s;
      });
    },
    [update],
  );

  const updateBenefit = useCallback(
    (id: string, patch: Partial<BenefitInstance>) => {
      update((s) => {
        const b = s.benefits.find((x) => x.id === id);
        if (b) Object.assign(b, patch);
        return s;
      });
    },
    [update],
  );

  const deleteBenefit = useCallback(
    (id: string) => {
      update((s) => {
        s.benefits = s.benefits.filter((b) => b.id !== id);
        s.uses = s.uses.filter((u) => u.benefitId !== id);
        return s;
      });
    },
    [update],
  );

  const logUse = useCallback(
    (benefitId: string, amount: number, usedOn: string, note = '') => {
      update((s) => {
        s.uses.push({ id: uid(), benefitId, amount, usedOn, note });
        return s;
      });
    },
    [update],
  );

  const deleteUse = useCallback(
    (useId: string) => {
      update((s) => {
        s.uses = s.uses.filter((u) => u.id !== useId);
        return s;
      });
    },
    [update],
  );

  /**
   * 导入一个备份 JSON（完整备份，或只有 cards 的最小文件）。
   * 先完整解析校验，失败时抛错、原数据不动；成功后一次性合并。
   * 返回合并统计，供界面提示。
   */
  const importData = useCallback(
    (text: string): ImportSummary => {
      const parsed = parseImportFile(text);
      const { state: next, summary } = mergeImport(state, parsed);
      setState(next);
      return summary;
    },
    [state],
  );

  const setEarnRates = useCallback(
    (rates: EarnRate[]) => update((s) => ({ ...s, earnRates: rates })),
    [update],
  );
  const setTransferBonuses = useCallback(
    (rows: TransferBonus[]) => update((s) => ({ ...s, transferBonuses: rows })),
    [update],
  );
  const setTransferRates = useCallback(
    (rows: TransferRate[]) => update((s) => ({ ...s, transferRates: rows })),
    [update],
  );
  const setCurrencyValues = useCallback(
    (rows: CurrencyValue[]) => update((s) => ({ ...s, currencyValues: rows })),
    [update],
  );

  const resetReferenceData = useCallback(() => {
    update((s) => ({
      ...s,
      // 市场行用代码里最新的；自己的卡的行保留，不会被重置掉
      earnRates: [...EARN_RATES, ...s.earnRates.filter((r) => r.source === 'mine')],
      transferBonuses: [...TRANSFER_BONUSES],
      transferRates: [...TRANSFER_RATES],
      currencyValues: [...CURRENCY_VALUES],
    }));
  }, [update]);

  const clearAll = useCallback(() => {
    const empty = emptyState();
    setState(empty);
    try {
      // 写回空数据（而不是删 key）；删了就是删了，不会从别处恢复。
      localStorage.setItem(STORAGE_KEY, JSON.stringify(empty));
    } catch {
      /* ignore */
    }
  }, []);

  const exportJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(buildExportFile(state), null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'credit-card-center-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [state]);

  const cardsById = useMemo(() => new Map(state.cards.map((c) => [c.id, c])), [state.cards]);

  return {
    state,
    cardsById,
    addCard,
    updateCard,
    deleteCard,
    addBenefit,
    updateBenefit,
    deleteBenefit,
    logUse,
    deleteUse,
    importData,
    setEarnRates,
    setTransferBonuses,
    setTransferRates,
    setCurrencyValues,
    resetReferenceData,
    clearAll,
    exportJson,
  };
}

export type Store = ReturnType<typeof useStore>;
