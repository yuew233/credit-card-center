// 设置 tab：语言切换 + 数据管理（导入备份 / 加载示例卡 / 导出备份 / 清空数据）+ 版本。

import { useState } from 'react';
import { t, useLang } from '../lib/i18n';
import { GlassSegmented, useGlassClose } from './shared';
import { CHANGELOG } from '../data/changelog';

export function SettingsTab({
  theme,
  onThemeChange,
  onImportClick,
  onLoadSample,
  onExport,
  onClear,
}: {
  theme: 'light' | 'dark';
  onThemeChange: (th: 'light' | 'dark') => void;
  onImportClick: () => void;
  onLoadSample: () => void;
  onExport: () => void;
  onClear: () => void;
}) {
  const { lang, setLang } = useLang();
  const [showChangelog, setShowChangelog] = useState(false);
  const changelogClose = useGlassClose(() => setShowChangelog(false));
  return (
    <div>
      <div className="settings-section">
        <div className="settings-head">{t('settings.language')}</div>
        <GlassSegmented
          ariaLabel="Language / 语言"
          value={lang}
          onChange={setLang}
          options={[{ value: 'zh', label: '中文' }, { value: 'en', label: 'English' }]}
        />
      </div>

      <div className="settings-section">
        <div className="settings-head">{t('settings.theme')}</div>
        <GlassSegmented
          ariaLabel={t('settings.theme')}
          value={theme}
          onChange={onThemeChange}
          options={[{ value: 'light', label: t('settings.themeLight') }, { value: 'dark', label: t('settings.themeDark') }]}
        />
      </div>

      <div className="settings-section">
        <div className="settings-head">{t('settings.data')}</div>
        <div className="data-btns">
          <button type="button" className="btn" onClick={onImportClick}>
            {t('btn.import')}
          </button>
          <button type="button" className="btn" onClick={onLoadSample}>
            {t('btn.sample')}
          </button>
          <button type="button" className="btn" onClick={onExport}>
            {t('btn.export')}
          </button>
          <button type="button" className="btn" onClick={onClear}>
            {t('btn.clear')}
          </button>
        </div>
        <p className="settings-note">{t('settings.localNote')}</p>
      </div>

      <div className="settings-section">
        <div className="settings-head">{t('settings.changelog')}</div>
        <button type="button" className="btn" onClick={() => setShowChangelog(true)}>
          {t('settings.changelogOpen')}
        </button>
      </div>

      <div className="app-version">{t('app.version')}</div>

      {showChangelog && (
        <div className={`modal-overlay ${changelogClose.closing ? 'closing' : ''}`} onClick={changelogClose.requestClose}>
          <div className="modal changelog-modal" role="dialog" aria-modal="true" aria-label={t('settings.changelog')} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <span>{t('settings.changelog')}</span>
              <button type="button" className="modal-close" aria-label={t('common.close')} onClick={changelogClose.requestClose}>✕</button>
            </div>
            <div className="changelog-list">
              {CHANGELOG.map((entry) => (
                <div key={entry.version} className="changelog-entry">
                  <div className="changelog-meta">
                    <span className="changelog-version">{entry.version}</span>
                    <span className="changelog-date">{entry.date}</span>
                  </div>
                  <p className="changelog-text">{lang === 'zh' ? entry.zh : entry.en}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
