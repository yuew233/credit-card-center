// 报销 tab：
// - 顶部两张汇总卡：本期未用报销（现金类、本周期可用、未忽略、非每次入住的剩余额度合计）+ 临近到期/重置（45 天内到期或重置且还有余额的项数）
// - 未用 / 已用 / 全部是分段滑块；银行下拉只筛列表，不影响汇总
// - 只显示最近的周期：固定周期已过的福利自动隐藏，不计入总额，到新周期再回来
// - 不打「未用」徽章（已在未用筛选下）；临近到期只高亮截至日期
// - 列表按银行分组（v1.8.3 横向手风琴试版）：同行所有报销项直接一排，每项一格（不按卡分类），
//   点开横向展开详情、其他项挤窄；展开标题行标所属卡名；组内按卡年费降序排项
// - 免房晚（FN）第二年才开始：未开始前显示「第二年起 · 开始日」，不计入总额
// - DoorDash 同卡多项福利合并为一张卡，两个按钮分别记账
// - 忽略（眼睛）→ 收进底部「已忽略」区，可恢复
// - 标记已用按钮用 Space 站配色（#0d4a87 底白字；已用态绿边框 + 灰绿底 + 绿字）
// - 福利全部由持卡 + 产品目录派生（应用本体），本地只存使用记录和忽略项；
//   福利本身在界面上不改：改福利要改应用本身。

import { useEffect, useMemo, useRef, useState } from 'react';
import type { DerivedBenefit } from '../types';
import type { Store } from '../lib/store';
import { annualFeeForCard, derivedBenefits } from '../lib/derived';
import { evaluateBenefit, type BenefitView } from '../lib/periods';
import { daysBetween, fmtShort, todayStr } from '../lib/dates';
import { BankBadge, IconEyeOff, InfoTip, prefersReducedMotion, useCountUp } from './shared';
import { t } from '../lib/i18n';

/** 临期：本周期可用、非月度周期、截至日距今天 ≤ 45 天（月度福利每月都轮换，不标临期；与 Space 站同口径）。 */
export function isExpiringSoon(view: BenefitView, today: string): boolean {
  if (view.status !== 'available' || !view.periodEnd) return false;
  if (view.benefit.cycle === 'monthly') return false;
  const d = daysBetween(today, view.periodEnd);
  return d >= 0 && d <= 45;
}

type StatusFilter = 'unused' | 'used' | 'all';

/** 本周期标记切换：未标记时记一笔全额（补足本期剩余额度），已标记时删掉本期的使用记录。 */
function togglePeriodMark(view: BenefitView, store: Store) {
  const today = todayStr();
  const uses = store.state.uses.filter(
    (u) => u.cardId === view.benefit.cardId && u.benefitName === view.benefit.name,
  );
  const period = view.period;
  const periodUses = period ? uses.filter((u) => u.usedOn >= period.start && u.usedOn <= period.end) : uses;
  if (view.status === 'used') {
    periodUses.forEach((u) => store.deleteUse(u.id));
  } else if (view.remaining > 0) {
    store.logUse(view.benefit.cardId, view.benefit.name, view.remaining, today);
  }
}

function fmtAmount(b: DerivedBenefit, n: number): string {
  if (b.unit === '积分') return `${n.toLocaleString()} 积分`;
  return `$${n.toLocaleString()}`;
}

