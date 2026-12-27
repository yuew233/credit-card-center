// 持卡 tab：开卡奖励资格管理。
// - 顶部概览：可申请 / 不可申请 / 待确认 / 5/24
// - 每张卡默认收起为一行（银行、卡名、持有时长、红绿灯），点开看日期、费用、规则与编辑
// - 间隔从上次拿奖励日期起算；没有该日期时按开卡日 + 3 个月估算并标注“估算”
// - 关卡不重置时钟

import { useMemo, useState } from 'react';
import type { HeldCard } from '../types';
import type { Store } from '../lib/store';
import { applicationRules, evaluateCard, fiveTwentyFour, fiveTwentyFourDetail, type Eligibility } from '../lib/churn';
import { CATALOG } from '../data/catalog';
import { annualFeeForCard, isHeavyCard, productForCard } from '../lib/derived';
import { addMonths, fmtShort, heldDuration } from '../lib/dates';
import { BankBadge, Expand, Field, GlassSegmented, IconPencil, IconPlus, IconTrash, InfoTip, sortBanks, useGlassClose } from './shared';
import { dataEn, t, useLang } from '../lib/i18n';

function statusText(status: Eligibility['status']): string {
  if (status === 'eligible') return t('holdings.statusEligible');
  if (status === 'not_yet') return t('holdings.statusNotYet');
  return t('holdings.statusUnknown');
}

type EligibilityFilter = 'all' | 'eligible' | 'not_eligible';

