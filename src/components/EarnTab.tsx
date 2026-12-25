// 刷哪张 tab：
// - 按消费类别分组，类别顺序固定（水电在旅行之前）；每类分“我的卡”和“市面上的卡”两段
// - 「我的」：类别卡折叠展开，我的卡展开最佳 + 最多 2 张次选（共 3 行）
 // - 「全部」：不折叠，每类直接完整显示 top2（我的最佳 + 市场最佳）
// - 市场最佳行标出与我的最佳的差距（百分点）；点市场卡展开年费/上限说明 + 来源 + 核实日期
// - 季度轮换行带 Q4 标记；季度轮换类别是应用本体数据，过期后自动降级、不再当首选
// - 顶部轮换横幅由应用本体数据自动生成，不是写死的逻辑
// - 所有返现率都来自应用本体（我的卡行由持卡 + 产品返现表派生，市场行直接取参考表），
//   本地不存返现率，界面上也不改：改费率要改应用本身。

import { useMemo, useState } from 'react';
import type { CurrencyValue, EarnRate } from '../types';
import type { Store } from '../lib/store';
import { derivedMineEarnRates, marketEarnRates } from '../lib/derived';
import { CURRENCY_VALUES } from '../data/reference';
import { todayStr } from '../lib/dates';
import { dataEn, getLang, t } from '../lib/i18n';
import { CATEGORY_ORDER, categoryDetail, categoryLabel, categoryShortLabel } from '../lib/categories';
import { BankBadge, Expand, GlassSegmented, InfoTip } from './shared';

const CURRENCY_BY_BANK: Record<string, string> = {
  Chase: 'Chase UR',
  'Capital One': 'Capital One',
  Amex: 'AmEx MR',
  Citi: 'Citi ThankYou',
};

/** 折算成有效返现 %：返现直接取 %；积分按转分典型价值折算（倍数 × 美分/点）；无可靠估值返回 null。 */
export function effectivePct(rate: EarnRate, values: CurrencyValue[]): number | null {
  const text = rate.rateText.trim();
  if (!text) return null;
  const pcts = [...text.matchAll(/(\d+(?:\.\d+)?)\s*%/g)].map((m) => Number(m[1]));
  if (pcts.length > 0) return Math.max(...pcts);
  const mults = [...text.matchAll(/(\d+(?:\.\d+)?)\s*x/gi)].map((m) => Number(m[1]));
  if (mults.length === 0) return null;
  const currency = CURRENCY_BY_BANK[rate.bank];
  const v = currency ? values.find((x) => x.currency === currency) : undefined;
  if (!v) return null;
  return Math.max(...mults) * v.valueCents;
}

function rankLabel(rank: number): string {
  if (rank === 0) return t('earn.rankConsider');
  return t('earn.rankSecond');
}

function RateRow({
  rate,
  badge,
  rankBadge,
  gapText,
  marketDetail,
  highlight,
  extraTip,
}: {
  rate: EarnRate;
  badge?: React.ReactNode;
  rankBadge?: React.ReactNode;
  gapText?: string | null;
  marketDetail?: React.ReactNode;
  highlight?: 'mine' | 'market';
  extraTip?: React.ReactNode;
}) {
  const [detailOpen, setDetailOpen] = useState(false);
  const expired = rate.quarterly && rate.validUntil ? rate.validUntil < todayStr() : false;

  return (
    <div
      className={`earn-row ${expired ? 'expired' : ''} ${rate.rank === 0 && rate.source === 'mine' ? 'consider' : ''} ${rate.source === 'market' ? 'market-row' : ''} ${highlight === 'mine' ? 'best-row best-mine' : ''} ${highlight === 'market' ? 'best-row best-market' : ''}`}
    >      <div
        className="earn-row-top"
        onClick={marketDetail ? () => setDetailOpen(!detailOpen) : undefined}
        style={marketDetail ? { cursor: 'pointer' } : undefined}
      >
        {rankBadge ??
          (badge ? null : (
            <span className={`rank-badge rank-${rate.rank === 0 ? 'consider' : rate.rank === 1 ? 'first' : 'second'}`}>
              {rankLabel(rate.rank)}
            </span>
          ))}
        {rate.quarterly ? <span className="q4-tag">Q4</span> : null}
        <BankBadge bank={rate.bank} size="xs" />
        <span className="earn-card-name">{dataEn(rate.cardName)}</span>
        <span className="earn-row-meta">
          {badge}
          <span className="earn-rate">{rate.rateText || t('earn.unverifiedRate')}</span>
          {rate.reason || rate.note || extraTip ? (
            <InfoTip
              label={t('common.info')}
              text={
                <>
                  {extraTip}
                  {rate.reason ? <p>{dataEn(rate.reason)}</p> : null}
                  {rate.note ? <p>{dataEn(rate.note)}</p> : null}
                </>
              }
            />
          ) : null}
          {rate.pending ? <span className="pending-badge">{t('earn.pendingBadge')}</span> : null}
          {expired ? <span className="pending-badge expired-badge">{t('earn.expired')}</span> : null}
        </span>
      </div>
      {gapText ? <div className="earn-gap">{gapText}</div> : null}
      {marketDetail ? (<Expand open={detailOpen}><div className="market-detail">{marketDetail}</div></Expand>) : null}
    </div>
  );
}

