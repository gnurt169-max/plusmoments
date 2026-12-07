const DEFAULT_SERVER_URL = 'https://plusmoments.vn';

const connPill = document.getElementById('connPill');
const connText = document.getElementById('connText');
const statSent = document.getElementById('statSent');
const statGroups = document.getElementById('statGroups');
const toggleRadar = document.getElementById('toggleRadar');
const btnScanNow = document.getElementById('btnScanNow');
const statusBox = document.getElementById('statusBox');
const logsList = document.getElementById('logsList');
const btnToggleConfig = document.getElementById('btnToggleConfig');
const configFields = document.getElementById('configFields');
const configArrow = document.getElementById('configArrow');
const serverUrlInput = document.getElementById('serverUrlInput');
const syncTokenInput = document.getElementById('syncTokenInput');
const btnSaveConfig = document.getElementById('btnSaveConfig');

function setStatus(message, type = 'info') {
  statusBox.textContent = message;
  statusBox.className = `status show ${type}`;
}

function formatShortTime(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

async function loadBundledDefaultConfig() {
  try {
    const url = chrome.runtime.getURL('default-config.json');
    const res = await fetch(url);
    if (!res.ok) return {};
    return await res.json();
  } catch {
    return {};
  }
}

async function renderPopupState() {
  const stored = await chrome.storage.local.get([
    'serverUrl',
    'syncToken',
    'radarEnabled',
    'connected',
    'monitoredSources',
    'todayDate',
    'todaySentCount',
    'recentLogs',
  ]);
  const bundled = await loadBundledDefaultConfig();

  const serverUrl = (stored.serverUrl || bundled.serverUrl || DEFAULT_SERVER_URL).trim();
  const syncToken = (stored.syncToken || bundled.syncToken || '').trim();
  serverUrlInput.value = serverUrl;
  syncTokenInput.value = syncToken;

  toggleRadar.checked = stored.radarEnabled !== false;

  const isConnected = Boolean(stored.connected);
  connPill.className = isConnected ? 'conn-pill ok' : 'conn-pill';
  connText.textContent = isConnected ? 'Đã kết nối' : 'Chưa đồng bộ';

  const today = new Date().toISOString().slice(0, 10);
  const sentToday = stored.todayDate === today ? Number(stored.todaySentCount || 0) : 0;
  statSent.textContent = String(sentToday);

  const sources = Array.isArray(stored.monitoredSources) ? stored.monitoredSources : [];
  statGroups.textContent = String(sources.length);

  const logs = Array.isArray(stored.recentLogs) ? stored.recentLogs : [];
  if (logs.length === 0) {
    logsList.className = 'empty-log';
    logsList.textContent =
      'Chưa có bài đăng nào được bắt. Mở một Facebook Group để Radar hoạt động ngay!';
  } else {
    logsList.className = '';
    logsList.innerHTML = logs
      .slice(0, 5)
      .map(
        (item) => `
        <div class="log-item">
          <div class="log-meta">
            <span>${escapeHtml(item.groupName || 'Facebook Group')}</span>
            <span>${formatShortTime(item.capturedAt)}</span>
          </div>
          <div class="log-text">${escapeHtml(item.snippet || '')}</div>
        </div>
      `
      )
      .join('');
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

toggleRadar.addEventListener('change', async () => {
  const enabled = toggleRadar.checked;
  await chrome.storage.local.set({ radarEnabled: enabled, autoRadarEnabled: enabled });
  const tabs = await chrome.tabs.query({ url: 'https://*.facebook.com/groups/*' });
  for (const t of tabs) {
    if (t.id) {
      chrome.tabs.sendMessage(t.id, { type: 'RADAR_STATE_CHANGED', radarEnabled: enabled }).catch(() => {});
    }
  }
  setStatus(
    enabled
      ? '✦ Đã bật Radar Real-Time Tự Động.'
      : 'Đã tạm dừng Radar Real-Time.',
    enabled ? 'success' : 'info'
  );
});

btnScanNow.addEventListener('click', async () => {
  btnScanNow.disabled = true;
  setStatus('⚡ Đang quét bài viết mới ngay bây giờ...', 'info');

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.id && tab.url && /facebook\.com\/groups\//i.test(tab.url)) {
      const res = await chrome.tabs.sendMessage(tab.id, { type: 'SCAN_NOW' }).catch(() => null);
      if (res && res.received > 0) {
        setStatus(
          res.message ||
            `✓ Đã gửi ${res.received} bài mới & lọc được ${res.saved || 0} bài tiềm năng về PlusMoments!`,
          'success'
        );
      } else {
        setStatus(
          '✓ Đã kiểm tra tab Group hiện tại — chưa có bài đăng mới nào ngoài các bài đã gửi.',
          'info'
        );
      }
    } else {
      await chrome.runtime.sendMessage({ type: 'SYNC_SOURCES_NOW' });
      await chrome.runtime.sendMessage({ type: 'RUN_BACKGROUND_SWEEP_NOW' });
      setStatus(
        '✦ Đã kích hoạt quét ngầm Group đang theo dõi trên Chrome! Các bài mới sẽ đổ về /admin/comment-copilot sau vài giây.',
        'success'
      );
    }
    await renderPopupState();
  } catch (err) {
    setStatus(err?.message || 'Lỗi khi quét bài đăng.', 'error');
  } finally {
    btnScanNow.disabled = false;
  }
});

btnToggleConfig.addEventListener('click', () => {
  const isOpen = configFields.classList.toggle('open');
  configArrow.textContent = isOpen ? '▴' : '▾';
});

btnSaveConfig.addEventListener('click', async () => {
  const serverUrl = (serverUrlInput.value || DEFAULT_SERVER_URL).trim().replace(/\/+$/, '');
  const syncToken = syncTokenInput.value.trim();
  await chrome.storage.local.set({ serverUrl, syncToken });
  const synced = await chrome.runtime.sendMessage({ type: 'SYNC_SOURCES_NOW' });
  await renderPopupState();
  setStatus(
    synced?.success
      ? `✓ Đã kết nối PlusMoments & đồng bộ ${(synced.sources || []).length} Group!`
      : 'Đã lưu cấu hình nhưng chưa kết nối được tới PlusMoments. Kiểm tra lại Mã Đồng Bộ.',
    synced?.success ? 'success' : 'error'
  );
});

// Boot popup: render cached state & trigger fresh source sync
renderPopupState().then(async () => {
  await chrome.runtime.sendMessage({ type: 'SYNC_SOURCES_NOW' }).catch(() => {});
  await renderPopupState();
});