function CardRow({ card, eligibility, store }: { card: HeldCard; eligibility: Eligibility; store: Store }) {
  const { lang } = useLang();
  const fmtDate = (d: string | null) => (d ? fmtShort(d) : t('common.unknownDate'));
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [openedOn, setOpenedOn] = useState(card.openedOn ?? '');
  const [closedOn, setClosedOn] = useState(card.closedOn ?? '');
  const [lastBonusOn, setLastBonusOn] = useState(card.lastBonusOn ?? '');
  const [bonusReceived, setBonusReceived] = useState(card.bonusReceived === null ? '' : card.bonusReceived ? 'yes' : 'no');
  const [annualFee, setAnnualFee] = useState(card.annualFee === null ? '' : String(card.annualFee));
  const [note, setNote] = useState(card.note);

  return (
    <div className={`hold-row ${isHeavyCard(card) ? 'weight-high' : 'weight-low'}`}>
      <button type="button" className="hold-summary" onClick={() => setOpen(!open)}>
        <BankBadge bank={card.bank} />
        <span className="hold-name">{dataEn(card.name)}</span>
        <span className="hold-duration">{heldDuration(card.openedOn, card.closedOn, undefined, lang)}{card.openedOn ? ` · ${fmtShort(card.openedOn)}` : ''}</span>
        {eligibility.status !== 'eligible' ? (
          <span className={`elig-pill elig-${eligibility.status}`}>{statusText(eligibility.status)}</span>
        ) : null}
        <span className={`hold-chevron expand-arrow ${open ? 'up' : ''}`}>▾</span>
      </button>
      <Expand open={open}>
        <div className="hold-detail">
          <div className="hold-status-line">
            <span>
            {card.status === 'closed' ? t('holdings.closed') : t('holdings.open')}
            {card.kind === 'business' ? ` · ${t('holdings.business')}` : ` · ${t('holdings.personal')}`}
            {eligibility.nextEligibleOn ? (
              <span>
                {' '}
                · {t('holdings.nextEligible', { date: fmtShort(eligibility.nextEligibleOn) })}
                {eligibility.estimated ? t('holdings.estimated') : ''}
              </span>
            ) : null}
            </span>
            <div className="hold-btns">
              <button type="button" className="icon-btn hold-icon-btn" title={editing ? t('common.cancel') : t('common.edit')} aria-label={editing ? t('common.cancel') : t('common.edit')} onClick={() => setEditing(!editing)}>
                {editing ? <span className="hold-cancel-x">✕</span> : <IconPencil size={16} />}
              </button>
              <button
                type="button"
                className="icon-btn hold-icon-btn btn-danger"
                title={t('common.delete')}
                aria-label={t('common.delete')}
                onClick={() => {
                  if (window.confirm(t('holdings.deleteConfirm', { name: dataEn(card.name) }))) store.deleteCard(card.id);
                }}
              >
                <IconTrash size={16} />
              </button>
            </div>
          </div>
          <div className="hold-rule">
            <InfoTip text={eligibility.note} label={t('holdings.rule')} />
          </div>
          {eligibility.conflict ? <div className="hold-conflict">⚠ {eligibility.conflict}</div> : null}
          <dl className="hold-dl">
            <div>
              <dt>{t('holdings.openedOn')}</dt>
              <dd>{fmtDate(card.openedOn)}</dd>
            </div>
            <div>
              <dt>{t('holdings.closedOn')}</dt>
              <dd>{fmtDate(card.closedOn)}</dd>
            </div>
            <div>
              <dt>{t('holdings.lastBonus')}</dt>
              <dd>
                {card.lastBonusOn
                  ? fmtDate(card.lastBonusOn)
                  : card.openedOn
                    ? t('holdings.lastBonusEst', { date: fmtShort(addMonths(card.openedOn, 3)) })
                    : t('common.unknownDate')}
              </dd>
            </div>
            <div>
              <dt>{t('holdings.bonusReceived')}</dt>
              <dd>{card.bonusReceived === null ? t('common.unknownDate') : card.bonusReceived ? t('common.yes') : t('common.no')}</dd>
            </div>
            <div>
              <dt>{t('holdings.annualFee')}</dt>
              <dd>
                {(() => {
                  const fee = annualFeeForCard(card);
                  return fee === null ? t('holdings.annualFeeUnknown') : `$${fee}`;
                })()}
              </dd>
            </div>
          </dl>
          {card.note ? (
            <div className="hold-rule">
              <InfoTip text={card.note} label={t('common.note')} />
            </div>
          ) : null}
          {editing && (
            <div className="edit-form">
              <Field label={t('holdings.openedOn')}>
                <input type="date" value={openedOn} onChange={(e) => setOpenedOn(e.target.value)} />
              </Field>
              <Field label={t('holdings.closedOnHint')}>
                <input type="date" value={closedOn} onChange={(e) => setClosedOn(e.target.value)} />
              </Field>
              <Field label={t('holdings.lastBonus')}>
                <input type="date" value={lastBonusOn} onChange={(e) => setLastBonusOn(e.target.value)} />
              </Field>
              <Field label={t('holdings.bonusReceived')}>
                <select value={bonusReceived} onChange={(e) => setBonusReceived(e.target.value)}>
                  <option value="">{t('common.unknownDate')}</option>
                  <option value="yes">{t('common.yes')}</option>
                  <option value="no">{t('common.no')}</option>
                </select>
              </Field>
              {/* 年费来自产品目录，只对自定义卡（不在目录里）才允许手动填 */}
              {!productForCard(card) ? (
                <Field label={t('holdings.annualFee')}>
                  <input type="number" min="0" value={annualFee} onChange={(e) => setAnnualFee(e.target.value)} placeholder={t('common.unknown')} />
                </Field>
              ) : null}
              <Field label={t('common.note')}>
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('common.note')} />
              </Field>
              <div className="edit-form-btns">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    store.updateCard(card.id, {
                      openedOn: openedOn || null,
                      closedOn: closedOn || null,
                      lastBonusOn: lastBonusOn || null,
                      bonusReceived: bonusReceived === '' ? null : bonusReceived === 'yes',
                      // 自定义卡才存年费；目录卡的年费以产品目录为准，不写本地
                      ...(productForCard(card) ? {} : { annualFee: annualFee === '' ? null : Number(annualFee) }),
                      note,
                      status: closedOn ? 'closed' : 'open',
                    });
                    setEditing(false);
                  }}
                >
                  {t('common.save')}
                </button>
              </div>
            </div>
          )}
        </div>
      </Expand>
    </div>
  );
}

