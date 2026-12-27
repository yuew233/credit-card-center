// 转分 tab（v1.12.0 平铺版）：
// - 不再折叠：分组只留标题行，所有路线默认全部显示，一行主信息 + 一行小字详情
// - 主行：伙伴/银行名、★、比例、进行中奖励 +X% 徽章、美元价值
// - 小字行：加成后比例、最低转分、到账时间、核对日期；★ 理由与备注收在 ⓘ（单开 tooltip）
// - 「奖励」按截止日升序（临期在前），一行说清银行→伙伴、加成、截止日与剩余天数；
//   已结束的直接平铺在下方（灰字），不再折叠
// - 换算器直接显示，不折叠
// - 转分比例、奖励、积分估值全部是应用本体（参考表），本地不存，界面上也不改。

import { useMemo, useState } from 'react';
import type { TransferBonus, TransferRate } from '../types';
import { CURRENCY_VALUES, TRANSFER_BONUSES, TRANSFER_RATES } from '../data/reference';
import { daysBetween, todayStr } from '../lib/dates';
import { dataEn, t } from '../lib/i18n';
import { GlassSegmented, InfoTip } from './shared';

type GroupMode = 'partner' | 'bank';

function ratioText(r: TransferRate): string {
  return `${r.ratioFrom}:${r.ratioTo}`;
}

function usdText(r: TransferRate): string {
  if (r.valueCents !== null && r.valueCents !== undefined) return `≈ $${((r.valueCents * r.ratioTo) / 100).toFixed(2)} / 1,000 ${t('transfers.points')}`;
  if (r.valueLow !== null && r.valueLow !== undefined && r.valueHigh !== null && r.valueHigh !== undefined)
    return `${r.valueLow}–${r.valueHigh} ${t('transfers.centsPerPt')}`;
  return '—';
}

function RateRow({
  rate,
  bonusPct,
  mode,
}: {
  rate: TransferRate;
  bonusPct: number | null;
  mode: GroupMode;
}) {
  const effectiveTo = bonusPct !== null ? (rate.ratioTo * (100 + bonusPct)) / 100 : rate.ratioTo;
  const meta: string[] = [];
  if (bonusPct !== null) meta.push(t('transfers.ratioAfter', { ratio: `${rate.ratioFrom}:${effectiveTo}` }));
  if (rate.minTransfer) meta.push(t('transfers.minTransfer', { n: rate.minTransfer.toLocaleString() }));
  if (rate.arrival) meta.push(t('transfers.arrival', { text: dataEn(rate.arrival) }));
  meta.push(t('transfers.verified', { date: rate.verifiedOn }));

  return (
    <div className="rate-row">
      <div className="rate-main">
        {/* 银行分组下行首显示目标伙伴（银行已在组头），伙伴分组下显示来源银行 */}
        <span className="rate-currency">
          {mode === 'bank' ? dataEn(rate.partner) : rate.currency}
          {rate.star ? <span className="rate-star" title={t('transfers.starTitle')}> ★</span> : null}
        </span>
        <span className="rate-ratio">
          {ratioText(rate)}
          {bonusPct !== null ? (
            <span className="bonus-badge" title={t('transfers.bonusTitle', { pct: bonusPct, to: effectiveTo })}>
              +{bonusPct}%
            </span>
          ) : null}
        </span>
        <span className="rate-usd">{usdText(rate)}</span>
      </div>
      <div className="rate-meta">
        <span>{meta.join(' · ')}</span>
        {rate.star && rate.starReason ? (
          <InfoTip text={dataEn(rate.starReason)} label={t('common.info')} />
        ) : null}
        {rate.note ? <InfoTip text={dataEn(rate.note)} label={t('common.info')} /> : null}
      </div>
    </div>
  );
}

