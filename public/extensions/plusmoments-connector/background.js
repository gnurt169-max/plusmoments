const DEFAULT_SERVER_URL = 'https://plusmoments.vn';
const ALARM_SYNC_SOURCES = 'pm_sync_sources';
const ALARM_AUTO_RADAR = 'pm_auto_radar';

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function normalizeServerUrl(raw) {
  const cleaned = (raw || DEFAULT_SERVER_URL).trim().replace(/\/+$/, '');
  return /^https?:\/\//i.test(cleaned) ? cleaned : DEFAULT_SERVER_URL;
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

async function getConfig() {
  const stored = await chrome.storage.local.get([
    'serverUrl',
    'syncToken',
    'radarEnabled',
    'autoRadarEnabled',
  ]);
  const bundled = await loadBundledDefaultConfig();

  return {
    serverUrl: normalizeServerUrl(stored.serverUrl || bundled.serverUrl || DEFAULT_SERVER_URL),
    syncToken: (stored.syncToken || bundled.syncToken || '').trim(),
    radarEnabled: stored.radarEnabled !== false,
    autoRadarEnabled: stored.autoRadarEnabled !== false,
  };
}

async function syncMonitoredSources() {
  const { serverUrl, syncToken } = await getConfig();
  try {
    const res = await fetch(`${serverUrl}/api/admin/comment-copilot/sources`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        ...(syncToken ? { 'x-ingest-key': syncToken } : {}),
      },
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data && data.success) {
      await chrome.storage.local.set({
        monitoredSources: Array.isArray(data.sources) ? data.sources : [],
        connected: true,
        lastSyncAt: new Date().toISOString(),
        lastError: null,
      });
      return { success: true, sources: data.sources || [] };
    }
    await chrome.storage.local.set({
      connected: false,
      lastError: data?.error || 'Chưa kết nối được với máy chủ PlusMoments.',
    });
    return { success: false, sources: [] };
  } catch (err) {
    await chrome.storage.local.set({
      connected: false,
      lastError: err?.message || 'Lỗi kết nối mạng tới PlusMoments.',
    });
    return { success: false, sources: [] };
  }
}

async function forwardPostsToPlusMoments({ posts, groupName, groupUrl, mode }) {
  if (!Array.isArray(posts) || posts.length === 0) {
    return { success: true, received: 0, saved: 0 };
  }

  const { serverUrl, syncToken } = await getConfig();
  try {
    const res = await fetch(`${serverUrl}/api/admin/comment-copilot/ingest-realtime`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(syncToken ? { 'x-ingest-key': syncToken } : {}),
      },
      body: JSON.stringify({
        ingestKey: syncToken || undefined,
        posts,
        sourceInfo: {
          extensionVersion: '2.0.0',
          mode: mode || 'REALTIME_OBSERVER',
          groupName: groupName || posts[0]?.groupName || 'Facebook Group',
          groupUrl: groupUrl || posts[0]?.groupUrl || '',
          sentAt: new Date().toISOString(),
        },
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      await chrome.storage.local.set({
        lastError: data.error || 'Không gửi được bài đăng về PlusMoments.',
      });
      return { success: false, error: data.error || 'Lỗi gửi dữ liệu.' };
    }

    const received = Number(data.received ?? posts.length);
    const saved = Number(data.saved ?? 0);

    // Update daily stats & recent 5 captured posts log
    const stats = await chrome.storage.local.get([
      'todayDate',
      'todaySentCount',
      'todaySavedCount',
      'recentLogs',
    ]);
    const today = todayKey();
    const prevSent = stats.todayDate === today ? Number(stats.todaySentCount || 0) : 0;
    const prevSaved = stats.todayDate === today ? Number(stats.todaySavedCount || 0) : 0;
    const prevLogs = Array.isArray(stats.recentLogs) ? stats.recentLogs : [];

    const newEntries = posts.slice(0, 5).map((p) => ({
      groupName: p.groupName || groupName || 'Facebook Group',
      authorName: p.authorName || 'Thành viên Group',
      snippet: String(p.postText || '').slice(0, 110),
      postUrl: p.postUrl || groupUrl || '',
      capturedAt: p.capturedAt || new Date().toISOString(),
      savedLead: saved > 0,
    }));

    const mergedLogs = [...newEntries, ...prevLogs].slice(0, 5);

    await chrome.storage.local.set({
      connected: true,
      lastSyncAt: new Date().toISOString(),
      lastError: null,
      todayDate: today,
      todaySentCount: prevSent + received,
      todaySavedCount: prevSaved + saved,
      recentLogs: mergedLogs,
    });

    if (saved > 0 && chrome.notifications) {
      try {
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
          title: '✦ PlusMoments Radar: Phát hiện khách tiềm năng!',
          message: `Vừa tìm thấy ${saved} bài đăng mới tại ${groupName || 'Facebook Group'} và đẩy về /admin/comment-copilot.`,
        });
      } catch {}
    }

    return {
      success: true,
      received,
      saved,
      message: data.message,
    };
  } catch (err) {
    return { success: false, error: err?.message || 'Lỗi mạng khi gửi bài.' };
  }
}

