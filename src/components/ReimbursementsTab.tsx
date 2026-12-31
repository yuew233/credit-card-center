// 报销 tab：
// - 顶部两张汇总卡：本期未用报销（现金类、本周期可用、未忽略、非每次入住的剩余额度合计）+ 临近到期/重置（45 天内到期或重置且还有余额的项数）
// - 未用 / 已用 / 全部是分段滑块；银行下拉只筛列表，不影响汇总
// - 只显示最近的周期：固定周期已过的福利自动隐藏，不计入总额，到新周期再回来
// - 不打「未用」徽章（已在未用筛选下）；临近到期只高亮截至日期
// - 列表按每张卡分组（v1.8.4 横向手风琴）：每张卡一组，卡内所有报销项一排、每项一格，
//   点开横向展开详情、其他项挤窄；银行筛选靠顶部 dropdown，不再按银行分类；卡按年费降序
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
import { BankBadge, GlassSegmented, IconEyeOff, IconPlus, InfoTip, prefersReducedMotion, useCountUp, useGlassClose } from './shared';
import { dataEn, getLang, t } from '../lib/i18n';

/** 临期：本周期可用、还有余额、截至日距今天 ≤ 30 天（含月度，月末清零同样算临期）。 */
export function isExpiringSoon(view: BenefitView, today: string): boolean {
  if (view.status !== 'available' || !view.periodEnd || view.remaining <= 0) return false;
  const d = daysBetween(today, view.periodEnd);
  return d >= 0 && d <= 30;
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

// v1.8.10：折叠格短标签——长名竖排会被截断到看不出是哪项（如 CSR 8 格时餐饮格），
// 去掉周期括号、Edit 两笔用 ①② 区分，展开后详情卡仍显示全名
function shortCellName(name: string): string {
  if (getLang() === 'en') {
    return dataEn(name)
      .replace('The Edit hotel credit (1 of 2)', 'Edit hotel ①')
      .replace('The Edit hotel credit (2 of 2)', 'Edit hotel ②')
      .replace(/ \(H1\)| \(H2\)| \(one-time\)/g, '');
  }
  return name
    .replace('The Edit 酒店报销（第 1 笔）', 'Edit 酒店①')
    .replace('The Edit 酒店报销（第 2 笔）', 'Edit 酒店②')
    .replace(/（上半年）|（下半年）|（一次性）/g, '');
}

function fmtAmount(b: DerivedBenefit, n: number): string {
  if (b.unit === '积分') return `${n.toLocaleString()} ${dataEn('积分')}`;
  return `$${n.toLocaleString()}`;
}


/** v1.8.25 滑动确认（防误触）：滑块拖过 88% 阈值吸附完成，未达松手弹性回弹。
 *  实时进度填充；拖动中阻止卡片收起的 click；键盘方向键/End 可达。 */
function SlideConfirm({ label, disabled, onConfirm }: { label: string; disabled?: boolean; onConfirm: () => void }) {
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [done, setDone] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ startX: number; startP: number; travel: number } | null>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  const complete = () => {
    if (done || disabled) return;
    setDone(true);
    setProgress(1);
    timer.current = window.setTimeout(onConfirm, prefersReducedMotion() ? 0 : 230);
  };
  const onDown = (e: React.PointerEvent) => {
    if (done || disabled) return;
    e.stopPropagation();
    const track = trackRef.current;
    if (!track) return;
    const travel = Math.max(1, track.clientWidth - 50);
    dragRef.current = { startX: e.clientX, startP: progress, travel };
    setDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || done) return;
    const p = Math.min(1, Math.max(0, d.startP + (e.clientX - d.startX) / d.travel));
    setProgress(p);
  };
  const onUp = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setDragging(false);
    if (progress >= 0.88) complete();
    else setProgress(0); // 未达阈值：CSS spring 弹性回弹
  };
  return (
    <div
      ref={trackRef}
      className={`slide-confirm ${dragging ? 'dragging' : ''} ${done ? 'done' : ''}`}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      aria-disabled={disabled || undefined}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (done || disabled) return;
        if (e.key === 'ArrowRight') { e.preventDefault(); const p = Math.min(1, progress + 0.25); setProgress(p); if (p >= 0.88) complete(); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); setProgress(Math.max(0, progress - 0.25)); }
        if (e.key === 'End') { e.preventDefault(); complete(); }
      }}
    >
      <div className="slide-fill" style={{ width: `calc(50px + ${progress} * (100% - 50px))` }} />
      <span className="slide-label" style={{ opacity: Math.max(0, 1 - progress * 1.6) }}>{label}</span>
      <div
        className="slide-knob"
        style={{ left: `calc(3px + ${progress} * (100% - 50px))` }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {done ? '✓' : '›'}
      </div>
    </div>
  );
}

