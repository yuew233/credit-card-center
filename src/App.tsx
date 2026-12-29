import { useEffect, useRef, useState } from 'react';
import { useStore } from './lib/store';
import { ReimbursementsTab } from './components/ReimbursementsTab';
import { HoldingsTab } from './components/HoldingsTab';
import { TransfersTab } from './components/TransfersTab';
import { EarnTab } from './components/EarnTab';
import { SettingsTab } from './components/SettingsTab';
import { IconCard, IconGear, IconReceipt, IconSwap, IconZap } from './components/shared';
// 示例卡模板（data/cards-template.json）：明确标注为示例的假数据。
import templateData from './data/cards-template.json';
import { getLang, ioErrorEn, LangContext, setLangModule, t, type Lang } from './lib/i18n';

type Tab = 'reimburse' | 'holdings' | 'transfers' | 'earn' | 'settings';
export type Theme = 'light' | 'dark';
const THEME_KEY = 'credit-card-center-theme';
function readInitialTheme(): Theme {
  try { return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'; } catch { return 'light'; }
}

const TABS: { id: Tab; labelKey: string; Icon: (p: { size?: number }) => React.ReactNode }[] = [
  { id: 'reimburse', labelKey: 'tab.reimburse', Icon: IconReceipt },
  { id: 'earn', labelKey: 'tab.earn', Icon: IconZap },
  { id: 'holdings', labelKey: 'tab.holdings', Icon: IconCard },
  { id: 'transfers', labelKey: 'tab.transfers', Icon: IconSwap },
];

export default function App() {
  const store = useStore();
  const [tab, setTab] = useState<Tab>('reimburse');
  const [msg, setMsg] = useState('');
  const [toastClosing, setToastClosing] = useState(false);
  const closeToast = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setMsg(''); return; }
    setToastClosing(true);
    window.setTimeout(() => { setMsg(''); setToastClosing(false); }, 300);
  };
  // v1.9.0 动效05 悬浮栏：滚动后两侧先收拢、栏身后变窄下沉；回顶部反序展开
  const [headerCompact, setHeaderCompact] = useState(false);
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setHeaderCompact(window.scrollY > 28));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, []);
  const [lang, setLangState] = useState<Lang>(getLang());
  const [theme, setThemeState] = useState<Theme>(readInitialTheme);
  const setTheme = (th: Theme) => {
    setThemeState(th);
    try { localStorage.setItem(THEME_KEY, th); } catch { /* ignore */ }
  };
  // 全 app 卡片点击闪光：刷哪张展开同款 sheen 扫过整张卡（点击触发，扫完自动移除）
  useEffect(() => {
    const SEL = '.hold-row, .earn-cat, .partner-group, .benefit-card, .h-cell, .overview-item, .summary-card';
    const onClick = (e: MouseEvent) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>(SEL);
      if (!card) return;
      card.classList.remove('card-sheen');
      void card.offsetWidth; // 重启动画
      card.classList.add('card-sheen');
      window.setTimeout(() => card.classList.remove('card-sheen'), 800);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#10131a' : '#f4ecdb');
  }, [theme]);
  const fileRef = useRef<HTMLInputElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const indRef = useRef<HTMLSpanElement>(null);
  // 水滴胶囊拖动：按住底栏来回滑动，松手吸附最近 tab（iOS 液态玻璃式）
  const [dragging, setDragging] = useState(false);
  const [dragOver, setDragOver] = useState<Tab | null>(null);
  const dragRef = useRef<{ startX: number; moved: boolean; width: number; left: number; lastX: number; lastT: number; vel: number } | null>(null);
  const navDecayRaf = useRef(0);
  const [settleNonce, setSettleNonce] = useState(0);
  const suppressClickRef = useRef(false);
  const indPosRef = useRef<{ left: number; width: number } | null>(null);
  // v1.8.22 性能：指示器只写 transform（translateX+scaleX，基准宽 100px），
  // 不再每帧改 left/width 触发重排；目标位置按 flex 比例解析计算，不读 offset 布局。
  const IND_BASE = 100;
  const applyInd = (left: number, width: number, scaleY: number, stretch = 0) => {
    const ind = indRef.current; if (!ind) return;
    ind.style.transform = `translateX(${left - stretch / 2}px) scaleX(${(width + stretch) / IND_BASE}) scaleY(${scaleY})`;
  };
  const tabGeometry = (idx: number) => {
    const nav = navRef.current; if (!nav) return null;
    const inner = nav.clientWidth - 12 - 2 * (TABS.length - 1); // padding 6*2 + gap 2
    const unit = inner / (TABS.length - 1 + 1.45); // active flex-grow 1.45，其余 1
    const width = unit * 1.45;
    const left = 6 + idx * (unit + 2) + (idx > 0 ? 0 : 0);
    // idx 之前若含 active 需另算；此处 idx 即 active，前面都是 grow=1
    return { left, width };
  };
  useEffect(() => {
    const nav = navRef.current; const ind = indRef.current;
    if (!nav || !ind) return;
    const idx = TABS.findIndex((x) => x.id === tab);
    if (idx < 0) { ind.style.opacity = '0'; return; }
    const target = tabGeometry(idx); if (!target) return;
    ind.style.opacity = '1';
    if (!indPosRef.current) indPosRef.current = { ...target };
    // v1.9.0 动效01：弹簧吸附——速度越快玻璃拉得越长、压得越扁，停稳轻弹回圆
    let raf = 0; const t0 = performance.now();
    let vel = 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = (now: number) => {
      const pos = indPosRef.current!;
      if (reduced) { pos.left = target.left; pos.width = target.width; applyInd(pos.left, pos.width, 1); return; }
      vel = (vel + (target.left - pos.left) * 0.16) * 0.72;
      pos.left += vel;
      pos.width += (target.width - pos.width) * 0.3;
      const speed = Math.abs(vel);
      const stretch = Math.min(speed * 1.9, 36);
      applyInd(pos.left, pos.width, 1 - Math.min(speed * 0.011, 0.18), stretch);
      if (now - t0 < 900 && (Math.abs(target.left - pos.left) > 0.35 || speed > 0.25)) raf = requestAnimationFrame(tick);
      else { pos.left = target.left; pos.width = target.width; applyInd(pos.left, pos.width, 1); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, settleNonce]);

  const navCentersRef = useRef<number[]>([]);
  const nearestTab = (navX: number): Tab => {
    let best = TABS[0].id; let bestDist = Infinity;
    navCentersRef.current.forEach((c, i) => {
      const d = Math.abs(c - navX);
      if (d < bestDist) { bestDist = d; best = TABS[i].id; }
    });
    return best;
  };
  const onNavPointerDown = (e: React.PointerEvent) => {
    const nav = navRef.current; const ind = indRef.current;
    if (!nav || !ind) return;
    nav.setPointerCapture(e.pointerId);
    // 一次性缓存各 tab 中心（按最终 flex 几何），拖动中不再读布局
    const inner = nav.clientWidth - 12 - 2 * (TABS.length - 1);
    const unit = inner / (TABS.length - 1 + 1.45);
    const activeIdx = Math.max(0, TABS.findIndex((x) => x.id === tab));
    let x = 6;
    navCentersRef.current = TABS.map((_, i) => {
      const w = unit * (i === activeIdx ? 1.45 : 1);
      const c = x + w / 2; x += w + 2; return c;
    });
    const width = indPosRef.current?.width ?? unit * 1.45;
    const left = indPosRef.current?.left ?? tabGeometry(activeIdx)?.left ?? 6;
    dragRef.current = { startX: e.clientX, moved: false, width, left, lastX: e.clientX, lastT: performance.now(), vel: 0 };
    // 按住先鼓起（慢速/静止态），拖快了再压扁
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) applyInd(left, width, 1.1);
  };
  const onNavPointerMove = (e: React.PointerEvent) => {
    const nav = navRef.current; const ind = indRef.current; const drag = dragRef.current;
    if (!nav || !ind || !drag) return;
    if (!drag.moved && Math.abs(e.clientX - drag.startX) < 6) return;
    if (!drag.moved) { drag.moved = true; setDragging(true); }
    const rect = nav.getBoundingClientRect();
    const navX = e.clientX - rect.left;
    const left = Math.max(4, Math.min(navX - drag.width / 2, rect.width - drag.width - 4));
    // 速度绑定形变：拖越快越拉长越扁（scaleY 1.10 → 0.80），停住靠衰减环收窄回鼓
    const now = performance.now();
    const instVel = (e.clientX - drag.lastX) / Math.max(1, now - drag.lastT);
    drag.vel = drag.vel * 0.55 + instVel * 0.45;
    drag.lastX = e.clientX; drag.lastT = now; drag.left = left;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const speed = reduced ? 0 : Math.abs(drag.vel);
    const stretch = Math.min(speed * 38, 48);
    indPosRef.current = { left, width: drag.width };
    ind.style.opacity = '1';
    applyInd(left, drag.width, 1.1 - Math.min(speed * 0.26, 0.3), stretch);
    cancelAnimationFrame(navDecayRaf.current);
    const decay = () => {
      const d = dragRef.current;
      if (!d || !d.moved) return;
      d.vel *= 0.8;
      if (Math.abs(d.vel) > 0.012) {
        const sp = Math.abs(d.vel);
        applyInd(d.left, d.width, 1.1 - Math.min(sp * 0.26, 0.3), Math.min(sp * 38, 48));
        navDecayRaf.current = requestAnimationFrame(decay);
      } else {
        d.vel = 0;
        applyInd(d.left, d.width, 1.1);
      }
    };
    navDecayRaf.current = requestAnimationFrame(decay);
    const near = nearestTab(navX);
    setDragOver((cur) => (cur === near ? cur : near)); // 不变不重渲染
  };
  const onNavPointerEnd = (e: React.PointerEvent) => {
    const nav = navRef.current; const drag = dragRef.current;
    dragRef.current = null;
    cancelAnimationFrame(navDecayRaf.current);
    if (!nav || !drag) return;
    if (drag.moved) {
      suppressClickRef.current = true;
      const rect = nav.getBoundingClientRect();
      setTab(nearestTab(e.clientX - rect.left));
      setSettleNonce((n) => n + 1); // 同 tab 松手也弹性吸附回位
    } else {
      setSettleNonce((n) => n + 1); // 轻点后鼓起态收回
    }
    setDragging(false);
    setDragOver(null);
  };

  const setLang = (l: Lang) => {
    setLangModule(l);
    setLangState(l);
  };
  const ctx = { lang, setLang, t };

  useEffect(() => { window.scrollTo(0, 0); }, [tab]);

  const loadSample = () => {
    try {
      const summary = store.importData(JSON.stringify(templateData));
      setMsg(t('msg.sampleLoaded', { n: summary.cardsAdded + summary.cardsUpdated }));
    } catch {
      setMsg(t('msg.sampleFailed'));
    }
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const summary = store.importData(await f.text());
      setMsg(
        t('msg.imported', {
          cards: summary.cardsAdded + summary.cardsUpdated,
          ca: summary.cardsAdded,
          cu: summary.cardsUpdated,
          uses: summary.usesAdded,
          ignored: summary.ignoredAdded,
        }),
      );
    } catch (e) {
      setMsg(t('msg.importFailed', { err: ioErrorEn(e instanceof Error ? e.message : String(e)) }));
    }
  };

  const clearAllData = () => {
    if (window.confirm(t('confirm.clear'))) {
      store.clearAll();
      setMsg(t('msg.cleared'));
    }
  };

  return (
    <LangContext.Provider value={ctx}>
      <div className="app">
        <div className="scroll-edge scroll-edge-top" aria-hidden="true" />
        <div className="scroll-edge scroll-edge-bottom" aria-hidden="true" />
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            void onFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <header className={`app-header ${headerCompact ? 'compact' : ''}`}>
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                {[4, 12, 20].map((cy) => [4, 12, 20].map((cx) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2.1" />))}
              </svg>
            </span>
            <h1>{t('app.title')}</h1>
            <span className="chapter-pill" key={tab}>{t(tab === 'settings' ? 'tab.settings' : TABS.find((x) => x.id === tab)!.labelKey)}</span>
          </div>
          <div className="header-actions">
            <button type="button" className="header-circle" aria-label={t('settings.theme')} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              {theme === 'dark' ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
              )}
            </button>
            <button type="button" className="header-circle" aria-label={t('tab.settings')} onClick={() => setTab('settings')}>
              <IconGear size={17} />
            </button>
          </div>
        </header>

        {msg ? (
          <div className={`toast island ${toastClosing ? 'closing' : ''}`} role="status">
            <span className="toast-icon" aria-hidden="true">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5l5 5L20 6.5" /></svg>
            </span>
            <span className="toast-text">{msg}</span>
            <button type="button" aria-label="×" onClick={closeToast}>
              ×
            </button>
          </div>
        ) : null}

        {store.state.cards.length === 0 && (
          <div className="welcome">
            <h2>{t('welcome.title')}</h2>
            <ol>
              <li>{t('welcome.li1')}</li>
              <li>{t('welcome.li2')}</li>
              <li>{t('welcome.li3')}</li>
            </ol>
            <p className="welcome-note">{t('welcome.note')}</p>
          </div>
        )}

        <main className="tab-body tab-enter" key={tab}>
          {tab === 'reimburse' && <ReimbursementsTab store={store} onGoToHoldings={() => setTab('holdings')} />}
          {tab === 'holdings' && <HoldingsTab store={store} />}
          {tab === 'transfers' && <TransfersTab />}
          {tab === 'earn' && <EarnTab store={store} />}
          {tab === 'settings' && (
            <SettingsTab
              theme={theme}
              onThemeChange={setTheme}
              onImportClick={() => fileRef.current?.click()}
              onLoadSample={loadSample}
              onExport={() => store.exportJson()}
              onClear={clearAllData}
            />
          )}
        </main>

        <footer className="app-footer">{tab === 'transfers' ? t('app.footer') : t('app.footerPlain')}</footer>

        <nav
          className={`bottom-nav ${dragging ? 'dragging' : ''}`}
          ref={navRef}
          onPointerDown={onNavPointerDown}
          onPointerMove={onNavPointerMove}
          onPointerUp={onNavPointerEnd}
          onPointerCancel={onNavPointerEnd}
          onClickCapture={(e) => {
            if (suppressClickRef.current) { suppressClickRef.current = false; e.preventDefault(); e.stopPropagation(); }
          }}
        >
          <span className="nav-indicator" ref={indRef} aria-hidden="true" />
          {TABS.map((tb) => (
            <button
              key={tb.id}
              type="button"
              className={`bottom-nav-item ${tab === tb.id ? 'active' : ''} ${dragOver === tb.id ? 'drag-over' : ''}`}
              onClick={() => setTab(tb.id)}
            >
              <tb.Icon size={20} />
              <span>{t(tb.labelKey)}</span>
            </button>
          ))}
        </nav>
      </div>
    </LangContext.Provider>
  );
}
