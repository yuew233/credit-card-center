// 状态管理：全部存在浏览器 localStorage，不联网、不上传。
// 和打卡器一样：首次打开时为空；数据只靠用户导入备份或手动添加，
// 只存在这台浏览器里；清空或删除后本地就没了，不会从别处再冒出来。
// 本地只存三样：卡单、使用记录、已忽略的福利。
// 福利、年费、返现率、转分都是应用本体（产品目录 / 参考表），打开时派生，
// 不进备份、不靠导入——见 lib/derived.ts。

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppState, BenefitTemplate, CardProduct, HeldCard } from '../types';
import { CATALOG, PRODUCT_MAP } from '../data/catalog';
import { uid } from './dates';
import { benefitKey } from './derived';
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
    uses: [],
    ignoredBenefits: [],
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

/**
 * 把本地存的旧格式状态转成新格式（纯函数，方便单测）：
 * - 旧 benefits 数组丢弃（福利改由目录派生）；旧 earnRates / transferRates / 转分奖励 /
 *   积分估值丢弃（改由应用本体提供）。
 * - 旧使用记录按旧福利 id 翻译成（卡 + 福利名）；翻不出来的丢弃。
 * - 旧福利的 ignored 变成 ignoredBenefits 键。
 * - 目录卡的年费清零（以产品目录为准）；自定义卡保留。
 */
export function migrateStoredState(parsed: unknown): AppState {
  const state = emptyState();
  if (typeof parsed !== 'object' || parsed === null) return state;
  const p = parsed as Record<string, unknown>;
  if (!Array.isArray(p.cards)) return state;
  state.cards = p.cards as HeldCard[];
  migrateProductIds(state);
  for (const card of state.cards) {
    if (card.productId) card.annualFee = null;
  }
  // 旧福利：id ->（卡 + 福利名），只用来翻译使用记录和忽略项
  const benefitInfo = new Map<string, { cardId: string; name: string; ignored: boolean }>();
  if (Array.isArray(p.benefits)) {
    for (const b of p.benefits as { id?: unknown; cardId?: unknown; name?: unknown; ignored?: unknown }[]) {
      if (typeof b.id === 'string' && typeof b.cardId === 'string' && typeof b.name === 'string') {
        benefitInfo.set(b.id, { cardId: b.cardId, name: b.name, ignored: b.ignored === true });
      }
    }
  }
  const ignored = new Set<string>(Array.isArray(p.ignoredBenefits) ? (p.ignoredBenefits as string[]) : []);
  for (const info of benefitInfo.values()) {
    if (info.ignored) ignored.add(benefitKey(info.cardId, info.name));
  }
  state.ignoredBenefits = [...ignored];
  if (Array.isArray(p.uses)) {
    for (const u of p.uses as { id?: unknown; cardId?: unknown; benefitId?: unknown; benefitName?: unknown; amount?: unknown; usedOn?: unknown; note?: unknown }[]) {
      if (typeof u.usedOn !== 'string' || typeof u.amount !== 'number') continue;
      let cardId: string | undefined;
      let benefitName: string | undefined;
      if (typeof u.benefitName === 'string' && typeof u.cardId === 'string') {
        cardId = u.cardId;
        benefitName = u.benefitName;
      } else if (typeof u.benefitId === 'string') {
        const info = benefitInfo.get(u.benefitId);
        if (info) {
          cardId = info.cardId;
          benefitName = info.name;
        }
      }
      if (!cardId || !benefitName) continue;
      state.uses.push({
        id: typeof u.id === 'string' ? u.id : uid(),
        cardId,
        benefitName,
        amount: u.amount,
        usedOn: u.usedOn,
        note: typeof u.note === 'string' ? u.note : '',
      });
    }
  }
  return state;
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    // 还没存过数据：返回空状态，不装入任何卡片数据（和打卡器一样）。
    if (!raw) return emptyState();
    return migrateStoredState(JSON.parse(raw));
  } catch {
    return emptyState();
  }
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

  /** 添加一张卡（从目录选产品，或自定义）。福利、年费、返现率都由应用本体派生，不存在本地。 */
  const addCard = useCallback(
    (input: ImportCardInput, _customBenefits: BenefitTemplate[] = []): string => {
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
        // 目录卡年费以产品目录为准，本地只留自定义卡的年费
        annualFee: product ? null : (input.annualFee ?? null),
        status: input.status ?? 'open',
        openedOn: input.openedOn ?? null,
        closedOn: input.closedOn ?? null,
        lastBonusOn: input.lastBonusOn ?? null,
        bonusReceived: input.bonusReceived ?? null,
        note: input.note ?? '',
      };
      update((s) => {
        s.cards.push(card);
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
        s.uses = s.uses.filter((u) => u.cardId !== id);
        s.ignoredBenefits = s.ignoredBenefits.filter((k) => !k.startsWith(`${id}::`));
        return s;
      });
    },
    [update],
  );

  /** 忽略 / 恢复一项福利（福利本身来自目录，这里只记“用户不想看它”）。 */
  const setIgnored = useCallback(
    (cardId: string, benefitName: string, ignored: boolean) => {
      update((s) => {
        const key = benefitKey(cardId, benefitName);
        const set = new Set(s.ignoredBenefits);
        if (ignored) set.add(key);
        else set.delete(key);
        s.ignoredBenefits = [...set];
        return s;
      });
    },
    [update],
  );

  const logUse = useCallback(
    (cardId: string, benefitName: string, amount: number, usedOn: string, note = '') => {
      update((s) => {
        s.uses.push({ id: uid(), cardId, benefitName, amount, usedOn, note });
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
    setIgnored,
    logUse,
    deleteUse,
    importData,
    clearAll,
    exportJson,
  };
}

export type Store = ReturnType<typeof useStore>;