function RateGroup({
  label,
  rates,
  bonusFor,
  mode,
}: {
  label: string;
  rates: TransferRate[];
  bonusFor: (currency: string, partner: string) => TransferBonus | null;
  mode: GroupMode;
}) {
  // 组内排序：★ / 有奖励的排前面，其余按名称
  const sorted = [...rates].sort((a, b) => {
    const rank = (r: TransferRate) => (r.star ? 0 : bonusFor(r.currency, r.partner) ? 1 : 2);
    const d = rank(a) - rank(b);
    if (d !== 0) return d;
    const an = mode === 'bank' ? a.partner : a.currency;
    const bn = mode === 'bank' ? b.partner : b.currency;
    return an.localeCompare(bn);
  });
  const maxBonus = Math.max(0, ...rates.map((r) => bonusFor(r.currency, r.partner)?.bonusPct ?? 0));

  return (
    <section className="partner-group">
      <div className="partner-group-head">
        <span className="partner-group-name">{dataEn(label)}</span>
        {maxBonus > 0 ? <span className="bonus-badge">+{maxBonus}%</span> : null}
        <span className="tab-sub partner-group-count">{t('transfers.sources', { n: rates.length })}</span>
      </div>
      <div className="rate-list">
        {sorted.map((r) => (
          <RateRow
            key={`${r.currency}-${r.partner}`}
            rate={r}
            bonusPct={bonusFor(r.currency, r.partner)?.bonusPct ?? null}
            mode={mode}
          />
        ))}
      </div>
    </section>
  );
}