function BenefitCard({
  view,
  bank,
  store,
  index = 0,
  onCollapse,
  onIgnore,
}: {
  view: BenefitView;
  bank: string;
  store: Store;
  index?: number;
  onCollapse?: () => void;
  onIgnore: (cardId: string, name: string) => void;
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
      className={`benefit-card card-enter ${view.status === 'used' ? 'is-used' : ''} ${anim} ${onCollapse ? 'is-collapsible' : ''}`}
      style={{ animationDelay: `${Math.min(index, 10) * 50}ms` }}
      onClick={onCollapse ? (e) => { if (!(e.target as HTMLElement).closest('button')) onCollapse(); } : undefined}
    >
      <div className="benefit-top">
        <div className="benefit-title">
          <BankBadge bank={bank} size="xs" />
          <span className="benefit-name">{dataEn(b.name)}</span>
          {b.note ? <InfoTip text={dataEn(b.note)} label={t('common.info')} /> : null}
        </div>
        <div className="benefit-actions">
          <button type="button" className="icon-btn" title={t('reimburse.ignore')} onClick={() => onIgnore(b.cardId, b.name)}>
            <IconEyeOff size={14} />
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
            {t('reimburse.leftAmount', { amount: fmtAmount(b, view.remaining) })}
            {view.periodEnd ? (
              <span className={`benefit-until ${expiring ? 'expiring-date' : ''}`}>
                {' '}· {(() => {
                  const d = daysBetween(todayStr(), view.periodEnd);
                  return d === 0
                    ? t('reimburse.expiresToday', { date: fmtShort(view.periodEnd) })
                    : d > 0
                      ? t('reimburse.expiresIn', { date: fmtShort(view.periodEnd), n: d })
                      : t('reimburse.until', { date: fmtShort(view.periodEnd) });
                })()}
              </span>
            ) : null}
          </div>
          <div className="progress progress-bar" role="progressbar">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
            <span className="progress-dot" style={{ left: `${pct}%` }} />
          </div>
        </>
      )}


      {view.status !== 'not_started' && (
        <div className="benefit-ops">
          {view.status === 'used' ? (
            <button type="button" className="mark-btn is-used" disabled={!!anim} onClick={onMark}>
              {t('reimburse.markedUsed')}
            </button>
          ) : (
            <SlideConfirm label={t('reimburse.slideMarkUsed')} disabled={!!anim} onConfirm={onMark} />
          )}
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
  onCollapse,
  onIgnore,
}: {
  views: BenefitView[];
  bank: string;
  store: Store;
  index?: number;
  onCollapse?: () => void;
  onIgnore: (cardId: string, name: string) => void;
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
    <div
      className={`benefit-card card-enter ${onCollapse ? 'is-collapsible' : ''}`}
      style={{ animationDelay: `${Math.min(index, 10) * 50}ms` }}
      onClick={onCollapse ? (e) => { if (!(e.target as HTMLElement).closest('button')) onCollapse(); } : undefined}
    >
      <div className="benefit-top">
        <div className="benefit-title">
          <BankBadge bank={bank} size="xs" />
          <span className="benefit-name">DoorDash</span>
          <InfoTip text={t('reimburse.doordashNote')} label={t('common.info')} />
        </div>
        <div className="benefit-actions">
          {views.map((v) => (
            <button
              key={v.benefit.key}
              type="button"
              className="icon-btn"
              title={`${t('reimburse.ignore')} ${dataEn(v.benefit.name)}`}
              onClick={() => onIgnore(v.benefit.cardId, v.benefit.name)}
            >
              <IconEyeOff size={14} />
            </button>
          ))}
        </div>
      </div>
      <div className="benefit-remaining">
        {t('reimburse.leftAmount', { amount: `$${remaining.toLocaleString()}` })}
        {periodEnd ? (
          <span className="benefit-until">
            {' '}· {(() => {
              const d = daysBetween(todayStr(), periodEnd);
              return d === 0
                ? t('reimburse.expiresToday', { date: fmtShort(periodEnd) })
                : d > 0
                  ? t('reimburse.expiresIn', { date: fmtShort(periodEnd), n: d })
                  : t('reimburse.until', { date: fmtShort(periodEnd) });
            })()}
          </span>
        ) : null}
      </div>
      <div className="progress progress-bar" role="progressbar">
        <div className="progress-fill" style={{ width: `${pct}%` }} />
        <span className="progress-dot" style={{ left: `${pct}%` }} />
      </div>
      <div className="doordash-btns">
        {views.map((v) =>
          v.status === 'used' ? (
            <button
              key={v.benefit.key}
              type="button"
              className={`mark-btn doordash-btn is-used ${popping === v.benefit.key ? 'btn-pop' : ''}`}
              disabled={!!popping}
              onClick={() => onMark(v)}
            >
              {dataEn(v.benefit.subLabel ?? v.benefit.name)} ${v.remaining.toLocaleString()}{t('reimburse.doordashUsed')}
            </button>
          ) : (
            <SlideConfirm
              key={v.benefit.key}
              label={`${t('reimburse.slidePrefix')} ${dataEn(v.benefit.subLabel ?? v.benefit.name)} $${v.remaining.toLocaleString()}`}
              disabled={v.status === 'not_started' || !!popping}
              onConfirm={() => onMark(v)}
            />
          ),
        )}
      </div>
    </div>
  );
}

