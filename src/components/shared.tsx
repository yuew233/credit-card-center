// 共享小组件：银行徽章（官方 logo，本地打包；没有 logo 的银行回退为纯色文字徽章）、筛选 chips、表单行、说明 tooltip。

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../lib/i18n';

import chaseLogo from '../assets/banks/chase.svg';
import capitalOneLogo from '../assets/banks/capital-one.svg';
import amexLogo from '../assets/banks/amex.svg';
import citiLogo from '../assets/banks/citi.svg';
import barclaysLogo from '../assets/banks/barclays.svg';
import discoverLogo from '../assets/banks/discover.svg';
import boaLogo from '../assets/banks/bank-of-america.svg';
import robinhoodLogo from '../assets/banks/robinhood.svg';

// 官方 logo（Wikimedia Commons 公开文件，本地打包，不走外链）。
const BANK_LOGOS: Record<string, string> = {
  Chase: chaseLogo,
  'Capital One': capitalOneLogo,
  Amex: amexLogo,
  Citi: citiLogo,
  Barclays: barclaysLogo,
  Discover: discoverLogo,
  'Bank of America': boaLogo,
  Robinhood: robinhoodLogo,
};

export const BANK_COLORS: Record<string, string> = {
  Chase: '#0a2540',
  'Capital One': '#004977',
  Amex: '#2e77bc',
  Citi: '#056dae',
  Barclays: '#00a0d6',
  Discover: '#e07b00',
  'Bank of America': '#c41230',
  Robinhood: '#00a862',
  'Wells Fargo': '#d71e2b',
  Synchrony: '#6b4fa1',
  PayPal: '#003087',
  'U.S. Bank': '#0a4a8a',
  Elan: '#5b6470',
  Fidelity: '#2e7d32',
};

export function bankColor(bank: string): string {
  return BANK_COLORS[bank] ?? '#5b6470';
}

/** 银行分组顺序：已知银行按此排，其余银行按名字排在后面。 */
export const BANK_ORDER = ['Chase', 'Capital One', 'Amex', 'Citi', 'Barclays', 'Discover', 'Bank of America', 'Robinhood'];

export function bankOrderIndex(bank: string): number {
  const i = BANK_ORDER.indexOf(bank);
  return i === -1 ? BANK_ORDER.length : i;
}

/** 按银行分组排序：先按 BANK_ORDER，再按银行名字母顺序。 */
export function sortBanks(banks: string[]): string[] {
  return [...banks].sort((a, b) => {
    const d = bankOrderIndex(a) - bankOrderIndex(b);
    return d !== 0 ? d : a.localeCompare(b);
  });
}

export function BankBadge({ bank, size = 'sm' }: { bank: string; size?: 'sm' | 'xs' }) {
  if (!bank) return null;
  const logo = BANK_LOGOS[bank];
  if (logo) {
    return <img className={`bank-logo ${size === 'xs' ? 'xs' : ''}`} src={logo} alt={bank} title={bank} />;
  }
  return (
    <span
      className={`bank-badge ${size === 'xs' ? 'xs' : ''}`}
      style={{ background: bankColor(bank) }}
      title={bank}
    >
      {bank}
    </span>
  );
}

export function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button type="button" className={`chip ${active ? 'active' : ''}`} onClick={onClick}>
      {children}
    </button>
  );
}

export function Light({ color }: { color: 'green' | 'red' | 'gray' }) {
  return <span className={`light light-${color}`} title={color === 'green' ? t('holdings.statusEligible') : color === 'red' ? t('holdings.statusNotYet') : t('holdings.statusUnknown')} />;
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
    </label>
  );
}