function BenefitCard({
  view,
  bank,
  store,
  index = 0,
}: {
  view: BenefitView;
  bank: string;
  store: Store;
  index?: number;
}) {
  const { benefit: b } = view;
  const pct = b.amount > 0 ? Math.round(((b.amount - view.remaining) / b.amount) * 100) : 0;
  const expiring = isExpiringSoon(view, todayStr());
  // v1.4.1 动效：标记已用先飞出再落账；取消标记轻轻滑回。动画只是呈现，记账逻辑不变。
  const [anim, setAnim] = useState<'' | 'fly-out' | 'returning'>('');
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  const onMark = () => {
    if (anim) return; // 防连点重复标记
    if (prefersReducedMotion()) {
      togglePeriodMark(view, store);
      return;
    }
    const marking = view.status !== 'used';
    setAnim(marking ? 'fly-out' : 'returning');
    timer.current = window.setTimeout(() => togglePeriodMark(view, store), marking ? 450 : 260);
  };

  return (
    <div
      className={`benefit-card card-enter ${view.status === 'used' ? 'is-used' : ''} ${anim}`}
      style={{ animationDelay: `${Math.min(index, 10) * 50}ms` }}
    >
      <div className="benefit-top">
        <div className="benefit-title">
          <BankBadge bank={bank} size="xs" />
          <span className="benefit-name">{b.name}</span>
          <span className="period-badge">{view.periodLabel}</span>
          {b.note ? <InfoTip text={b.note} label={t('common.info')} /> : null}
        </div>
        <div className="benefit-actions">
          <button type="button" className="icon-btn" title={t('reimburse.ignore')} onClick={() => store.setIgnored(b.cardId, b.name, true)}>
            <IconEyeOff size={18} />
          </button>
        </div>
      </div>

      {view.status === 'not_started' ? (
        <div className="benefit-remaining not-started">
          {view.startsOn ? t('reimburse.notStarted', { date: fmtShort(view.startsOn) }) : t('reimburse.notStartedNoDate')}
        </div>
      ) : (
        <>
          <div className="benefit-remaining">
            {t('reimburse.remaining', { amount: fmtAmount(b, view.remaining) })}
            {view.periodEnd ? (
              <span className={`benefit-until ${expiring ? 'expiring-date' : ''}`}>
                {' '}· {t('reimburse.until', { date: fmtShort(view.periodEnd) })}
              </span>
            ) : null}
          </div>
          <div className="progress">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
            <span className="progress-dot" style={{ left: `${pct}%` }} />
          </div>
        </>
      )}


      {view.status !== 'not_started' && (
        <div className="benefit-ops">
          <button
            type="button"
            className={`mark-btn ${view.status === 'used' ? 'is-used' : ''}`}
            disabled={!!anim}
            onClick={onMark}
          >
            {view.status === 'used' ? t('reimburse.markedUsed') : t('reimburse.markUsed')}
          </button>
        </div>
      )}
    </div>
  );
}

