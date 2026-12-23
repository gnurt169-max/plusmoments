/**
 * Idempotent Seed Script: 10 Public Showcase Demo Wedding Invitations
 * Uses 100% real published Album + AlbumMedia photos from PostgreSQL.
 *
 * Usage:
 *   npx tsx scripts/seed-showcase-invitations.ts
 */

import 'dotenv/config';
import { prisma } from '../src/lib/prisma';
import { seedSampleInvitationsFromAlbums } from '../src/lib/sample-invitations';

async function main() {
  console.log('=== [PlusMoments] Bắt đầu đồng bộ 10 Thiệp Cưới Mẫu Công Khai (Showcase Demos) ===');

  const result = await seedSampleInvitationsFromAlbums();

  if (result.createdCount === 0) {
    console.warn('⚠️ ', result.message);
    process.exitCode = 1;
    return;
  }

  console.log(`\n✅ ${result.message}\n`);
  for (const [idx, s] of result.samples.entries()) {
    console.log(
      `${String(idx + 1).padStart(2, '0')}. /thiep-cuoi/${s.slug}  [${s.templateId}]`
    );
    console.log(
      `    Cặp đôi: ${s.groomName} & ${s.brideName} | Ảnh nguồn: "${s.sourceAlbumTitle}" (${s.galleryCount} ảnh gallery)`
    );
    console.log(
      `    Cover: ${s.coverImage} | isShowcase=${s.isShowcase} | allowIndex=${s.allowIndex}`
    );
  }

  const totalShowcases = await prisma.weddingInvitation.count({
    where: { isShowcase: true, isPublished: true },
  });
  const totalIndexable = await prisma.weddingInvitation.count({
    where: { isPublished: true, OR: [{ isShowcase: true }, { allowIndex: true }] },
  });
  console.log(
    `\n=== Hoàn tất! Đang có ${totalShowcases} thiệp Showcase công khai (${totalIndexable} thiệp được phép Google Index). ===`
  );
}

main()
  .catch((err) => {
    console.error('❌ Lỗi khi seed 10 thiệp mẫu:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