function isExpired(r: EarnRate, today: string): boolean {
  return r.quarterly && r.validUntil ? r.validUntil < today : false;
}

function CategorySection({
  catKey,
  label,
  mine,
  market,
  showMarket,
  currencyValues,
  open,
  squeezed,
  solo,
  onToggle,
}: {
  catKey: string;
  label: string;
  mine: EarnRate[];
  market: EarnRate[];
  showMarket: boolean;
  currencyValues: CurrencyValue[];
  open: boolean;
  squeezed: boolean;
  solo: boolean;
  onToggle: () => void;
}) {
  const today = todayStr();
  const flat = showMarket; // 全部 tab：top2 直接完整显示，无折叠展开

  const sortedMine = useMemo(() => {
    // 季度轮换且已过期的排到最后，不再当首选
    return [...mine].sort((a, b) => {
      const aExp = isExpired(a, today);
      const bExp = isExpired(b, today);
      if (aExp !== bExp) return aExp ? 1 : -1;
      return a.rank - b.rank;
    });
  }, [mine, today]);

  const primary = sortedMine.find((r) => r.rank >= 1 && !isExpired(r, today)) ?? sortedMine.find((r) => !isExpired(r, today)) ?? sortedMine[0];
  const restMine = sortedMine.filter((r) => r !== primary);
  const sortedMarket = useMemo(
    () => [...market].sort((a, b) => (a.marketRank ?? 99) - (b.marketRank ?? 99)),
    [market],
  );
  const marketBest = sortedMarket[0];
  const restMarket = sortedMarket.slice(1);

  const myPct = primary ? effectivePct(primary, currencyValues) : null;
  const marketPct = marketBest ? effectivePct(marketBest, currencyValues) : null;
  let gapText: string | null = null;
  if (myPct !== null && marketPct !== null) {
    const gap = marketPct - myPct;
    gapText =
      gap >= 0
        ? t('earn.gapHigher', { gap: gap.toFixed(1) })
        : t('earn.gapLower', { gap: (-gap).toFixed(1) });
  }

  return (
    <div className={`earn-cat half-card ${flat ? 'flat' : ''} ${open && !flat ? 'open' : ''} ${squeezed && !flat ? 'squeezed' : ''} ${solo && !flat ? 'solo' : ''}`}>
      <div className="half-card-head-wrap">
        <div className="half-card-title-row">
          <button type="button" className="half-card-title-btn" aria-expanded={flat ? undefined : open} onClick={flat ? undefined : onToggle} disabled={flat}>
            <span className="earn-cat-name">{label}</span>
          </button>
          {!open && !flat && (categoryDetail(catKey) || primary?.reason || primary?.note || primary?.validUntil) ? (
            <span className="half-card-info">
              <InfoTip
                label={t('common.info')}
                text={
                  <>
                    {categoryDetail(catKey) ? <p>{label} · {categoryDetail(catKey)}</p> : null}
                    {primary?.reason ? <p>{dataEn(primary.cardName)}{getLang() === 'en' ? ': ' : '：'}{dataEn(primary.reason)}</p> : null}
                    {primary?.note ? <p>{dataEn(primary.note)}</p> : null}
                    {primary?.quarterly && primary.validUntil ? <p>{getLang() === 'en' ? 'Until' : '至'} {primary.validUntil}</p> : null}
                  </>
                }
              />
            </span>
          ) : null}
          {!flat ? (
            <button type="button" className="half-card-expand-btn" aria-label={open ? 'collapse' : 'expand'} aria-expanded={open} onClick={onToggle}>
              <svg className={`expand-diag ${open ? 'open' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 3h6v6" /><path d="M21 3l-7 7" /><path d="M9 21H3v-6" /><path d="M3 21l7-7" />
              </svg>
            </button>
          ) : null}
        </div>
        {primary && !open && !flat ? (
          <button type="button" className="half-card-summary-btn" onClick={onToggle}>
            <span className="half-card-summary">
              <BankBadge bank={primary.bank} size="xs" />
              <span className="half-card-summary-name">{dataEn(primary.cardName)}</span>
              <span className="earn-rate">{primary.rateText || t('earn.unverifiedRate')}</span>
            </span>
          </button>
        ) : null}
      </div>

      {(() => { const body = (<>
      <div className="earn-rows">
        {primary ? (
          <RateRow
            rate={primary}
            highlight="mine"
            rankBadge={<span className="rank-badge rank-first">{t('earn.bestLabel')}</span>}
            extraTip={
              categoryDetail(catKey) || (primary.quarterly && primary.validUntil) ? (
                <>
                  {categoryDetail(catKey) ? <p>{label} · {categoryDetail(catKey)}</p> : null}
                  {primary.quarterly && primary.validUntil ? <p>{getLang() === 'en' ? 'Until' : '至'} {primary.validUntil}</p> : null}
                </>
              ) : null
            }
          />
        ) : null}
        {!flat && restMine.slice(0, 2).map((r) => <RateRow key={`${r.category}-${r.cardName}-${r.rank}`} rate={r} />)}
      </div>

      {showMarket && sortedMarket.length > 0 ? (
        <div className="earn-market">
          {marketBest ? (
            <RateRow
              rate={marketBest}
              rankBadge={<span className="market-best-badge">{t('earn.marketBest')}</span>}
              gapText={gapText}
              highlight="market"
              marketDetail={
                <>
                  {marketBest.feeText ? <div>{dataEn(marketBest.feeText)}</div> : null}
                  <div className="market-source">
                    {marketBest.sourceNote ? `${t('earn.marketSource', { source: dataEn(marketBest.sourceNote) })} · ` : ''}
                    {t('earn.marketVerified', { date: marketBest.verifiedOn })}
                  </div>
                </>
              }
            />
          ) : null}
          {!flat ? (<>
          <Expand open={false}>
            {restMarket.map((r) => (
              <RateRow
                key={`m-${r.category}-${r.cardName}-${r.marketRank}`}
                rate={r}
                rankBadge={<span className="market-rank-badge">{t('earn.marketN', { n: r.marketRank ?? 0 })}</span>}
                marketDetail={
                  <>
                    {r.feeText ? <div>{dataEn(r.feeText)}</div> : null}
                    <div className="market-source">
                      {r.sourceNote ? `${t('earn.marketSource', { source: dataEn(r.sourceNote) })} · ` : ''}
                      {t('earn.marketVerified', { date: r.verifiedOn })}
                    </div>
                  </>
                }
              />
            ))}
          </Expand>
          </>) : null}
        </div>
      ) : null}
      </>); return flat ? body : <Expand open={open}>{body}</Expand>; })()}
    </div>
  );
}

export function EarnTab({ store }: { store: Store }) {
  const [showMarket, setShowMarket] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const today = todayStr();

  // 我的卡行由持卡派生（产品返现表），市场行直接取应用本体；本地不存返现率
  const mineRates = useMemo(() => derivedMineEarnRates(store.state.cards), [store.state.cards]);
  const marketRates = useMemo(() => marketEarnRates(), []);

  const categories = useMemo(() => {
    const map = new Map<string, { label: string; mine: EarnRate[]; market: EarnRate[] }>();
    [...mineRates, ...marketRates].forEach((r) => {
      const entry = map.get(r.category) ?? { label: categoryShortLabel(r.category, categoryLabel(r.category, r.categoryLabel)), mine: [], market: [] };
      if (r.source === 'market') entry.market.push(r);
      else entry.mine.push(r);
      map.set(r.category, entry);
    });
    const list = [...map.entries()].map(([key, v]) => ({ key, ...v }));
    list.sort((a, b) => {
      const ai = CATEGORY_ORDER.indexOf(a.key);
      const bi = CATEGORY_ORDER.indexOf(b.key);
      if (ai === -1 && bi === -1) return a.key.localeCompare(b.key);
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    });
    return list;
  }, [mineRates, marketRates]);

  // 轮换横幅：由未过期的季度轮换数据自动生成
  const banner = useMemo(() => {
    const active = mineRates.filter(
      (r) => r.quarterly && r.validUntil && r.validUntil >= today && r.rank === 1,
    );
    if (active.length === 0) return null;
    const latest = active.map((r) => r.validUntil as string).sort().at(-1) ?? '';
    const cats = [...new Set(active.map((r) => categoryShortLabel(r.category, categoryLabel(r.category, r.categoryLabel))))];
    return { cats, until: latest };
  }, [mineRates, today]);

  return (
    <div>
      {banner ? (
        <div className="q-banner">{t('earn.banner', { cats: banner.cats.join('、'), until: banner.until })}</div>
      ) : null}

      <div className="earn-view-toggle">
        <GlassSegmented
          value={showMarket ? 'all' : 'mine'}
          onChange={(v) => setShowMarket(v === 'all')}
          options={[{ value: 'mine', label: t('earn.showMine') }, { value: 'all', label: t('earn.showAll') }]}
        />
        <span className="tab-head-info">
          <InfoTip text={t('earn.legend')} label={t('common.info')} />
        </span>
      </div>

      <div className="earn-cats">
        {categories.map(({ key, label, mine, market }, i) => (
          <CategorySection
            key={key}
            open={openKey === key}
            squeezed={openKey !== null && openKey !== key && Math.floor(i / 2) === Math.floor(categories.findIndex((c) => c.key === openKey) / 2)}
            solo={i === categories.length - 1 && categories.length % 2 === 1}
            onToggle={() => setOpenKey(openKey === key ? null : key)}
            catKey={key}
            label={label}
            mine={mine}
            market={market}
            showMarket={showMarket}
            currencyValues={CURRENCY_VALUES}
          />
        ))}
      </div>
    </div>
  );
}