export function ReimbursementsTab({ store, onGoToHoldings }: { store: Store; onGoToHoldings: () => void }) {
  const [bankFilter, setBankFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('unused');
  const [showIgnored, setShowIgnored] = useState(false);
  // v1.8.22：全局同时只能打开一个手风琴（跨卡：开 Amex 自动关 CSR）
  const [openItem, setOpenItem] = useState<{ cardId: string; key: string } | null>(null);
  // v1.8.13：点眼睛先弹确认，防手滑误忽略
  const [pendingIgnore, setPendingIgnore] = useState<{ cardId: string; name: string } | null>(null);
  const askIgnore = (cardId: string, name: string) => setPendingIgnore({ cardId, name });
  const ignoreClose = useGlassClose(() => setPendingIgnore(null));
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
  const summaryBase = visible.filter(({card})=>!bankFilter||card?.bank===bankFilter).filter(
    ({ view }) =>
      !view.benefit.ignored &&
      view.benefit.kind === 'cash' &&
      view.status === 'available' &&
      view.benefit.cycle !== 'per_stay',
  );
  const unusedTotal = summaryBase.reduce((s, { view }) => s + view.remaining, 0);
  const animatedTotal = useCountUp(unusedTotal);
  // 临期倒计时：30 天内到期、还有余额、未忽略，按到期日升序（含月度；每次入住无固定到期日不列）。
  // 周年类（annual/anniversary、multi_year）开卡日未知时到期日是估算口径，不推导、单独计数注明。
  const isUndatedAnniversary = (view: BenefitView, openedOn: string | null | undefined) =>
    !openedOn &&
    ((view.benefit.cycle === 'annual' && view.benefit.cycleAnchor === 'anniversary') ||
      view.benefit.cycle === 'multi_year');
  const countdown = visible.filter(({card})=>!bankFilter||card?.bank===bankFilter)
    .filter(
      ({ view, card }) =>
        !view.benefit.ignored && isExpiringSoon(view, todayS) && !isUndatedAnniversary(view, card?.openedOn),
    )
    .map(({ view, card }) => ({ view, card, days: daysBetween(todayS, view.periodEnd!) }))
    .sort((a, b) => a.days - b.days || b.view.remaining - a.view.remaining);
  const countdownUndated = visible.filter(
    ({ view, card }) =>
      !view.benefit.ignored &&
      view.status === 'available' &&
      view.remaining > 0 &&
      isUndatedAnniversary(view, card?.openedOn),
  ).length;
  const expiringCount = countdown.length;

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

  // v1.8.4 横向手风琴：每张卡一组，卡内所有报销项一排、每项一格（银行靠顶部 dropdown 筛选）；
  // DoorDash 同卡多项仍合并为一格；组头汇总该卡待报销（现金类可用剩余额度）
  type AccItem = {
    key: string;
    name: string;
    amountLabel: string;
    view?: BenefitView;
    doordash?: BenefitView[];
  };
  type CardAccGroup = { cardId: string; cardName: string; bank: string; items: AccItem[]; views: number; remaining: number; expiring: number };
  const accGroups: CardAccGroup[] = cardGroups.map((cg) => {
    const items: AccItem[] = [];
    if (cg.doordash.length > 0) {
      const rem = cg.doordash.reduce((sum, v) => sum + v.remaining, 0);
      items.push({ key: `dd-${cg.cardId}`, name: 'DoorDash', amountLabel: `$${rem.toLocaleString()}`, doordash: cg.doordash });
    }
    cg.singles.forEach(({ view }) => {
      items.push({
        key: view.benefit.key,
        name: shortCellName(view.benefit.name),
        amountLabel: view.status === 'not_started' ? '—' : fmtAmount(view.benefit, view.remaining),
        view,
      });
    });
    const all = [...cg.singles.map((x) => x.view), ...cg.doordash];
    return {
      cardId: cg.cardId,
      cardName: cg.cardName,
      bank: cg.bank,
      items,
      views: all.length,
      remaining: all.reduce(
        (sum, v) => sum + (v.benefit.kind === 'cash' && v.status === 'available' && v.benefit.cycle !== 'per_stay' ? v.remaining : 0), 0),
      expiring: all.filter((v) => isExpiringSoon(v, todayS)).length,
    };
  });
  const toggleItem = (cardId: string, key: string) =>
    setOpenItem((prev) => (prev?.cardId === cardId && prev.key === key ? null : { cardId, key }));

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
          {countdown[0] ? (
            <div className="hero-nearest">
              {t('reimburse.heroNearest', {
                date: fmtShort(countdown[0].view.periodEnd),
                name: shortCellName(countdown[0].view.benefit.name),
                amount: fmtAmount(countdown[0].view.benefit, countdown[0].view.remaining),
              })}
            </div>
          ) : null}
        </div>
      </div>

      {countdown.length > 0 && (
        <div className="countdown">
          <div className="countdown-head">
            <span>{t('reimburse.countdownTitle')}</span>
            <InfoTip text={t('reimburse.countdownNote')} label={t('common.info')} />
            {countdownUndated > 0 ? (
              <span className="countdown-undated">{t('reimburse.countdownUndated', { n: countdownUndated })}</span>
            ) : null}
          </div>
          <div className="countdown-list">
            {countdown.map(({ view, card, days }) => (
              <button
                key={view.benefit.key}
                type="button"
                className="countdown-row"
                onClick={() => {
                  setBankFilter('');
                  setStatusFilter('unused');
                  setOpenItem(
                    view.benefit.group === 'doordash'
                      ? { cardId: view.benefit.cardId, key: `dd-${view.benefit.cardId}` }
                      : { cardId: view.benefit.cardId, key: view.benefit.key },
                  );
                }}
              >
                <BankBadge bank={card?.bank ?? ''} size="xs" />
                <span className="countdown-name">
                  {card ? `${dataEn(card.name)} · ` : ''}
                  {shortCellName(view.benefit.name)}
                </span>
                <span className="countdown-amount">{fmtAmount(view.benefit, view.remaining)}</span>
                <span className="countdown-date">{fmtShort(view.periodEnd)}</span>
                <span className={`countdown-days ${days <= 7 ? 'urgent' : 'soon'}`}>
                  {days === 0 ? t('reimburse.dueToday') : t('reimburse.daysLeft', { n: days })}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="tab-head">
        <span className="tab-head-info">
        <GlassSegmented
          value={statusFilter}
          onChange={setStatusFilter}
          options={(['unused', 'used', 'all'] as StatusFilter[]).map((f) => ({
            value: f,
            label: f === 'unused' ? t('reimburse.unused') : f === 'used' ? t('reimburse.used') : t('reimburse.all'),
          }))}
        />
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
          <button type="button" className="mark-btn add-icon-btn" title={t('reimburse.goAddCard')} aria-label={t('reimburse.goAddCard')} onClick={onGoToHoldings}>
            <IconPlus size={18} />
          </button>
        </div>
      ) : cardGroups.length === 0 ? (
        <div className="empty">{t('reimburse.noBenefits')}</div>
      ) : (
        <div className="benefit-list bank-accordion">
          {accGroups.map((cg) => {
            const openId = openItem?.cardId === cg.cardId ? openItem.key : null;
            return (
              <div key={cg.cardId} className="bank-group">
                <div className="bank-group-head">
                  <span className="bank-group-title">
                    <BankBadge bank={cg.bank} />
                    <span className="bank-group-name">{dataEn(cg.cardName)}</span>
                  </span>
                  <span className="bank-group-meta">
                    {cg.expiring > 0 && <span className="bank-group-expiring">{t('reimburse.expiringSoon')} {cg.expiring}</span>}
                    <span className="bank-group-count">{t('reimburse.cardSummary', { items: cg.views })}</span>
                    <span className="bank-group-total">${cg.remaining.toLocaleString()}</span>
                  </span>
                </div>
                {cg.items.length === 1 ? (
                  // v1.8.5：卡内只有一个报销项时默认展开，不做手风琴，直接显示详情
                  <div className="h-single">
                    {cg.items[0].doordash ? (
                      <DoorDashCard views={cg.items[0].doordash} bank={cg.bank} store={store} index={0}  onIgnore={askIgnore} />
                    ) : cg.items[0].view ? (
                      <BenefitCard view={cg.items[0].view} bank={cg.bank} store={store} index={0}  onIgnore={askIgnore} />
                    ) : null}
                  </div>
                ) : (
                <div className={`h-accordion ${openId ? 'has-open' : ''}`}>
                  {cg.items.map((item, gi) => {
                    const open = openId === item.key;
                    return (
                      <div key={item.key} className={`h-card ${open ? 'open' : ''}`}>
                        {open ? (
                          // v1.8.6：展开后去掉外层 wrapper，只显示详情卡本身；v1.8.7 无收起箭头，点卡片本身收回
                          <div className="h-card-body">
                            {item.doordash ? (
                              <DoorDashCard views={item.doordash} bank={cg.bank} store={store} index={gi} onCollapse={() => toggleItem(cg.cardId, item.key)} onIgnore={askIgnore} />
                            ) : item.view ? (
                              <BenefitCard view={item.view} bank={cg.bank} store={store} index={gi} onCollapse={() => toggleItem(cg.cardId, item.key)} onIgnore={askIgnore} />
                            ) : null}
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="h-card-head"
                            aria-expanded={open}
                            onClick={() => toggleItem(cg.cardId, item.key)}
                          >
                            <span className="h-card-name">{item.name}</span>
                            <span className="h-card-amount">{item.amountLabel}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                )}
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
                      <span className="benefit-name">{dataEn(view.benefit.name)}</span>
                    </div>
                    <button type="button" className="btn" onClick={() => store.setIgnored(view.benefit.cardId, view.benefit.name, false)}>
                      {t('reimburse.restore')}
                    </button>
                  </div>
                  <div className="benefit-note">{card ? dataEn(card.name) : null}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {pendingIgnore && (
        <div className={`modal-overlay ${ignoreClose.closing ? 'closing' : ''}`} onClick={ignoreClose.requestClose}>
          <div className="modal confirm-modal" role="alertdialog" aria-modal="true" aria-label={t('reimburse.ignoreConfirmTitle')} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head"><span>{t('reimburse.ignoreConfirmTitle')}</span></div>
            <p className="confirm-text">{t('reimburse.ignoreConfirm', { name: dataEn(pendingIgnore.name) })}</p>
            <div className="confirm-actions">
              <button type="button" className="btn" onClick={ignoreClose.requestClose}>{t('common.cancel')}</button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => { store.setIgnored(pendingIgnore.cardId, pendingIgnore.name, true); ignoreClose.requestClose(); }}
              >
                {t('reimburse.ignore')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
