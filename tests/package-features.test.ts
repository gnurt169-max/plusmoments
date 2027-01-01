import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  collectUniqueDeliverables,
  isBenefitUpgraded,
  selectTierCardHighlights,
} from '../src/lib/package-features';

describe('Progressive Value Inheritance across Package Tiers', () => {
  const classic = {
    highlightPoints: [
      '1 máy chụp truyền thống',
      '1 máy quay truyền thống',
      'Tặng album 100 ảnh 13 x 18cm',
      'Hậu kì cơ bản tất cả ảnh và phim truyền thống',
    ],
  };

  const basic = {
    highlightPoints: [
      '1 máy chụp phóng sự',
      'Hỗ trợ phụ kiện chụp ảnh',
      'Tặng photobook 100 ảnh thiết kế riêng',
    ],
    inclusions: [
      '1 máy chụp truyền thống',
      '1 máy chụp phóng sự',
      'Hỗ trợ phụ kiện chụp ảnh',
      'Tặng photobook 100 ảnh thiết kế riêng',
      'Hậu kì cơ bản tất cả ảnh và phim truyền thống',
    ],
  };

  const deluxe = {
    highlightPoints: [
      '1 máy quay truyền thống',
      'Hậu kì toàn bộ ảnh, về phim cưới khách hàng được quyền chọn âm thanh',
      '1 máy quay phim phóng sự cưới điện ảnh 4K',
    ],
    inclusions: [
      '1 máy chụp truyền thống',
      '1 máy chụp phóng sự',
      '1 máy quay truyền thống',
      '1 máy quay phim phóng sự cưới điện ảnh 4K',
      'Hậu kì toàn bộ ảnh, về phim cưới khách hàng được quyền chọn âm thanh',
    ],
  };

  it('prevents DELUXE from falsely listing CLASSIC perks as new upgrades when compared cumulatively', () => {
    const classicItems = collectUniqueDeliverables(classic);
    const basicItems = collectUniqueDeliverables(basic);
    const deluxeItems = collectUniqueDeliverables(deluxe);
    const cumulativeBeforeDeluxe = [...classicItems, ...basicItems];

    assert.equal(
      isBenefitUpgraded('1 máy quay truyền thống', cumulativeBeforeDeluxe),
      false
    );
    assert.equal(
      isBenefitUpgraded('1 máy quay phim phóng sự cưới điện ảnh 4K', cumulativeBeforeDeluxe),
      true
    );

    const diff = selectTierCardHighlights(deluxeItems, cumulativeBeforeDeluxe, 3);
    assert.equal(diff.highlightItems.includes('1 máy quay truyền thống'), false);
    assert.equal(
      diff.highlightItems.includes('1 máy quay phim phóng sự cưới điện ảnh 4K'),
      true
    );
    assert.equal(diff.hasMoreToExpand, true);
  });

  it('keeps Tier 01 CLASSIC core deliverables intact without inheritance filtering', () => {
    const classicItems = collectUniqueDeliverables(classic);
    const res = selectTierCardHighlights(classicItems, [], 3);
    assert.equal(res.highlightItems.length, 4);
    assert.equal(res.hasMoreToExpand, false);
  });
});