async function runBackgroundRadarSweep() {
  const { radarEnabled, autoRadarEnabled } = await getConfig();
  if (!radarEnabled || !autoRadarEnabled) return;

  const stored = await chrome.storage.local.get(['monitoredSources', 'radarCursor']);
  let sources = Array.isArray(stored.monitoredSources) ? stored.monitoredSources : [];
  if (sources.length === 0) {
    const synced = await syncMonitoredSources();
    sources = synced.sources || [];
  }
  if (sources.length === 0) return;

  const cursor = Number(stored.radarCursor || 0) % sources.length;
  const target = sources[cursor];
  await chrome.storage.local.set({ radarCursor: (cursor + 1) % sources.length });

  if (!target || !target.pageUrl) return;

  try {
    // 1. If user already has a Facebook tab open for this Group, trigger SCAN_NOW directly
    const tabs = await chrome.tabs.query({ url: 'https://*.facebook.com/groups/*' });
    const targetSlug = target.pageUrl.replace(/\/+$/, '').split('/').pop() || '';
    const existingTab = tabs.find(
      (t) => t.id && t.url && (t.url.includes(target.pageUrl) || (targetSlug && t.url.includes(targetSlug)))
    );

    if (existingTab && existingTab.id) {
      chrome.tabs.sendMessage(existingTab.id, { type: 'SCAN_NOW' }).catch(() => {});
      return;
    }

    // 2. Otherwise open a single inactive background tab briefly so content.js scrapes with real Chrome session & IP
    const bgTab = await chrome.tabs.create({ url: target.pageUrl, active: false });
    if (!bgTab || !bgTab.id) return;

    setTimeout(() => {
      if (bgTab.id) {
        chrome.tabs.sendMessage(bgTab.id, { type: 'SCAN_NOW' }).catch(() => {});
      }
    }, 6000);

    setTimeout(() => {
      if (bgTab.id) {
        chrome.tabs.remove(bgTab.id).catch(() => {});
      }
    }, 11000);
  } catch {}
}

function setupAlarms() {
  chrome.alarms.create(ALARM_SYNC_SOURCES, { periodInMinutes: 2 });
  chrome.alarms.create(ALARM_AUTO_RADAR, { periodInMinutes: 3 });
}

chrome.runtime.onInstalled.addListener(() => {
  setupAlarms();
  syncMonitoredSources();
});

chrome.runtime.onStartup.addListener(() => {
  setupAlarms();
  syncMonitoredSources();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_SYNC_SOURCES) {
    syncMonitoredSources();
  } else if (alarm.name === ALARM_AUTO_RADAR) {
    runBackgroundRadarSweep();
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || !msg.type) return false;

  if (msg.type === 'INGEST_POSTS') {
    forwardPostsToPlusMoments({
      posts: msg.posts || [],
      groupName: msg.groupName,
      groupUrl: msg.groupUrl,
      mode: msg.mode,
    }).then((result) => sendResponse(result));
    return true;
  }

  if (msg.type === 'SYNC_SOURCES_NOW') {
    syncMonitoredSources().then((result) => sendResponse(result));
    return true;
  }

  if (msg.type === 'RUN_BACKGROUND_SWEEP_NOW') {
    runBackgroundRadarSweep().then(() => sendResponse({ success: true }));
    return true;
  }

  return false;
});