/** 5/24 明细与规则参考（Space 站同款，全部动态计算，绝不写死）。 */
function FiveTwentyFourSection({ cards, today }: { cards: HeldCard[]; today: Date }) {
  const detail = fiveTwentyFourDetail(cards, today);
  const unknownCount = cards.filter((c) => c.kind === 'personal' && !c.openedOn).length;
  const brilliant = cards.find(
    (c) =>
      c.status === 'open' &&
      (c.productId === 'amex-marriott-brilliant' || c.name === 'Marriott Bonvoy Brilliant') &&
      c.openedOn,
  );
  const p3cYear = brilliant?.openedOn ? addMonths(addMonths(brilliant.openedOn, 3), 24).slice(0, 4) : '';
  return (
    <section className="f524-section">
      <h2 className="f524-title">
        {t('holdings.f524Title')}
        <InfoTip
          label={t('common.info')}
          text={
            <>
              {unknownCount > 0 ? <p>{t('holdings.f524UnknownNote', { n: unknownCount })}</p> : null}
              <p>{t('holdings.rulesP1')}</p>
              <p>{t('holdings.rulesP2')}</p>
              <p>
                {t('holdings.rulesP3a')}
                <a
                  href="https://www.uscreditcardguide.com/marriott-bonvoy-lianmingkakaikajianglixianzhizhengcehuizongjishenqingcelue/?mobile="
                  target="_blank"
                  rel="noreferrer"
                >
                  {t('holdings.rulesP3Link')}
                </a>
                {t('holdings.rulesP3b')}
                {brilliant?.openedOn ? (
                  <>
                    {' '}
                    {t('holdings.rulesP3c', { date: fmtShort(brilliant.openedOn), year: p3cYear })}
                  </>
                ) : null}
              </p>
              <p>{t('holdings.rulesP4')}</p>
              <p>{t('holdings.rulesP5')}</p>
            </>
          }
        />
      </h2>
      <div className="f524-list-title">{t('holdings.f524ListTitle', { n: detail.length })}</div>
      <ul className="f524-list">
        {detail.map(({ card, dropOutOn }) => (
          <li key={card.id}>
            {card.bank} {dataEn(card.name)} — {fmtShort(card.openedOn!)}
            {card.status === 'closed' ? t('holdings.f524ClosedNote') : ''}
            {' · '}
            {fmtShort(dropOutOn)}
            {t('holdings.f524Dropout')}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HoldingsTab({ store }: { store: Store }) {
  const [bankFilter, setBankFilter] = useState('');
  const [eligFilter, setEligFilter] = useState<EligibilityFilter>('all');
  const [productId, setProductId] = useState(CATALOG[0]?.id ?? '');
  const [newOpenedOn, setNewOpenedOn] = useState('');
  const [newLastBonusOn, setNewLastBonusOn] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const addClose = useGlassClose(() => setShowAdd(false));
  const today = new Date();

  const evaluated = useMemo(
    () =>
      store.state.cards.map((card) => ({
        card,
        eligibility: evaluateCard(card, store.state.cards, today),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store.state.cards],
  );

  const counts = useMemo(() => {
    let eligible = 0;
    let notYet = 0;
    let unknown = 0;
    evaluated.forEach(({ eligibility }) => {
      if (eligibility.status === 'eligible') eligible += 1;
      else if (eligibility.status === 'not_yet') notYet += 1;
      else unknown += 1;
    });
    return { eligible, notYet, unknown };
  }, [evaluated]);

  const f524 = fiveTwentyFour(store.state.cards, today);
  const rules = applicationRules(store.state.cards, today);
  const banks = useMemo(() => [...new Set(store.state.cards.map((c) => c.bank).filter(Boolean))].sort(), [store.state.cards]);

  const filtered = evaluated.filter(({ card, eligibility }) => {
    if (bankFilter && card.bank !== bankFilter) return false;
    if (eligFilter === 'eligible') return eligibility.status === 'eligible';
    if (eligFilter === 'not_eligible') return eligibility.status !== 'eligible';
    return true;
  });

  // 持卡中 / 已关卡两节，每节内再按银行分组。
  const openCards = filtered.filter(({ card }) => card.status !== 'closed');
  const closedCards = filtered.filter(({ card }) => card.status === 'closed');
  const groupByBank = (items: typeof filtered) => {
    const byBank = new Map<string, typeof filtered>();
    items.forEach((it) => {
      const bank = it.card.bank || '';
      const arr = byBank.get(bank) ?? [];
      arr.push(it);
      byBank.set(bank, arr);
    });
    return sortBanks([...byBank.keys()]).map((bank) => ({ bank, items: byBank.get(bank)! }));
  };

  const groupedBanks = useMemo(() => {
    const map = new Map<string, typeof CATALOG>();
    CATALOG.forEach((p) => {
      const arr = map.get(p.bank) ?? [];
      arr.push(p);
      map.set(p.bank, arr);
    });
    return [...map.entries()];
  }, []);

  return (
    <div>
      <div className="overview">
        <div className="overview-item">
          <span className="overview-num green">{counts.eligible}</span>
          <span className="overview-label">{t('holdings.eligible')}</span>
        </div>
        <div className="overview-item">
          <span className="overview-num red">{counts.notYet}</span>
          <span className="overview-label">{t('holdings.notYet')}</span>
        </div>
        <div className="overview-item">
          <span className="overview-num gray">{counts.unknown}</span>
          <span className="overview-label">{t('holdings.unknown')}</span>
        </div>
        <div className="overview-item">
          <span className="overview-num">{f524}/5</span>
          <span className="overview-label">{t('holdings.f524')}</span>
        </div>
      </div>

      {/* 申请规则计数器：数字为主，口径进 tooltip；到上限标红，未到标绿 */}
      <div className="rules-strip">
        <div className="rules-strip-head">
          <span>{t('holdings.rulesTitle')}</span>
          <InfoTip text={t('holdings.rulesCounterNote')} label={t('common.info')} />
          {rules.unknownPersonal > 0 ? (
            <span className="rules-unknown">{t('holdings.unknownShort', { n: rules.unknownPersonal })}</span>
          ) : null}
        </div>
        <div className="rules-grid">
          <div className="rules-cell">
            <span className={`rules-num ${rules.f524 >= 5 ? 'red' : 'green'}`}>{rules.f524}/5</span>
            <span className="rules-label">5/24</span>
          </div>
          <div className="rules-cell">
            <span className="rules-num rules-date">{rules.nextDropOutOn ? fmtShort(rules.nextDropOutOn) : '—'}</span>
            <span className="rules-label">{t('holdings.nextDropOut')}</span>
          </div>
          <div className="rules-cell">
            <span className={`rules-num ${rules.chase30 >= 2 ? 'red' : 'green'}`}>{rules.chase30}/2</span>
            <span className="rules-label">{t('holdings.chase230')}</span>
          </div>
          <div className="rules-cell">
            <span
              className={`rules-num ${
                rules.citi8 >= 1 || rules.citi65 >= 2 ? 'red' : rules.citiRecentWarn ? 'mustard' : 'green'
              }`}
            >
              {rules.citi8}/1 · {rules.citi65}/2
            </span>
            <span className="rules-label">{t('holdings.citiRules')}</span>
            <span className={`rules-sub ${rules.citiRecentWarn ? 'mustard' : ''}`}>
              {t('holdings.citiRecent', { a: rules.recentPersonal6, b: rules.recentPersonal12 })}
            </span>
          </div>
          <div className="rules-cell">
            <span className={`rules-num ${rules.amexSlots >= 5 ? 'red' : 'green'}`}>{rules.amexSlots}/5</span>
            <span className="rules-label">{t('holdings.amexSlots')}</span>
          </div>
        </div>
      </div>

      <div className="tab-head">
        <div className="tab-filters">
          <select value={bankFilter} onChange={(e) => setBankFilter(e.target.value)} aria-label={t('common.allBanks')}>
            <option value="">{t('common.allBanks')}</option>
            {banks.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          <GlassSegmented
            value={eligFilter}
            onChange={setEligFilter}
            options={(
              [
                ['all', t('holdings.all')],
                ['eligible', t('holdings.canOpen')],
                ['not_eligible', t('holdings.cannotOpen')],
              ] as [EligibilityFilter, string][]
            ).map(([f, label]) => ({ value: f, label }))}
          />
        </div>
        <button type="button" className="btn btn-primary add-icon-btn" title={t('holdings.addCard')} aria-label={t('holdings.addCard')} onClick={() => setShowAdd(!showAdd)}>
          <IconPlus size={18} />
        </button>
      </div>

      {showAdd && (
        <div className={`modal-overlay ${addClose.closing ? 'closing' : ''}`} onClick={addClose.requestClose}>
          <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <span>{t('holdings.addCard')}</span>
              <button type="button" className="modal-close" title={t('common.close')} onClick={addClose.requestClose}>
                ×
              </button>
            </div>
            <div className="add-card">
          <Field label={t('holdings.productLabel')}>
            <select value={productId} onChange={(e) => setProductId(e.target.value)}>
              {groupedBanks.map(([bank, products]) => (
                <optgroup key={bank} label={bank}>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {dataEn(p.name)}
                      {p.annualFee !== null ? `（${t('holdings.annualFee')} $${p.annualFee}）` : ''}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
          <Field label={t('holdings.openedOn')}>
            <input type="date" value={newOpenedOn} onChange={(e) => setNewOpenedOn(e.target.value)} />
          </Field>
          <Field label={t('holdings.lastBonusLabel')}>
            <input type="date" value={newLastBonusOn} onChange={(e) => setNewLastBonusOn(e.target.value)} />
          </Field>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              const product = CATALOG.find((p) => p.id === productId);
              if (!product) return;
              store.addCard({
                productId: product.id,
                bank: product.bank,
                name: product.name,
                kind: product.kind,
                status: 'open',
                openedOn: newOpenedOn || null,
                lastBonusOn: newLastBonusOn || null,
              });
              setNewOpenedOn('');
              setNewLastBonusOn('');
              setShowAdd(false);
            }}
          >
            {t('common.add')}
          </button>
          <div className="foot-info">
            <InfoTip text={t('holdings.addHint')} label={t('common.info')} />
          </div>
            </div>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="empty">{t('holdings.empty')}</div>
      ) : (
        (['open', 'closed'] as const).map((sec) => {
          const items = sec === 'open' ? openCards : closedCards;
          if (items.length === 0) return null;
          return (
            <div key={sec} className="hold-section">
              <div className="hold-section-head">
                {sec === 'open' ? t('holdings.openWithCount', { n: items.length }) : t('holdings.closedWithCount', { n: items.length })}
              </div>
              {groupByBank(items).map((g) => (
                <div key={g.bank || 'unknown'} className="hold-bank-group">
                  <div className="hold-bank-head">
                    <BankBadge bank={g.bank} size="xs" />
                    <span className="hold-bank-name">{g.bank || t('common.unknown')}</span>
                    <span className="hold-bank-count">{g.items.length}</span>
                  </div>
                  <div className="hold-list">
                    {g.items.map(({ card, eligibility }) => (
                      <CardRow key={card.id} card={card} eligibility={eligibility} store={store} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          );
        })
      )}
      <FiveTwentyFourSection cards={store.state.cards} today={today} />
      <div className="foot-info">
        <InfoTip text={t('holdings.footNote')} label={t('common.info')} />
      </div>
    </div>
  );
}
