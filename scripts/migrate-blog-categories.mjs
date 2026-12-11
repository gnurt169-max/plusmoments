import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const BLOG_EDITORIAL_CATEGORIES = [
  { name: 'Phóng Sự Cưới', slug: 'phong-su-cuoi', order: 1 },
  { name: 'Concept & Trang Phục', slug: 'concept-trang-phuc', order: 2 },
  { name: 'Địa Điểm & Ánh Sáng', slug: 'dia-diem-anh-sang', order: 3 },
  { name: 'Lễ Gia Tiên', slug: 'le-gia-tien', order: 4 },
  { name: 'Kinh Nghiệm Cưới', slug: 'kinh-nghiem-cuoi', order: 5 },
];

function stripAccents(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

function normalizeBlogCategory(rawCategory, fallbackTitle) {
  const trimmed = String(rawCategory || '').trim();
  const exact = BLOG_EDITORIAL_CATEGORIES.find((c) => c.name === trimmed);
  if (exact) return exact.name;

  const matchByText = (text) => {
    const s = stripAccents(text);
    if (!s) return null;
    if (s.includes('phong su') || s.includes('hau truong') || s.includes('luu giu')) {
      return 'Phóng Sự Cưới';
    }
    if (s.includes('concept') || s.includes('trang phuc') || s.includes('y tuong') || s.includes('vay')) {
      return 'Concept & Trang Phục';
    }
    if (s.includes('dia diem') || s.includes('anh sang') || s.includes('phim truong') || s.includes('tphcm')) {
      return 'Địa Điểm & Ánh Sáng';
    }
    if (s.includes('gia tien') || s.includes('ao dai') || s.includes('truyen thong')) {
      return 'Lễ Gia Tiên';
    }
    return null;
  };

  return matchByText(trimmed) || matchByText(fallbackTitle) || 'Kinh Nghiệm Cưới';
}

async function main() {
  const posts = await prisma.blogPost.findMany({
    select: { id: true, title: true, category: true },
  });

  let updatedPosts = 0;
  for (const post of posts) {
    const target = normalizeBlogCategory(post.category, post.title);
    if (post.category !== target) {
      await prisma.blogPost.update({
        where: { id: post.id },
        data: { category: target },
      });
      updatedPosts += 1;
      console.log(`  ✓ "${post.category}" -> "${target}" (${post.title.slice(0, 50)})`);
    }
  }

  const canonicalSlugs = BLOG_EDITORIAL_CATEGORIES.map((c) => c.slug);
  const deleted = await prisma.blogCategory.deleteMany({
    where: { slug: { notIn: canonicalSlugs } },
  });

  for (const pillar of BLOG_EDITORIAL_CATEGORIES) {
    await prisma.blogCategory.upsert({
      where: { slug: pillar.slug },
      create: pillar,
      update: { name: pillar.name, order: pillar.order },
    });
  }

  console.log(`\n✅ Migration complete: ${updatedPosts}/${posts.length} BlogPost(s) normalized; ${deleted.count} obsolete BlogCategory record(s) removed; 5 canonical pillars synced.`);
}

main()
  .catch((err) => {
    console.error('❌ Migration failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
