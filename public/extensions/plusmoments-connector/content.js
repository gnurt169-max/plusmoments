(function () {
  if (window.__pmRadarLoaded) return;
  window.__pmRadarLoaded = true;

  let radarEnabled = true;
  let capturedInTab = 0;
  let scanTimer = null;
  let mutationTimer = null;
  let sentKeysCache = new Set();

  function hashText(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
    }
    return String(h >>> 0);
  }

  function ensureBadge() {
    let badge = document.getElementById('pm-radar-live-badge');
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'pm-radar-live-badge';
      badge.style.cssText =
        'position:fixed;bottom:18px;right:18px;z-index:2147483640;display:flex;align-items:center;gap:8px;padding:8px 13px;border-radius:999px;background:rgba(28,25,23,0.92);color:#FAF7F2;border:1px solid rgba(166,130,86,0.55);font:500 11.5px/1.2 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.28);backdrop-filter:blur(8px);pointer-events:auto;cursor:default;transition:opacity 0.25s ease;';
      document.body.appendChild(badge);
    }
    const dotColor = radarEnabled ? '#10b981' : '#a8a29e';
    const label = radarEnabled
      ? `✦ PlusMoments Radar: Đang theo dõi real-time (Đã bắt ${capturedInTab} bài)`
      : '✦ PlusMoments Radar: Đang tạm dừng';
    badge.innerHTML = `<span style="width:7px;height:7px;border-radius:50%;background:${dotColor};display:inline-block;flex-shrink:0;"></span><span>${label}</span>`;
  }

  async function loadState() {
    try {
      const data = await chrome.storage.local.get(['radarEnabled', 'sentPostKeys']);
      radarEnabled = data.radarEnabled !== false;
      if (Array.isArray(data.sentPostKeys)) {
        sentKeysCache = new Set(data.sentPostKeys);
      }
      ensureBadge();
    } catch {
      ensureBadge();
    }
  }

  async function rememberSentKeys(newKeys) {
    for (const k of newKeys) sentKeysCache.add(k);
    const arr = Array.from(sentKeysCache).slice(-600);
    sentKeysCache = new Set(arr);
    try {
      await chrome.storage.local.set({ sentPostKeys: arr });
    } catch {}
  }

  function expandSeeMoreButtons(article) {
    try {
      const candidates = article.querySelectorAll('div[role="button"], span[role="button"]');
      for (const btn of candidates) {
        const txt = (btn.innerText || '').trim().toLowerCase();
        if (
          (txt === 'xem thêm' || txt === 'see more') &&
          !btn.dataset.pmExpanded
        ) {
          btn.dataset.pmExpanded = '1';
          btn.click();
        }
      }
    } catch {}
  }

  function getGroupName() {
    const h1 = document.querySelector('h1 a, h1');
    const fromH1 = h1 && h1.innerText ? h1.innerText.trim() : '';
    if (fromH1 && fromH1.length >= 2) return fromH1;
    return (
      document.title
        .replace(/^\(\d+\)\s*/, '')
        .replace(/\s*\|\s*Facebook.*$/i, '')
        .trim() || 'Facebook Group'
    );
  }

  function extractArticles() {
    const groupName = getGroupName();
    const groupUrl = window.location.href.split('?')[0];
    const articles = Array.from(document.querySelectorAll('[role="article"]'));
    const extracted = [];
    const localSeen = new Set();

    for (const article of articles) {
      if (extracted.length >= 15) break;

      expandSeeMoreButtons(article);

      const msgEl = article.querySelector(
        '[data-ad-preview="message"], [data-ad-comet-preview="message"]'
      );
      let postText = '';
      if (msgEl && msgEl.innerText) {
        postText = msgEl.innerText;
      } else {
        const autoDirs = Array.from(article.querySelectorAll('div[dir="auto"]'));
        postText = autoDirs
          .map((d) => (d.innerText || '').trim())
          .filter((s) => s.length >= 22)
          .slice(0, 4)
          .join(' ');
      }

      postText = (postText || '').replace(/\s+/g, ' ').trim();
      if (postText.length < 22) continue;

      const linkEl = article.querySelector(
        'a[href*="/posts/"], a[href*="/permalink/"], a[href*="story_fbid"]'
      );
      let postUrl = groupUrl;
      if (linkEl && linkEl.href) {
        try {
          const u = new URL(linkEl.href);
          postUrl = u.pathname.includes('story.php')
            ? linkEl.href
            : `${u.origin}${u.pathname}`;
        } catch {
          postUrl = linkEl.href.split('?')[0];
        }
      }

      const dedupKey =
        postUrl !== groupUrl
          ? `url:${postUrl}`
          : `txt:${hashText(postText.slice(0, 120).toLowerCase())}`;

      if (localSeen.has(dedupKey) || sentKeysCache.has(dedupKey)) continue;
      localSeen.add(dedupKey);

      const authorEl = article.querySelector('h2 strong, h3 strong, strong a, h2 a, h3 a');
      const authorName =
        (authorEl && authorEl.innerText ? authorEl.innerText : 'Thành viên Group').trim();

      extracted.push({
        dedupKey,
        groupName,
        groupUrl,
        authorName,
        postText: postText.slice(0, 1400),
        postUrl,
        capturedAt: new Date().toISOString(),
      });
    }

    return { groupName, groupUrl, posts: extracted };
  }

  async function scanAndDispatch(force = false) {
    if (!radarEnabled && !force) return { received: 0, saved: 0 };

    const { groupName, groupUrl, posts } = extractArticles();
    if (posts.length === 0) {
      ensureBadge();
      return { received: 0, saved: 0 };
    }

    const keys = posts.map((p) => p.dedupKey);
    const cleanPosts = posts.map(({ dedupKey, ...rest }) => rest);

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'INGEST_POSTS',
        groupName,
        groupUrl,
        posts: cleanPosts,
        mode: force ? 'MANUAL_SCAN' : 'REALTIME_OBSERVER',
      });

      if (response && response.success) {
        await rememberSentKeys(keys);
        capturedInTab += cleanPosts.length;
        ensureBadge();
        return response;
      }
    } catch {
      // Service worker may be waking up
    }
    return { received: 0, saved: 0 };
  }

  function scheduleMutationScan() {
    if (!radarEnabled) return;
    if (mutationTimer) clearTimeout(mutationTimer);
    mutationTimer = setTimeout(() => {
      scanAndDispatch(false);
    }, 1800);
  }

  // Listen for manual scan requests or toggle updates from popup/background
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === 'SCAN_NOW') {
      scanAndDispatch(true).then((res) => sendResponse(res));
      return true;
    }
    if (msg && msg.type === 'RADAR_STATE_CHANGED') {
      radarEnabled = msg.radarEnabled !== false;
      ensureBadge();
      sendResponse({ ok: true });
      return false;
    }
    return false;
  });

  // Boot observer + 10-second periodic sweep
  loadState().then(() => {
    setTimeout(() => scanAndDispatch(false), 2500);

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.addedNodes && m.addedNodes.length > 0) {
          scheduleMutationScan();
          break;
        }
      }
    });

    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }

    scanTimer = setInterval(() => {
      scanAndDispatch(false);
    }, 10000);
  });

  window.addEventListener('beforeunload', () => {
    if (scanTimer) clearInterval(scanTimer);
    if (mutationTimer) clearTimeout(mutationTimer);
  });
})();
