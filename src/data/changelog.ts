// 更新记录：倒序，版本号 + 日期 + 改动摘要（设置页 modal 展示）。
export type ChangelogEntry = { version: string; date: string; zh: string; en: string };

export const CHANGELOG: ChangelogEntry[] = [
  { version: 'v1.8.7', date: '2026-12-10', zh: '报销详情卡去掉收起箭头（点卡片收回）；眼睛/ⓘ 图标统一大小一行排完；已报销按钮永远沉底', en: 'No collapse arrow (tap card to close); unified small icons on one line; mark-used button pinned to bottom' },
  { version: 'v1.8.6', date: '2026-12-10', zh: '报销手风琴展开后去掉外层空框，只显示详情卡本身', en: 'Expanded reimbursement item drops the outer wrapper, detail card only' },
  { version: 'v1.8.5', date: '2026-12-10', zh: '报销：卡内只有一个报销项时默认展开，不做手风琴；右上角只留主题切换和设置，底栏移除设置 tab', en: 'Single item expanded by default; header keeps theme + settings only, settings removed from bottom nav' },
  { version: 'v1.8.4', date: '2026-12-10', zh: '报销改按每张卡分组横向手风琴：卡内每项报销一格，点开展开（银行用顶部下拉筛选）', en: 'Reimbursements grouped per card, items as horizontal accordion cells' },
  { version: 'v1.8.3', date: '2026-12-10', zh: '报销横向手风琴试版：同行所有报销项直接一排、每项一格，不再按卡分类（展开标所属卡名）', en: 'Trial: every reimbursement item is its own horizontal accordion cell, no per-card grouping' },
  { version: 'v1.8.2', date: '2026-12-10', zh: '报销页改横向手风琴：每行卡横向一格，点开展开、其他挤窄；设置页新增更新记录', en: 'Horizontal accordion on reimbursements; changelog in Settings' },
  { version: 'v1.8.1', date: '2026-12-10', zh: '报销页按银行分组手风琴（竖向，后被横向取代）', en: 'Bank-group accordion on reimbursements (vertical, later replaced)' },
  { version: 'v1.8.0', date: '2026-12-10', zh: '浅色/深色双主题：暖米拟物玻璃 + 深色空间玻璃，header 一键切换并记住选择', en: 'Light/dark themes with header toggle' },
  { version: 'v1.7.10', date: '2026-12-10', zh: '回退到 v1.7.5 样式（撤销水印与鲜艳光斑实验）', en: 'Rolled back to the v1.7.5 look' },
  { version: 'v1.7.6–1.7.9', date: '2026-12-10', zh: '银行 logo 背景水印实验，最终因质感不佳移除', en: 'Bank-logo watermark experiment, removed' },
  { version: 'v1.7.5', date: '2026-12-10', zh: '去掉展开卡标题与最佳行之间的残留空白', en: 'Removed leftover gap in expanded cards' },
  { version: 'v1.7.4', date: '2026-12-10', zh: '最佳/Q4 label 相邻，整行一行排完；孤悬 ⓘ 合并进最佳行', en: 'Labels grouped on one line; stray info icon merged' },
  { version: 'v1.7.3', date: '2026-12-10', zh: '展开删重复摘要行；银行只留图标；最佳+次选最多 3 行', en: 'No duplicate summary; icon-only banks; max 3 rows' },
  { version: 'v1.7.2', date: '2026-12-10', zh: '最佳行与次选同格式（多 Q4/最佳 label）；标题短名，英文+MCC 进 tooltip', en: 'Best row matches runner-up format; short titles, MCC in tooltip' },
  { version: 'v1.7.0', date: '2026-12-10', zh: '刷哪张/转分半宽卡手风琴：同行等高，展开 85%、另一张挤到 15%', en: 'Half-width accordion cards (85/15) on Earn/Transfers' },
  { version: 'v1.6.8–1.6.9', date: '2026-12-10', zh: '刷哪张/转分改半宽两列卡片，点开看详情', en: 'Half-width two-column cards' },
  { version: 'v1.6.7', date: '2026-12-10', zh: '顶部模糊调小、切 tab 回顶、展开动画统一', en: 'Softer top blur, scroll-to-top on tab switch' },
  { version: 'v1.6.4–1.6.6', date: '2026-12-10', zh: '功能页文案极简、设置页保留说明、滚动边缘渐进模糊', en: 'Minimal copy, scroll-edge blur' },
  { version: 'v1.6.3', date: '2026-12-10', zh: '设置入口换齿轮图标', en: 'Gear icon for Settings' },
  { version: 'v1.6.2', date: '2026-12-10', zh: '加 Service Worker 自动更新，桌面图标不再缓存旧版', en: 'Service worker auto-update' },
  { version: 'v1.6.1', date: '2026-12-10', zh: '玻璃质感升级：浓底图+颗粒、玻璃更透、header 简化', en: 'Richer glass texture, simpler header' },
  { version: 'v1.6.0', date: '2026-12-10', zh: '浅色玻璃拟态改版：奶油底+光晕+毛玻璃+胶囊底栏', en: 'Light glassmorphism redesign' },
  { version: 'v1.5.3', date: '2026-12-10', zh: '全站字号再降一档', en: 'Smaller type throughout' },
];
