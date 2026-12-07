(function () {
  if (window.__pmRadarLoaded) return;
  window.__pmRadarLoaded = true;

  let radarEnabled = true;
  let capturedInTab = 0;
  let scanTimer = null;
  let mutationTimer = null;
  let sentKeysCache = new Set();

  const COMMENT_ARIA_REGEX = /^(bình luận|comment|phản hồi|reply)/i;
  const POST_PERMALINK_REGEX = /\/groups\/[^/?#]+\/(?:posts|permalink)\/\d+|story_fbid=/i;
  const TRACKING_PARAMS = [
    '__cft__[0]',
    '__cft__',
    '__tn__',
    'comment_id',
    'reply_comment_id',
    'notif_id',
    'notif_t',
    'ref',
    'mibextid',
    'fbclid',
  ];

  function hashText(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
    }
    return String(h >>> 0);
  }

  function cleanPostUrl(rawHref) {
    if (!rawHref) return '';
    if (/\/messages\/|messenger\.com/i.test(rawHref)) return '';
    try {
      const u = new URL(rawHref, window.location.origin);
      // Reject comment links
      if (u.searchParams.has('comment_id') || u.searchParams.has('reply_comment_id')) {
        return '';
      }
      for (const p of TRACKING_PARAMS) {
        u.searchParams.delete(p);
      }
      // Also strip any __cft__[*] variants
      for (const key of Array.from(u.searchParams.keys())) {
        if (key.startsWith('__cft__') || key.startsWith('__tn__')) {
          u.searchParams.delete(key);
        }
      }
      if (u.pathname.includes('story.php')) {
        return u.toString();
      }
      return `${u.origin}${u.pathname.replace(/\/+$/, '')}`;
    } catch {
      return '';
    }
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

  function getMainFeedContainer() {
    return (
      document.querySelector('div[role="main"] div[role="feed"]') ||
      document.querySelector('div[role="feed"]')
    );
  }

  function isTopLevelGroupPost(el) {
    if (!el) return false;
    // Exclude nested comments/replies (any [role="article"] inside another [role="article"])
    if (el.parentElement && el.parentElement.closest('[role="article"]') !== null) {
      return false;
    }
    // Exclude Messenger chat popups, modal dialogs, and right sidebars
    if (
      el.closest('[role="dialog"]') !== null ||
      el.closest('[data-pagelet="ChatTab"]') !== null ||
      el.closest('[role="complementary"]') !== null ||
      el.closest('[aria-label*="Messenger" i]') !== null
    ) {
      return false;
    }
    // Exclude any comment/reply aria-label
    const aria = (el.getAttribute('aria-label') || '').trim();
    if (aria && COMMENT_ARIA_REGEX.test(aria)) {
      return false;
    }
    return true;
  }

  function findActionBarNode(postEl) {
    const buttons = postEl.querySelectorAll('div[role="button"], span[role="button"]');
    for (const btn of buttons) {
      if (btn.closest('[role="article"]') !== postEl) continue;
      const label = (btn.getAttribute('aria-label') || btn.innerText || '').trim().toLowerCase();
      if (
        label === 'thích' ||
        label === 'like' ||
        label === 'bình luận' ||
        label === 'comment' ||
        label === 'chia sẻ' ||
        label === 'share'
      ) {
        return btn;
      }
    }
    return null;
  }

  function expandSeeMoreInPostBody(postEl, actionBarNode) {
    try {
      const candidates = postEl.querySelectorAll('div[role="button"], span[role="button"]');
      for (const btn of candidates) {
        // Must belong directly to top-level postEl (NOT inside nested comment article)
        if (btn.closest('[role="article"]') !== postEl) continue;
        // Must appear before the Like/Comment/Share action bar if present
        if (
          actionBarNode &&
          !(btn.compareDocumentPosition(actionBarNode) & Node.DOCUMENT_POSITION_FOLLOWING)
        ) {
          continue;
        }
        const txt = (btn.innerText || '').trim().toLowerCase();
        if ((txt === 'xem thêm' || txt === 'see more') && !btn.dataset.pmExpanded) {
          btn.dataset.pmExpanded = '1';
          btn.click();
        }
      }
    } catch {}
  }

  function extractPostPermalink(postEl, fallbackGroupUrl) {
    const links = postEl.querySelectorAll('a[href]');
    for (const a of links) {
      if (a.closest('[role="article"]') !== postEl) continue;
      const href = a.href || '';
      if (!POST_PERMALINK_REGEX.test(href)) continue;
      if (/comment_id=|reply_comment_id=/i.test(href)) continue;
      const cleaned = cleanPostUrl(href);
      if (cleaned) return cleaned;
    }
    return fallbackGroupUrl;
  }

  function extractPostAuthor(postEl) {
    const selectors = ['h2 a', 'h3 a', 'strong a', 'h2 strong', 'h3 strong'];
    for (const sel of selectors) {
      const el = postEl.querySelector(sel);
      if (el && el.closest('[role="article"]') === postEl) {
        const name = (el.innerText || '').trim();
        if (name && name.length >= 2 && name.length <= 80) {
          return name;
        }
      }
    }
    return 'Thành viên Group';
  }

  function extractPostBodyText(postEl, actionBarNode) {
    // 1. Primary Facebook message container
    const msgEl = postEl.querySelector(
      '[data-ad-preview="message"], [data-ad-comet-preview="message"]'
    );
    if (msgEl && msgEl.closest('[role="article"]') === postEl && msgEl.innerText) {
      return msgEl.innerText.replace(/\s+/g, ' ').trim();
    }

    // 2. Fallback: top-level div[dir="auto"] nodes strictly BEFORE the Like/Comment/Share bar
    const autoDirs = Array.from(postEl.querySelectorAll('div[dir="auto"]'));
    const parts = [];
    for (const d of autoDirs) {
      if (d.closest('[role="article"]') !== postEl) continue;
      if (d.closest('[role="textbox"], [contenteditable="true"], form')) continue;
      if (
        actionBarNode &&
        !(d.compareDocumentPosition(actionBarNode) & Node.DOCUMENT_POSITION_FOLLOWING)
      ) {
        continue;
      }
      const txt = (d.innerText || '').replace(/\s+/g, ' ').trim();
      if (txt.length >= 18) {
        parts.push(txt);
      }
      if (parts.length >= 4) break;
    }
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }

  function getGroupName() {
    const mainH1 = document.querySelector('div[role="main"] h1 a, div[role="main"] h1, h1 a, h1');
    const fromH1 = mainH1 && mainH1.innerText ? mainH1.innerText.trim() : '';
    if (fromH1 && fromH1.length >= 2) return fromH1;
    return (
      document.title
        .replace(/^\(\d+\)\s*/, '')
        .replace(/\s*\|\s*Facebook.*$/i, '')
        .trim() || 'Facebook Group'
    );
  }

  function extractTopLevelGroupPosts() {
    const groupName = getGroupName();
    const groupUrl = cleanPostUrl(window.location.href) || window.location.href.split('?')[0];

    // CRITICAL: Only scan inside the main Group Feed container — NEVER scan document.body!
    const feedContainer = getMainFeedContainer();
    if (!feedContainer) {
      return { groupName, groupUrl, posts: [] };
    }

    const candidates = Array.from(feedContainer.querySelectorAll('[role="article"]'));
    const extracted = [];
    const localSeen = new Set();

    for (const postEl of candidates) {
      if (extracted.length >= 15) break;
      if (!isTopLevelGroupPost(postEl)) continue;

      const actionBarNode = findActionBarNode(postEl);
      expandSeeMoreInPostBody(postEl, actionBarNode);

      const postText = extractPostBodyText(postEl, actionBarNode);
      if (!postText || postText.length < 20) continue;
      if (postText.toLowerCase() === groupName.toLowerCase()) continue;

      const postUrl = extractPostPermalink(postEl, groupUrl);
      if (!postUrl || /\/messages\/|messenger\.com/i.test(postUrl)) continue;

      const dedupKey =
        postUrl !== groupUrl
          ? `url:${postUrl}`
          : `txt:${hashText(postText.slice(0, 120).toLowerCase())}`;

      if (localSeen.has(dedupKey) || sentKeysCache.has(dedupKey)) continue;
      localSeen.add(dedupKey);

      const authorName = extractPostAuthor(postEl);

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

    const { groupName, groupUrl, posts } = extractTopLevelGroupPosts();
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

  // Boot observer scoped to main Feed container + 10-second periodic sweep
  let activeObserver = null;
  let observedFeedNode = null;

  function attachFeedObserver() {
    const feed = getMainFeedContainer();
    if (!feed || feed === observedFeedNode) return;
    if (activeObserver) activeObserver.disconnect();
    observedFeedNode = feed;
    activeObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.addedNodes && m.addedNodes.length > 0) {
          scheduleMutationScan();
          break;
        }
      }
    });
    activeObserver.observe(feed, { childList: true, subtree: true });
  }

  loadState().then(() => {
    setTimeout(() => {
      attachFeedObserver();
      scanAndDispatch(false);
    }, 2500);

    scanTimer = setInterval(() => {
      attachFeedObserver();
      scanAndDispatch(false);
    }, 10000);
  });

  window.addEventListener('beforeunload', () => {
    if (scanTimer) clearInterval(scanTimer);
    if (activeObserver) activeObserver.disconnect();
  });
})();
