import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateFacebookCaptionQuality,
  evaluateFirstCommentQuality,
  extractFacebookCaptionBody,
} from '../src/lib/facebook-editorial-engine';
import { toVietnameseCamelHashtag } from '../src/lib/social-autopilot';

describe('Facebook Caption Quality Critic', () => {
  it('rejects robotic essay prose, spelled-out numbers, hallucinated Cao Thắng address, and bot closings', () => {
    const roboticPost = `Sáu rưỡi sáng tại căn nhà phố hẻm Cao Thắng, tia nắng đầu ngày rọi xuyên qua lớp rèm voan mỏng manh chiếu thẳng vào bàn thờ gia tiên đỏ rực sắc nhung. Đứng từ góc máy tiêu cự ba mươi lăm milimét, từng mét vuông diện tích phòng khách chật hẹp bỗng trở thành bài toán thú vị về cách sắp xếp bố cục cho người thợ bấm máy.

Khi khoảng cách từ bàn thờ đến hàng ghế sofa chưa đầy hai mét rưỡi, việc kiểm soát ánh sáng từ đèn hắt studio kết hợp cùng ánh sáng tự nhiên bên ngoài đóng vai trò quyết định để khung hình không bị gắt sáng hay ngột ngạt.

Một vài điều chỉnh nhỏ về khoảng cách mâm quả và vị trí đứng hành lễ sẽ giúp bộ ảnh phóng sự cưới của hai bạn giữ trọn vẹn sự trang nghiêm mà vẫn thoáng đãng, dễ chịu.

Các bạn thường ưu tiên chọn phong cách trang trí gia tiên theo gam màu truyền thống hay hiện đại?

PlusMoments — Wedding Pictures & Films
32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh • Zalo/Hotline: 0901577993
#PlusMoments #PhongSuCuoi #ChupAnhCuoiTPHCM #LeGiaTien`;

    const report = evaluateFacebookCaptionQuality(roboticPost);
    assert.equal(report.passed, false);
    assert.equal(report.score < 50, true);
    assert.equal(report.issues.some((i) => i.includes('Dòng 1 quá dài')), true);
    assert.equal(report.issues.some((i) => i.includes('milimét')), true);
    assert.equal(report.issues.some((i) => i.includes('Cao Thắng')), true);
    assert.equal(report.issues.some((i) => i.includes('đóng vai trò quyết định')), true);
    assert.equal(report.issues.some((i) => i.includes('một vài điều chỉnh nhỏ')), true);
    assert.equal(report.issues.some((i) => i.includes('gam màu truyền thống hay hiện đại')), true);
  });

  it('passes a crisp 3-second hook, actionable tips, natural numbers, and clean brand footer', () => {
    const strongPost = `Nhà phố phòng khách ngang 3.5m làm lễ gia tiên — xếp sao để ảnh lên vẫn thoáng và sáng mặt?

Sáng rước dâu nhà Thu & Nhân, phòng khách nhỏ nhưng hai bên họ hàng đông vui từ 6h30. Nhờ chỉnh nhanh 3 chi tiết nhỏ trước giờ làm lễ, loạt ảnh phóng sự vẫn giữ trọn ánh sáng tự nhiên:

— Chừa khoảng trống khoảng 1.2m trước bàn gia tiên để cô dâu chú rể bước lên dâng trà không bị che mặt.
— Đặt mâm quả lệch nhẹ sang hai bên thay vì xếp thành bức tường chắn hết ánh sáng từ cửa chính.
— Giữ tường nền phía sau gọn gàng, hạn chế treo quá nhiều vật dụng dễ rối hậu cảnh khi chụp góc rộng.

Nhà hai bạn dự định làm lễ gia tiên tại nhà phố hay sảnh tiệc? Lưu lại để chuẩn bị trước cho nhẹ đầu nhé.

PlusMoments — Wedding Pictures & Films
32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh • Zalo/Hotline: 0901 577 993
#PlusMoments #PhongSuCuoi #LeGiaTien #ChupAnhCuoiTPHCM`;

    // Verify studio address in footer does NOT trigger false-positive hallucination
    const bodyOnly = extractFacebookCaptionBody(strongPost);
    assert.equal(bodyOnly.includes('Cao Thắng'), false);

    const report = evaluateFacebookCaptionQuality(strongPost);
    assert.deepEqual(report.issues, []);
    assert.equal(report.passed, true);
    assert.equal(report.score, 100);
  });

  it('rejects captions containing URLs or banned cliché opening prefixes', () => {
    const linkyPost = `Nhiều cặp đôi hay lo lắng về ánh sáng ngày cưới.

Xem ngay hướng dẫn chi tiết tại https://plusmoments.vn/blog/test để chuẩn bị thật tốt cho buổi lễ gia tiên ấm áp cùng hai bên gia đình và bạn bè thân thiết trong sáng rước dâu đầy niềm vui nhé.

Hai bạn cưới tháng mấy?`;

    const report = evaluateFacebookCaptionQuality(linkyPost);
    assert.equal(report.passed, false);
    assert.equal(report.issues.some((i) => i.includes('nhiều cặp đôi')), true);
    assert.equal(report.issues.some((i) => i.includes('Zero-Link')), true);
  });
});

describe('Facebook First Comment Quality Critic', () => {
  it('rejects bureaucratic robotic first comments', () => {
    const badComment =
      'Không gian nhà phố đô thị luôn đòi hỏi sự tinh tế trong việc bố trí góc máy để giữ trọn vẹn cảm xúc tự nhiên của ngày lễ gia tiên. Mời bạn ghé xem trọn vẹn kinh nghiệm tối ưu hóa không gian phòng khách nhỏ hẹp để sở hữu những khung hình phóng sự cưới chuẩn mực.';
    const check = evaluateFirstCommentQuality(badComment);
    assert.equal(check.passed, false);
    assert.equal(check.issues.length >= 2, true);
  });

  it('passes warm conversational first comments with a real click reason', () => {
    const goodComment =
      'Trong bài bên dưới tụi mình có ghi chi tiết 5 lỗi xếp bàn gia tiên nhà phố hay làm tối mặt dâu rể nhất kèm cách chỉnh nhanh trong 10 phút, mấy bạn sắp cưới lưu lại đọc trước cho yên tâm nha.';
    const check = evaluateFirstCommentQuality(goodComment);
    assert.deepEqual(check.issues, []);
    assert.equal(check.passed, true);
  });

  it('normalizes Vietnamese category hashtags cleanly without stripping accented vowels', () => {
    assert.equal(toVietnameseCamelHashtag('Lễ Gia Tiên'), 'LeGiaTien');
    assert.equal(toVietnameseCamelHashtag('Địa Điểm & Ánh Sáng'), 'DiaDiemAnhSang');
    assert.equal(toVietnameseCamelHashtag('Phóng Sự Cưới'), 'PhongSuCuoi');
  });
});