export function TransfersTab() {
  const [mode, setMode] = useState<GroupMode>('partner');
  const [calcCurrency, setCalcCurrency] = useState(TRANSFER_RATES[0]?.currency ?? 'Chase UR');
  const [calcPartner, setCalcPartner] = useState('');
  const [calcAmount, setCalcAmount] = useState('10000');
  const today = todayStr();

  const bonuses = TRANSFER_BONUSES;
  // 临期在前：按截止日升序；已结束的按结束日倒序平铺在下方
  const activeBonuses = useMemo(
    () => bonuses.filter((b) => b.endsOn >= today).sort((a, b) => a.endsOn.localeCompare(b.endsOn) || b.bonusPct - a.bonusPct),
    [bonuses, today],
  );
  const endedBonuses = useMemo(
    () => bonuses.filter((b) => b.endsOn < today).sort((a, b) => b.endsOn.localeCompare(a.endsOn)),
    [bonuses, today],
  );

  const bonusFor = (currency: string, partner: string): TransferBonus | null => {
    const b = activeBonuses.find((x) => x.currency === currency && x.partner === partner);
    return b ?? null;
  };

  const grouped = useMemo(() => {
    const map = new Map<string, { label: string; rates: TransferRate[] }>();
    TRANSFER_RATES.forEach((r) => {
      const key = mode === 'partner' ? r.partner : r.currency;
      const entry = map.get(key) ?? { label: key, rates: [] };
      entry.rates.push(r);
      map.set(key, entry);
    });
    // 有奖励 / 有 ★ 的组排前面，其余按名称
    const groupRank = (rates: TransferRate[]) =>
      rates.some((r) => activeBonuses.some((b) => b.currency === r.currency && b.partner === r.partner))
        ? 0
        : rates.some((r) => r.star)
          ? 1
          : 2;
    return [...map.values()].sort(
      (a, b) => groupRank(a.rates) - groupRank(b.rates) || a.label.localeCompare(b.label),
    );
  }, [mode, activeBonuses]);

  const calcPartners = useMemo(
    () => TRANSFER_RATES.filter((r) => r.currency === calcCurrency),
    [calcCurrency],
  );
  const calcRate = calcPartners.find((r) => r.partner === calcPartner) ?? calcPartners[0];
  const calcBonus = calcRate ? bonusFor(calcRate.currency, calcRate.partner)?.bonusPct ?? null : null;
  const calcPoints = Number(calcAmount) || 0;
  const calcOut = calcRate ? Math.floor((calcPoints * calcRate.ratioTo) / calcRate.ratioFrom) : 0;
  const calcOutBonus = calcBonus !== null ? Math.floor((calcOut * (100 + calcBonus)) / 100) : calcOut;
  const calcUsd =
    calcRate && calcRate.valueCents !== null
      ? ((calcOutBonus * calcRate.valueCents) / 100).toFixed(2)
      : calcRate && calcRate.valueLow !== null
        ? `${((calcOutBonus * calcRate.valueLow) / 100).toFixed(0)}–${((calcOutBonus * (calcRate.valueHigh ?? calcRate.valueLow)) / 100).toFixed(0)}`
        : '—';

  const currencies = useMemo(
    () => [...new Set(TRANSFER_RATES.map((r) => r.currency))],
    [],
  );

  const valuesVerified = useMemo(
    () => CURRENCY_VALUES.map((v) => v.verifiedOn).sort().at(-1) ?? '',
    [],
  );

  return (
    <div>
      <div className="transfer-warn">
        {t('transfers.warnShort')}
        <InfoTip text={t('transfers.warn')} label={t('common.info')} />
      </div>

      <div className="value-line">
        {t('transfers.valueLine')} {CURRENCY_VALUES.map((v) => `${v.currency} ${v.valueCents}¢`).join(' · ')}
        {valuesVerified ? <span className="tab-sub"> · {t('transfers.verifiedOn', { date: valuesVerified })}</span> : null}
      </div>

      <div className="bonus-list">
        <div className="bonus-list-title">{t('transfers.bonuses')}</div>
        {activeBonuses.length === 0 ? (
          <div className="tab-sub">{t('transfers.noBonuses')}</div>
        ) : (
          activeBonuses.map((b) => {
            const daysLeft = daysBetween(today, b.endsOn);
            const endingSoon = daysLeft >= 0 && daysLeft <= 14;
            return (
              <div key={`${b.currency}-${b.partner}`} className={`bonus-line${endingSoon ? ' expiring-soon' : ''}`}>
                <span className="bonus-route">
                  {b.currency} → {dataEn(b.partner)}
                </span>
                <span className="bonus-badge">+{b.bonusPct}%</span>
                <span className="tab-sub bonus-until">
                  {t('transfers.untilDays', { date: b.endsOn, n: daysLeft })}
                </span>
                {b.note ? <InfoTip text={dataEn(b.note)} label={t('common.info')} /> : null}
              </div>
            );
          })
        )}
        {endedBonuses.map((b) => (
          <div key={`${b.currency}-${b.partner}`} className="bonus-line ended">
            <span className="bonus-route">
              {b.currency} → {dataEn(b.partner)}
            </span>
            <span className="bonus-badge ended-badge">+{b.bonusPct}%</span>
            <span className="tab-sub bonus-until">{t('transfers.endedOn', { date: b.endsOn })}</span>
          </div>
        ))}
      </div>

      <div className="tab-head">
        <GlassSegmented
          value={mode}
          onChange={setMode}
          options={[{ value: 'partner', label: t('transfers.byPartner') }, { value: 'bank', label: t('transfers.byBank') }]}
        />
        <div className="tab-sub">
          {t('transfers.count', { n: TRANSFER_RATES.length })}
        </div>
      </div>

      <div className="partner-groups">
        {grouped.map((g) => (
          <RateGroup key={g.label} label={g.label} rates={g.rates} bonusFor={bonusFor} mode={mode} />
        ))}
      </div>

      <div className="calc-section">
        <div className="bonus-list-title">{t('transfers.calc')}</div>
        <div className="calc-body">
          <label className="field">
            <span className="field-label">{t('transfers.calcCurrency')}</span>
            <select value={calcCurrency} onChange={(e) => { setCalcCurrency(e.target.value); setCalcPartner(''); }}>
              {currencies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">{t('transfers.calcPartner')}</span>
            <select value={calcRate?.partner ?? ''} onChange={(e) => setCalcPartner(e.target.value)}>
              {calcPartners.map((r) => (
                <option key={r.partner} value={r.partner}>
                  {dataEn(r.partner)} ({ratioText(r)})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">{t('transfers.calcAmount')}</span>
            <input type="number" min="0" value={calcAmount} onChange={(e) => setCalcAmount(e.target.value)} />
          </label>
          {calcRate && (
            <div className="calc-result">
              {t('transfers.calcOut')} <b>{calcOutBonus.toLocaleString()}</b>{' '}
              {calcRate.partner.includes('Bonvoy') || calcRate.partner.includes('Rewards') || calcRate.partner.includes('Privileges')
                ? t('transfers.points')
                : t('transfers.miles')}
              {calcBonus !== null ? <span className="bonus-badge">{t('transfers.calcBonusIn', { pct: calcBonus })}</span> : null}
              {calcUsd !== '—' ? <span> · ≈ ${calcUsd}</span> : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