function DoorDashCard({
  views,
  bank,
  store,
  index = 0,
}: {
  views: BenefitView[];
  bank: string;
  store: Store;
  index?: number;
}) {
  const [popping, setPopping] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  const onMark = (v: BenefitView) => {
    if (popping) return;
    if (prefersReducedMotion()) {
      togglePeriodMark(v, store);
      return;
    }
    setPopping(v.benefit.key);
    timer.current = window.setTimeout(() => {
      togglePeriodMark(v, store);
      setPopping(null);
    }, 280);
  };
  const total = views.reduce((s, v) => s + v.benefit.amount, 0);
  const remaining = views.reduce((s, v) => s + v.remaining, 0);
  const used = total - remaining;
  const pct = total > 0 ? Math.round((used / total) * 100) : 0;
  const periodEnd = views[0]?.periodEnd ?? null;
  return (
    <div className="benefit-card card-enter" style={{ animationDelay: `${Math.min(index, 10) * 50}ms` }}>
      <div className="benefit-top">
        <div className="benefit-title">
          <BankBadge bank={bank} size="xs" />
          <span className="benefit-name">DoorDash</span>
          <span className="period-badge">{t('period.monthly')}</span>
          <InfoTip text={t('reimburse.doordashNote')} label={t('common.info')} />
        </div>
        <div className="benefit-actions">
          {views.map((v) => (
            <button
              key={v.benefit.key}
              type="button"
              className="icon-btn"
              title={`${t('reimburse.ignore')} ${v.benefit.name}`}
              onClick={() => store.setIgnored(v.benefit.cardId, v.benefit.name, true)}
            >
              <IconEyeOff size={18} />
            </button>
          ))}
        </div>
      </div>
      <div className="benefit-remaining">
        {t('reimburse.remaining', { amount: `$${remaining.toLocaleString()}` })}
        {periodEnd ? <span className="benefit-until"> · {t('reimburse.until', { date: fmtShort(periodEnd) })}</span> : null}
      </div>
      <div className="progress">
        <div className="progress-fill" style={{ width: `${pct}%` }} />
        <span className="progress-dot" style={{ left: `${pct}%` }} />
      </div>
      <div className="doordash-btns">
        {views.map((v) => (
          <button
            key={v.benefit.key}
            type="button"
            className={`mark-btn doordash-btn ${v.status === 'used' ? 'is-used' : ''} ${popping === v.benefit.key ? 'btn-pop' : ''}`}
            disabled={v.status === 'not_started' || !!popping}
            onClick={() => onMark(v)}
          >
            {v.benefit.subLabel ?? v.benefit.name} ${v.remaining.toLocaleString()}
            {v.status === 'used' ? t('reimburse.doordashUsed') : ''}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ReimbursementsTab({ store, onGoToHoldings }: { store: Store; onGoToHoldings: () => void }) {
  const [bankFilter, setBankFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('unused');
  const [showIgnored, setShowIgnored] = useState(false);
  const [openItems, setOpenItems] = useState<Record<string, string | null>>({});
  const today = new Date();

  // 福利由持卡 + 产品目录派生；本地只提供使用记录和忽略项
  const views = useMemo(() => {
    const ignored = new Set(store.state.ignoredBenefits);
    return derivedBenefits(store.state.cards, ignored).map((b) => {
      const card = store.cardsById.get(b.cardId);
      return {
        view: evaluateBenefit(b, card?.openedOn ?? null, store.state.uses, today),
        card,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.state]);

  const banks = useMemo(() => [...new Set(store.state.cards.map((c) => c.bank).filter(Boolean))].sort(), [store.state.cards]);
  const todayS = todayStr();

  // 过期隐藏；未开始的 FN 显示但不计入总额
  const visible = views.filter(({ view }) => view.status !== 'expired');
  // 汇总口径（全局，不受银行筛选影响）：现金类、本周期可用、未忽略、非每次入住的剩余额度合计
  const summaryBase = visible.filter(
    ({ view }) =>
      !view.benefit.ignored &&
      view.benefit.kind === 'cash' &&
      view.status === 'available' &&
      view.benefit.cycle !== 'per_stay',
  );
  const unusedTotal = summaryBase.reduce((s, { view }) => s + view.remaining, 0);
  // 临近到期 / 重置：45 天内到期或重置且还有余额（月度、每次入住不算）
  const animatedTotal = useCountUp(unusedTotal);
  const expiringCount = summaryBase.filter(({ view }) => {
    if (!view.periodEnd || view.benefit.cycle === 'monthly') return false;
    const d = daysBetween(todayS, view.periodEnd);
    return d >= 0 && d <= 45;
  }).length;

  const filtered = visible.filter(({ view, card }) => {
    if (bankFilter && card?.bank !== bankFilter) return false;
    if (statusFilter === 'unused') return view.status === 'available' || view.status === 'not_started';
    if (statusFilter === 'used') return view.status === 'used';
    return true;
  });

  const ignored = views.filter(({ view }) => view.benefit.ignored && view.status !== 'expired');

  // 扁平列表：按卡分组（DoorDash 同卡多项福利合成一张卡），卡按年费降序（年费未知排最后）
  type CardGroup = {
    cardId: string;
    cardName: string;
    bank: string;
    annualFee: number | null;
    singles: { view: BenefitView }[];
    doordash: BenefitView[];
  };
  const cardGroups: CardGroup[] = (() => {
    const byCard = new Map<string, CardGroup>();
    filtered.forEach(({ view, card }) => {
      if (view.benefit.ignored) return;
      const cardId = view.benefit.cardId;
      let cg = byCard.get(cardId);
      if (!cg) {
        cg = {
          cardId,
          cardName: card?.name ?? '',
          bank: card?.bank ?? '',
          annualFee: card ? annualFeeForCard(card) : null,
          singles: [],
          doordash: [],
        };
        byCard.set(cardId, cg);
      }
      if (view.benefit.group === 'doordash') cg.doordash.push(view);
      else cg.singles.push({ view });
    });
    return [...byCard.values()].sort(
      (a, b) => (b.annualFee ?? -1) - (a.annualFee ?? -1) || a.cardName.localeCompare(b.cardName),
    );
  })();

  // v1.8.3 横向手风琴试版：同行所有报销项直接一排，每项一格，不按卡分类；
  // DoorDash 同卡多项仍合并为一格；组头汇总该行待报销（现金类可用剩余额度）
  type BankItem = {
    key: string;
    name: string;
    cardName: string;
    amountLabel: string;
    view?: BenefitView;
    doordash?: BenefitView[];
  };
  type BankGroup = { bank: string; items: BankItem[]; cards: number; views: number; remaining: number; expiring: number };
  const bankGroups: BankGroup[] = (() => {
    const byBank = new Map<string, BankGroup>();
    cardGroups.forEach((cg) => {
      let bg = byBank.get(cg.bank);
      if (!bg) { bg = { bank: cg.bank, items: [], cards: 0, views: 0, remaining: 0, expiring: 0 }; byBank.set(cg.bank, bg); }
      bg.cards += 1;
      if (cg.doordash.length > 0) {
        const rem = cg.doordash.reduce((s, v) => s + v.remaining, 0);
        bg.items.push({ key: `dd-${cg.cardId}`, name: 'DoorDash', cardName: cg.cardName, amountLabel: `$${rem.toLocaleString()}`, doordash: cg.doordash });
      }
      cg.singles.forEach(({ view }) => {
        bg!.items.push({
          key: view.benefit.key,
          name: view.benefit.name,
          cardName: cg.cardName,
          amountLabel: view.status === 'not_started' ? '—' : fmtAmount(view.benefit, view.remaining),
          view,
        });
      });
      const all = [...cg.singles.map((x) => x.view), ...cg.doordash];
      bg.views += all.length;
      all.forEach((v) => {
        if (v.benefit.kind === 'cash' && v.status === 'available' && v.benefit.cycle !== 'per_stay') bg!.remaining += v.remaining;
        if (isExpiringSoon(v, todayS)) bg!.expiring += 1;
      });
    });
    return [...byBank.values()].sort((a, b) => b.remaining - a.remaining || a.bank.localeCompare(b.bank));
  })();
  const toggleItem = (bank: string, key: string) =>
    setOpenItems((prev) => ({ ...prev, [bank]: prev[bank] === key ? null : key }));

  return (
    <div>
      <div className="hero-summary">
        <div>
          <div className="hero-label">
            {t('reimburse.summaryUnusedTitle')}
          </div>
          <div className="hero-value">${animatedTotal.toLocaleString()}</div>
        </div>
        <div className="hero-side">
          <div className="hero-label">
            {t('reimburse.summaryExpiringTitle')}
          </div>
          <div className="hero-side-value">
            {expiringCount}
            <span className="summary-unit">{t('reimburse.summaryExpiringUnit')}</span>
          </div>
        </div>
      </div>

      <div className="tab-head">
        <span className="tab-head-info">
        <div className="seg">
          {(['unused', 'used', 'all'] as StatusFilter[]).map((f) => (
            <button key={f} type="button" className={statusFilter === f ? 'active' : ''} onClick={() => setStatusFilter(f)}>
              {f === 'unused' ? t('reimburse.unused') : f === 'used' ? t('reimburse.used') : t('reimburse.all')}
            </button>
          ))}
        </div>
        <InfoTip text={t('reimburse.howto')} label={t('common.info')} />
        </span>
        <div className="tab-filters">
          <select value={bankFilter} onChange={(e) => setBankFilter(e.target.value)} aria-label={t('common.allBanks')}>
            <option value="">{t('common.allBanks')}</option>
            {banks.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      </div>

      {store.state.cards.length === 0 ? (
        <div className="empty">
          <p>{t('reimburse.noCards')}</p>
          <button type="button" className="mark-btn" onClick={onGoToHoldings}>
            {t('reimburse.goAddCard')}
          </button>
        </div>
      ) : cardGroups.length === 0 ? (
        <div className="empty">{t('reimburse.noBenefits')}</div>
      ) : (
        <div className="benefit-list bank-accordion">
          {bankGroups.map((bg) => {
            const openId = openItems[bg.bank] ?? null;
            return (
              <div key={bg.bank} className="bank-group">
                <div className="bank-group-head">
                  <span className="bank-group-title">
                    <BankBadge bank={bg.bank} />
                    <span className="bank-group-name">{bg.bank}</span>
                  </span>
                  <span className="bank-group-meta">
                    {bg.expiring > 0 && <span className="bank-group-expiring">{t('reimburse.expiringSoon')} {bg.expiring}</span>}
                    <span className="bank-group-count">{t('reimburse.bankSummary', { cards: bg.cards, items: bg.views })}</span>
                    <span className="bank-group-total">${bg.remaining.toLocaleString()}</span>
                  </span>
                </div>
                <div className={`h-accordion ${openId ? 'has-open' : ''}`}>
                  {bg.items.map((item, gi) => {
                    const open = openId === item.key;
                    return (
                      <div key={item.key} className={`h-card ${open ? 'open' : ''}`}>
                        <button
                          type="button"
                          className="h-card-head"
                          aria-expanded={open}
                          onClick={() => toggleItem(bg.bank, item.key)}
                        >
                          <span className="h-card-name">{open ? item.cardName : item.name}</span>
                          <span className="h-card-amount">{item.amountLabel}</span>
                          <span className="h-card-chevron" aria-hidden="true">▾</span>
                        </button>
                        {open && (
                          <div className="h-card-body">
                            {item.doordash ? (
                              <DoorDashCard views={item.doordash} bank={bg.bank} store={store} index={gi} />
                            ) : item.view ? (
                              <BenefitCard view={item.view} bank={bg.bank} store={store} index={gi} />
                            ) : null}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {ignored.length > 0 && (
        <div className="ignored-section">
          <button type="button" className="ignored-toggle" onClick={() => setShowIgnored(!showIgnored)}>
            {t('reimburse.ignored', { n: ignored.length })} {showIgnored ? '▴' : '▾'}
          </button>
          {showIgnored && (
            <div className="benefit-list">
              {ignored.map(({ view, card }) => (
                <div key={view.benefit.key} className="benefit-card ignored-card">
                  <div className="benefit-top">
                    <div className="benefit-title">
                      <BankBadge bank={card?.bank ?? ''} size="xs" />
                      <span className="benefit-name">{view.benefit.name}</span>
                    </div>
                    <button type="button" className="btn" onClick={() => store.setIgnored(view.benefit.cardId, view.benefit.name, false)}>
                      {t('reimburse.restore')}
                    </button>
                  </div>
                  <div className="benefit-note">{card?.name}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
