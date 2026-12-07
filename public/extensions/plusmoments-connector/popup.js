const DEFAULT_SERVER_URL = 'https://plusmoments.vn';

const statusBox = document.getElementById('statusBox');
const btnSyncCookie = document.getElementById('btnSyncCookie');
const btnCapturePosts = document.getElementById('btnCapturePosts');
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
  const stored = await chrome.storage.local.get(['serverUrl', 'syncToken']);
  const bundled = await loadBundledDefaultConfig();

  const serverUrl = normalizeServerUrl(stored.serverUrl || bundled.serverUrl || DEFAULT_SERVER_URL);
  const syncToken = (stored.syncToken || bundled.syncToken || '').trim();

  serverUrlInput.value = serverUrl;
  syncTokenInput.value = syncToken;

  return { serverUrl, syncToken };
}

btnToggleConfig.addEventListener('click', () => {
  const isOpen = configFields.classList.toggle('open');
  configArrow.textContent = isOpen ? '▴' : '▾';
});

btnSaveConfig.addEventListener('click', async () => {
  const serverUrl = normalizeServerUrl(serverUrlInput.value);
  const syncToken = syncTokenInput.value.trim();
  await chrome.storage.local.set({ serverUrl, syncToken });
  setStatus('✓ Đã lưu cấu hình kết nối PlusMoments.', 'success');
});

// Button 1: Read full Facebook cookies (including HttpOnly xs & c_user) and sync to PlusMoments
btnSyncCookie.addEventListener('click', async () => {
  btnSyncCookie.disabled = true;
  setStatus('Đang đọc trọn bộ Cookie phiên Facebook trên Chrome...', 'info');

  try {
    const { serverUrl, syncToken } = await getConfig();
    const cookies = await chrome.cookies.getAll({ domain: 'facebook.com' });

    if (!cookies || cookies.length === 0) {
      throw new Error(
        'Không tìm thấy phiên đăng nhập Facebook trên trình duyệt này. Hãy đăng nhập Facebook trước rồi bấm lại.'
      );
    }

    const cookieMap = new Map();
    for (const c of cookies) {
      if (c && c.name && typeof c.value === 'string') {
        cookieMap.set(c.name, c.value);
      }
    }

    if (!cookieMap.has('c_user') || !cookieMap.has('xs')) {
      throw new Error(
        'Chưa thấy cookie c_user hoặc xs. Vui lòng mở facebook.com và đăng nhập tài khoản phụ đã vào các Group cưới hỏi.'
      );
    }

    const cookieString = Array.from(cookieMap.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');

    const res = await fetch(`${serverUrl}/api/admin/comment-copilot/sync-cookie`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(syncToken ? { 'x-ingest-key': syncToken } : {}),
      },
      body: JSON.stringify({
        cookie: cookieString,
        syncToken: syncToken || undefined,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(
        data.error ||
          'Không thể đồng bộ Cookie. Hãy đăng nhập /admin trên PlusMoments hoặc dán Mã Đồng Bộ Nhanh trong phần Cấu hình.'
      );
    }

    setStatus(
      '✓ Đã đồng bộ phiên Facebook thành công! Quay lại web bấm Quét Group ngay.',
      'success'
    );
  } catch (err) {
    setStatus(err?.message || 'Lỗi khi đồng bộ Cookie Facebook.', 'error');
  } finally {
    btnSyncCookie.disabled = false;
  }
});

// Function injected into the active Facebook Group tab to scrape visible [role="article"] posts
function extractVisibleFacebookGroupPosts() {
  const gEl = document.querySelector('h1 a, h1');
  const groupName =
    (gEl && gEl.innerText
      ? gEl.innerText
      : document.title.replace(/\s*\|\s*Facebook.*$/i, '')
    ).trim() || 'Facebook Group';

  const articles = Array.from(document.querySelectorAll('[role="article"]'));
  const seen = new Set();
  const posts = [];

  for (const article of articles) {
    if (posts.length >= 15) break;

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
        .filter((s) => s.length >= 20)
        .slice(0, 4)
        .join(' ');
    }

    postText = (postText || '').replace(/\s+/g, ' ').trim();
    if (postText.length < 20) continue;

    const dedupKey = postText.slice(0, 70).toLowerCase();
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    const authorEl = article.querySelector('h2 strong, h3 strong, strong a, h2 a, h3 a');
    const authorName =
      (authorEl && authorEl.innerText ? authorEl.innerText : 'Thành viên Group').trim();

    const linkEl = article.querySelector(
      'a[href*="/posts/"], a[href*="/permalink/"], a[href*="story_fbid"]'
    );
    const postUrl =
      linkEl && linkEl.href ? linkEl.href.split('?')[0] : window.location.href;

    posts.push({
      authorName,
      postText: postText.slice(0, 1200),
      postUrl,
      groupName,
    });
  }

  return {
    groupName,
    groupUrl: window.location.href,
    posts,
  };
}

// Button 2: Capture all visible posts on the currently open Facebook Group tab
btnCapturePosts.addEventListener('click', async () => {
  btnCapturePosts.disabled = true;
  setStatus('Đang quét các bài viết hiển thị trên tab Group hiện tại...', 'info');

  try {
    const { serverUrl, syncToken } = await getConfig();
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab || !tab.id || !tab.url || !/facebook\.com/i.test(tab.url)) {
      throw new Error('Hãy mở một tab Facebook Group (facebook.com/groups/...) rồi bấm nút này.');
    }

    const injected = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: extractVisibleFacebookGroupPosts,
    });

    const payload = injected?.[0]?.result;
    if (!payload || !Array.isArray(payload.posts) || payload.posts.length === 0) {
      throw new Error(
        'Chưa thấy bài viết nào trên màn hình Group. Hãy cuộn xuống để Facebook tải bài viết rồi bấm lại!'
      );
    }

    setStatus(
      `⚡ Đang gửi ${payload.posts.length} bài viết từ "${payload.groupName}" về PlusMoments AI...`,
      'info'
    );

    const res = await fetch(`${serverUrl}/api/admin/comment-copilot/ingest-browser`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(syncToken ? { 'x-ingest-key': syncToken } : {}),
      },
      body: JSON.stringify({
        ingestKey: syncToken || undefined,
        groupName: payload.groupName,
        groupUrl: payload.groupUrl,
        posts: payload.posts,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(
        data.error ||
          'Không gửi được bài viết. Hãy kiểm tra lại Mã Đồng Bộ Nhanh hoặc đăng nhập /admin trên PlusMoments.'
      );
    }

    setStatus(
      data.message ||
        `✓ Đã gửi ${payload.posts.length} bài viết về PlusMoments AI thành công!`,
      'success'
    );
  } catch (err) {
    setStatus(err?.message || 'Lỗi khi bắt bài viết từ tab Facebook Group.', 'error');
  } finally {
    btnCapturePosts.disabled = false;
  }
});

// Initialize config on popup open
getConfig();