// ---- 内联 SVG 线条图标（feather 风格，stroke 用 currentColor） ----
function Svg({ size = 18, children }: { size?: number; children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function IconEyeOff({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </Svg>
  );
}

export function IconTrash({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
    </Svg>
  );
}

export function IconPlus({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </Svg>
  );
}

export function IconPencil({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
    </Svg>
  );
}

export function IconReceipt({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </Svg>
  );
}

export function IconCard({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
      <line x1="1" y1="10" x2="23" y2="10" />
    </Svg>
  );
}

export function IconSwap({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <polyline points="17 1 21 5 17 9" />
      <path d="M3 11V9a4 4 0 0 1 4-4h14" />
      <polyline points="7 23 3 19 7 15" />
      <path d="M21 13v2a4 4 0 0 1-4 4H3" />
    </Svg>
  );
}

export function IconZap({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </Svg>
  );
}

export function IconGear({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </Svg>
  );
}

/** 是否偏好减少动效（v1.4.1 动画尊重系统设置）。 */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** 数字滚动（v1.4.1）：值变化时从旧值滚到新值，reduced-motion 时直接显示。 */
export function useCountUp(value: number, duration = 550): number {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = value;
    if (from === value || prefersReducedMotion()) {
      setDisplay(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return display;
}

// tooltip 单例（v1.4.1）：全 app 同一时间只开一个，打开新的自动关掉旧的。
let openTipId: string | null = null;
const tipListeners = new Set<() => void>();
function setOpenTip(id: string | null) {
  openTipId = id;
  tipListeners.forEach((fn) => fn());
}

/**
 * 说明 tooltip（v1.4.0）：即时性描述文字不再常驻页面，收进 ⓘ 点按弹层。
 * 弹层用 fixed 定位（按按钮位置计算），避免被卡片 overflow 裁剪；
 * 点按别处 / 滚动 / 再次点按关闭。手机点按触发，不依赖 hover。
 * v1.4.1：单例——同时只开一个。
 */
export function InfoTip({ text, label = t('common.info') }: { text: React.ReactNode; label?: string }) {
  const id = useId();
  const [pos, setPos] = useState<{ top: number; left: number; width: number; above: boolean } | null>(null);
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef(0);
  // v1.9.0 动效02 收回：文字先藏、边框再收，240ms 后卸载
  const requestClose = () => {
    if (closing) return;
    if (prefersReducedMotion()) { setPos(null); setOpenTip(null); return; }
    setClosing(true);
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => { setPos(null); setClosing(false); setOpenTip(null); }, 240);
  };
  const btnRef = useRef<HTMLButtonElement>(null);

  // 别的 tooltip 打开时关掉自己
  useEffect(() => {
    const onChange = () => {
      if (openTipId !== id) { setPos(null); setClosing(false); }
    };
    tipListeners.add(onChange);
    return () => {
      tipListeners.delete(onChange);
      if (openTipId === id) openTipId = null;
    };
  }, [id]);

  useEffect(() => {
    if (!pos) return;
    const close = () => { requestClose(); };
    document.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [pos, id]);

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (pos) {
      requestClose();
      return;
    }
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(280, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    const above = rect.bottom > window.innerHeight * 0.62;
    setPos({ top: above ? rect.top - 6 : rect.bottom + 6, left, width, above });
    setOpenTip(id);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`info-tip-btn ${pos ? 'active' : ''}`}
        aria-label={label}
        aria-expanded={!!pos}
        onClick={toggle}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="11" x2="12" y2="16" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
      </button>
      {pos
        ? createPortal(
            <div
              className={`info-pop ${pos.above ? 'above' : 'below'} ${closing ? 'closing' : ''}`}
              role="tooltip"
              style={{
                top: pos.top,
                left: pos.left,
                width: pos.width,
                ['--pop-ty' as string]: pos.above ? '-100%' : '0%',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {text}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/** 统一展开动画：高度过渡+渐入+高光扫过（CSS .expand-anim），reduced-motion 关闭。 */
export function Expand({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <div className={`expand-anim ${open ? 'open' : ''}`} aria-hidden={!open}>
      <div className="expand-anim-inner">{children}</div>
    </div>
  );
}

/**
 * v1.9.0 玻璃镜片分段控件（动效 03 相机滤镜 + 04 玻璃开关）：
 * 一块玻璃镜片罩住选中项；按住横拖镜片跟手、速度越快拉得越宽压得越扁，
 * 停住自动收窄，松手吸附最近一项并轻弹收圆（拖到半路可反悔，落点按镜片圆心算）。
 * 轻点直接弹过去。镜片内文字染芥末金（双层文字 + clip-path 裁切，
 * 拖到半个字保留金/原色分界），镜外保持原色。reduced-motion 时无形变、直接切换。
 */
export function GlassSegmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel?: string;
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLSpanElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [pressing, setPressing] = useState(false);
  const [settling, setSettling] = useState(false);
  const dragRef = useRef<{
    pointerId: number; startX: number; startCenter: number; center: number;
    lastX: number; lastT: number; vel: number; moved: boolean;
  } | null>(null);
  const decayRaf = useRef(0);
  const settleTimer = useRef(0);

  const geometry = () =>
    btnRefs.current.map((b) =>
      b ? { left: b.offsetLeft, width: b.offsetWidth, center: b.offsetLeft + b.offsetWidth / 2 } : { left: 0, width: 0, center: 0 },
    );

  // 镜片形变只写 transform + clip 变量（合成层，不触发重排）
  const applyLens = (center: number, width: number, vel: number, bulge: boolean) => {
    const root = rootRef.current; const lens = lensRef.current;
    if (!root || !lens || width <= 0) return;
    const reduced = prefersReducedMotion();
    const speed = reduced ? 0 : Math.abs(vel); // px/ms
    const stretch = Math.min(speed * 30, width * 0.5);
    const scaleY = reduced ? 1 : (bulge ? 1.16 : 1) - Math.min(speed * 0.22, 0.34);
    const left = center - (width + stretch) / 2;
    lens.style.transform = `translateX(${left}px) scaleX(${(width + stretch) / 100}) scaleY(${scaleY})`;
    root.style.setProperty('--gx', `${left - 3}px`);
    root.style.setProperty('--gw', `${width + stretch}px`);
  };

  const widthAt = (center: number) => {
    const g = geometry();
    if (g.length === 0) return 0;
    if (center <= g[0].center) return g[0].width;
    if (center >= g[g.length - 1].center) return g[g.length - 1].width;
    for (let i = 0; i < g.length - 1; i++) {
      if (center >= g[i].center && center <= g[i + 1].center) {
        const k = (center - g[i].center) / Math.max(1, g[i + 1].center - g[i].center);
        return g[i].width + (g[i + 1].width - g[i].width) * k;
      }
    }
    return g[0].width;
  };

  const place = (idx: number, animate: boolean) => {
    const g = geometry()[idx];
    if (!g || g.width <= 0) return;
    window.clearTimeout(settleTimer.current);
    if (animate && !prefersReducedMotion()) {
      setSettling(true);
      settleTimer.current = window.setTimeout(() => setSettling(false), 540);
    } else {
      setSettling(false);
    }
    applyLens(g.center, g.width, 0, false);
  };

  const selectedIdx = Math.max(0, options.findIndex((o) => o.value === value));

  // 值变化（点击/键盘/外部）→ 镜片弹过去；拖动中不抢（layout effect 防首帧镜片闪位）
  useLayoutEffect(() => {
    if (!dragRef.current) place(selectedIdx, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, options.map((o) => o.label).join('|')]);

  // 容器尺寸变化（旋转/语言切换改宽）→ 无动画贴合
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => { if (!dragRef.current) place(selectedIdx, false); });
    ro.observe(root);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIdx]);

  useEffect(() => () => {
    cancelAnimationFrame(decayRaf.current);
    window.clearTimeout(settleTimer.current);
  }, []);

  // 按住不动：速度衰减，镜片从拉伸态收窄回鼓起态
  const startDecay = () => {
    cancelAnimationFrame(decayRaf.current);
    const tick = () => {
      const drag = dragRef.current;
      if (!drag) return;
      drag.vel *= 0.8;
      if (Math.abs(drag.vel) > 0.01) {
        applyLens(drag.center, widthAt(drag.center), drag.vel, true);
        decayRaf.current = requestAnimationFrame(tick);
      } else {
        drag.vel = 0;
        applyLens(drag.center, widthAt(drag.center), 0, true);
      }
    };
    decayRaf.current = requestAnimationFrame(tick);
  };

  const nearestIdx = (center: number) => {
    const g = geometry();
    let best = 0; let bestDist = Infinity;
    g.forEach((item, i) => {
      const d = Math.abs(item.center - center);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    return best;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const root = rootRef.current;
    if (!root || e.button > 0) return;
    root.setPointerCapture(e.pointerId);
    const g = geometry()[selectedIdx];
    const center = g ? g.center : 0;
    dragRef.current = {
      pointerId: e.pointerId, startX: e.clientX, startCenter: center, center,
      lastX: e.clientX, lastT: performance.now(), vel: 0, moved: false,
    };
    setSettling(false);
    setPressing(true);
    applyLens(center, widthAt(center), 0, true); // 按住原地鼓起变透明（04）
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) < 4) return;
    drag.moved = true;
    const now = performance.now();
    const dt = Math.max(1, now - drag.lastT);
    const instVel = (e.clientX - drag.lastX) / dt;
    drag.vel = drag.vel * 0.55 + instVel * 0.45;
    drag.lastX = e.clientX; drag.lastT = now;
    const g = geometry();
    const min = g[0]?.center ?? 0;
    const max = g[g.length - 1]?.center ?? min;
    drag.center = Math.max(min, Math.min(max, drag.startCenter + dx));
    applyLens(drag.center, widthAt(drag.center), drag.vel, true);
    startDecay();
  };

  const endPointer = (e: React.PointerEvent, cancelled: boolean) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    dragRef.current = null;
    cancelAnimationFrame(decayRaf.current);
    setPressing(false);
    const root = rootRef.current;
    if (cancelled || !root) { place(selectedIdx, true); return; }
    let idx: number;
    if (!drag.moved) {
      // 轻点：落点所在项，镜片直接弹过去
      const rect = root.getBoundingClientRect();
      idx = nearestIdx(e.clientX - rect.left);
    } else {
      // 拖动松手：按镜片圆心 + 甩动投影吸附最近一项
      idx = nearestIdx(drag.center + drag.vel * 70);
    }
    place(idx, true);
    if (options[idx] && options[idx].value !== value) onChange(options[idx].value);
  };

  return (
    <div
      ref={rootRef}
      className={`glass-seg ${pressing ? 'pressing' : ''} ${settling ? 'settling' : ''} ${className}`}
      role="group"
      aria-label={ariaLabel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => endPointer(e, false)}
      onPointerCancel={(e) => endPointer(e, true)}
    >
      <span ref={lensRef} className="glass-seg-lens" aria-hidden="true" />
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => { btnRefs.current[i] = el; }}
          type="button"
          className={`glass-seg-btn ${o.value === value ? 'active' : ''}`}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
      <div className="glass-seg-gold" aria-hidden="true">
        {options.map((o) => <span key={o.value}>{o.label}</span>)}
      </div>
    </div>
  );
}

/**
 * v1.9.0 弹窗收回（动效 02）：先藏文字、边框再收，约 240ms 后真正卸载。
 * reduced-motion 时直接关。用法：const { closing, requestClose } = useGlassClose(() => setOpen(false));
 */
export function useGlassClose(close: () => void) {
  const [closing, setClosing] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const requestClose = () => {
    if (closing) return;
    if (prefersReducedMotion()) { close(); return; }
    setClosing(true);
    timer.current = window.setTimeout(() => { close(); setClosing(false); }, 240);
  };
  return { closing, requestClose };
}
