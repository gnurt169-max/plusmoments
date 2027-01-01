import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizePlainText, sanitizeSvgMarkup } from '../src/lib/security';
import { checkRateLimit } from '../src/lib/rate-limit';
import { getAdminSessionSecretKey } from '../src/lib/session-secret';
import {
  canAccessAdminPath,
  generateUsernameFromFullName,
  getRequiredScopeForAdminPath,
  hasModulePermission,
  isAdsCopilotOwner,
  isSuperAdminUser,
} from '../src/lib/rbac';

describe('Security Sanitization & Rate Limiting', () => {
  it('sanitizePlainText strips scripts, HTML tags, javascript URIs and event handlers', () => {
    const dirty =
      '<script>alert(1)</script><b>Xin chào</b> javascript:evil() onclick=steal() Dâu Rể';
    const clean = sanitizePlainText(dirty);
    assert.equal(clean.includes('<script'), false);
    assert.equal(clean.includes('<b>'), false);
    assert.equal(clean.toLowerCase().includes('javascript:'), false);
    assert.equal(clean.toLowerCase().includes('onclick='), false);
    assert.equal(clean.includes('Xin chào'), true);
    assert.equal(clean.includes('Dâu Rể'), true);
  });

  it('sanitizePlainText enforces maxLength and handles non-strings safely', () => {
    assert.equal(sanitizePlainText(null), '');
    assert.equal(sanitizePlainText(12345), '');
    assert.equal(sanitizePlainText('a'.repeat(50), 10), 'a'.repeat(10));
  });

  it('sanitizeSvgMarkup removes XSS vectors while preserving safe vector paths', () => {
    const maliciousSvg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" onload="alert('xss')">
        <script>fetch('https://evil.test')</script>
        <foreignObject><iframe src="javascript:alert(2)"></iframe></foreignObject>
        <a xlink:href="javascript:alert(3)"><path d="M10 10 H 90 V 90 H 10 Z" onclick="hack()" fill="#A68256"/></a>
      </svg>
    `;
    const safe = sanitizeSvgMarkup(maliciousSvg);
    assert.equal(safe.toLowerCase().includes('<script'), false);
    assert.equal(safe.toLowerCase().includes('<foreignobject'), false);
    assert.equal(safe.toLowerCase().includes('<iframe'), false);
    assert.equal(safe.toLowerCase().includes('onload='), false);
    assert.equal(safe.toLowerCase().includes('onclick='), false);
    assert.equal(safe.toLowerCase().includes('javascript:'), false);
    assert.equal(safe.includes('<path d="M10 10 H 90 V 90 H 10 Z"'), true);
    assert.equal(safe.includes('fill="#A68256"'), true);
  });

  it('checkRateLimit enforces window ceiling and isolates keys', () => {
    const keyA = `test-unit-a-${Date.now()}`;
    const keyB = `test-unit-b-${Date.now()}`;

    assert.equal(checkRateLimit(keyA, 2, 60_000).allowed, true);
    assert.equal(checkRateLimit(keyA, 2, 60_000).allowed, true);
    const blocked = checkRateLimit(keyA, 2, 60_000);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);
    assert.equal(blocked.resetInSeconds > 0, true);

    assert.equal(checkRateLimit(keyB, 2, 60_000).allowed, true);
  });
});

describe('Admin Session Secret Resolver', () => {
  it('uses SESSION_SECRET verbatim when configured and derives unique SHA-256 bytes otherwise', async () => {
    const saved = {
      SESSION_SECRET: process.env.SESSION_SECRET,
      JWT_SECRET: process.env.JWT_SECRET,
      AUTH_SECRET: process.env.AUTH_SECRET,
      NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET,
      DATABASE_URL: process.env.DATABASE_URL,
    };

    try {
      process.env.SESSION_SECRET = 'custom-test-session-secret-key';
      const explicitKey = await getAdminSessionSecretKey();
      assert.equal(
        new TextDecoder().decode(explicitKey),
        'custom-test-session-secret-key'
      );

      delete process.env.SESSION_SECRET;
      delete process.env.JWT_SECRET;
      delete process.env.AUTH_SECRET;
      delete process.env.NEXTAUTH_SECRET;
      process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/db_one';

      const derivedOneA = await getAdminSessionSecretKey();
      const derivedOneB = await getAdminSessionSecretKey();
      assert.equal(derivedOneA.length, 32);
      assert.deepEqual(derivedOneA, derivedOneB);

      process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/db_two';
      const derivedTwo = await getAdminSessionSecretKey();
      assert.notDeepEqual(derivedOneA, derivedTwo);
    } finally {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });
});

describe('Granular Admin RBAC', () => {
  const superAdmin = {
    username: 'trunglnm',
    email: 'trunglnm@plusmoments.vn',
    role: 'SUPER_ADMIN',
    permissions: [],
  };
  const masterAdmin = {
    username: 'admin',
    email: 'admin@plusmoments.vn',
    role: 'ADMIN',
    permissions: [],
  };
  const blogEditor = {
    username: 'anhttt',
    email: 'anhttt@plusmoments.vn',
    role: 'EDITOR',
    permissions: ['BLOG'],
  };

  it('distinguishes SUPER_ADMIN, ADMIN, and scoped EDITOR permissions', () => {
    assert.equal(isSuperAdminUser(superAdmin), true);
    assert.equal(isSuperAdminUser(masterAdmin), false);
    assert.equal(isAdsCopilotOwner(superAdmin), true);
    assert.equal(isAdsCopilotOwner(masterAdmin), false);

    assert.equal(hasModulePermission(superAdmin, 'SUPER_ADMIN_ONLY'), true);
    assert.equal(hasModulePermission(masterAdmin, 'SUPER_ADMIN_ONLY'), false);
    assert.equal(hasModulePermission(masterAdmin, 'ADMIN_ONLY'), true);
    assert.equal(hasModulePermission(blogEditor, 'BLOG'), true);
    assert.equal(hasModulePermission(blogEditor, 'PACKAGES'), false);
    assert.equal(hasModulePermission(blogEditor, 'ADMIN_ONLY'), false);
    assert.equal(hasModulePermission(blogEditor, 'SHARED'), true);
  });

  it('maps admin paths accurately and fails closed on unknown routes', () => {
    assert.equal(getRequiredScopeForAdminPath('/admin/settings/payment'), 'SUPER_ADMIN_ONLY');
    assert.equal(getRequiredScopeForAdminPath('/admin/ai-monitor'), 'SUPER_ADMIN_ONLY');
    assert.equal(getRequiredScopeForAdminPath('/admin/seo-index'), 'ADMIN_ONLY');
    assert.equal(getRequiredScopeForAdminPath('/admin/proofing'), 'ALBUMS');
    assert.equal(getRequiredScopeForAdminPath('/admin/testimonials'), 'HOMEPAGE');
    assert.equal(getRequiredScopeForAdminPath('/admin/unknown-future-page'), 'ADMIN_ONLY');

    assert.equal(canAccessAdminPath(blogEditor, '/admin/blog'), true);
    assert.equal(canAccessAdminPath(blogEditor, '/admin/comment-copilot'), true);
    assert.equal(canAccessAdminPath(blogEditor, '/admin/orders'), false);
    assert.equal(canAccessAdminPath(blogEditor, '/admin/settings'), false);
    assert.equal(canAccessAdminPath(masterAdmin, '/admin/settings/payment'), false);
    assert.equal(canAccessAdminPath(superAdmin, '/admin/settings/payment'), true);
  });

  it('generates Vietnamese corporate usernames consistently', () => {
    assert.equal(generateUsernameFromFullName('Lê Nguyễn Minh Trung'), 'trunglnm');
    assert.equal(generateUsernameFromFullName('Dương Thị Kim Oanh'), 'oanhdtk');
    assert.equal(generateUsernameFromFullName('Đỗ Minh Anh'), 'anhdm');
  });
});
