'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ShoppingBag,
  Star,
  CheckCircle2,
  Aperture,
  Send,
  Loader2,
  ArrowRight,
  Heart,
  Plus,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { InlineDateAvailabilityWidget } from '@/components/calendar/InlineDateAvailabilityWidget';

export interface PackageDetailItem {
  id: string;
  name: string;
  slug: string;
  category: string;
  subtitle?: string | null;
  price: number;
  originalPrice?: number | null;
  unit: string;
  coverImage?: string;
  deliverablesList: string[];
}

export interface PackageReviewItem {
  id: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

interface PackageDetailClientProps {
  pkg: PackageDetailItem;
  relatedPackages: PackageDetailItem[];
  initialReviews: PackageReviewItem[];
}

function formatVnd(n: number): string {
  if (!n || n <= 0) return 'Liên hệ báo giá Bespoke';
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(n))}đ`;
}

export function PackageDetailClient({
  pkg,
  relatedPackages,
  initialReviews,
}: PackageDetailClientProps) {
  const router = useRouter();
  const { addItem, hasItem } = useCart();
  const { toggleWishlist, isWishlisted, recordView } = useWishlist();
  const wishlisted = isWishlisted(pkg.id);

  const [crossSellAddons, setCrossSellAddons] = useState<
    Array<{ id: string; name: string; price: number; unit: string }>
  >([]);

  useEffect(() => {
    recordView({
      id: pkg.id,
      type: 'PACKAGE',
      slug: pkg.slug,
      name: pkg.name,
      category: pkg.category,
      price: pkg.price,
      originalPrice: pkg.originalPrice,
      coverImage: pkg.coverImage,
      href: `/bang-gia/${pkg.slug}`,
    });

    fetch('/api/addons')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success && Array.isArray(d.addons) && d.addons.length > 0) {
          setCrossSellAddons(d.addons.slice(0, 3));
        } else {
          setCrossSellAddons([
            { id: 'addon-invitation-vip', name: 'Thiệp Cưới Online Tương Tác (Noir Photobooth)', price: 499000, unit: 'thiệp' },
            { id: 'addon-photobook-30x30', name: 'In thêm 01 Album Photobook Bìa Da 30x30', price: 2500000, unit: 'cuốn' },
            { id: 'addon-flycam-4k', name: 'Quay Flycam 4K Toàn Cảnh Tiệc / Ngoại Cảnh', price: 3000000, unit: 'buổi' },
          ]);
        }
      })
      .catch(() => {
        setCrossSellAddons([
          { id: 'addon-invitation-vip', name: 'Thiệp Cưới Online Tương Tác (Noir Photobooth)', price: 499000, unit: 'thiệp' },
          { id: 'addon-photobook-30x30', name: 'In thêm 01 Album Photobook Bìa Da 30x30', price: 2500000, unit: 'cuốn' },
          { id: 'addon-flycam-4k', name: 'Quay Flycam 4K Toàn Cảnh Tiệc / Ngoại Cảnh', price: 3000000, unit: 'buổi' },
        ]);
      });
  }, [pkg.id, pkg.slug, pkg.name, pkg.category, pkg.price, pkg.originalPrice, pkg.coverImage, recordView]);

  const [reviews, setReviews] = useState<PackageReviewItem[]>(initialReviews);
  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [addedToast, setAddedToast] = useState(false);

  const hasPromo = Boolean(pkg.originalPrice && pkg.price > 0 && pkg.originalPrice > pkg.price);
  const discountPercent = hasPromo
    ? Math.round((((pkg.originalPrice as number) - pkg.price) / (pkg.originalPrice as number)) * 100)
    : 0;

  const avgRating =
    reviews.length > 0
      ? Number((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1))
      : 5.0;

  const handleAddToBag = (goCheckout = false) => {
    addItem({
      id: pkg.id,
      type: 'PACKAGE',
      name: pkg.name,
      slug: pkg.slug,
      price: pkg.price,
      originalPrice: pkg.originalPrice,
      unit: pkg.unit,
      coverImage: pkg.coverImage,
    });
    if (goCheckout) {
      router.push('/checkout');
    } else {
      setAddedToast(true);
      setTimeout(() => setAddedToast(false), 2500);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    setReviewFeedback('');

    try {
      const res = await fetch(`/api/packages/${encodeURIComponent(pkg.slug)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ authorName, rating, comment }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể gửi đánh giá.');
      }

      setReviews((prev) => [
        {
          id: data.review.id,
          authorName: data.review.authorName,
          rating: data.review.rating,
          comment: data.review.comment,
          createdAt: data.review.createdAt,
        },
        ...prev,
      ]);
      setAuthorName('');
      setComment('');
      setRating(5);
      setReviewFeedback('Cảm ơn bạn đã chia sẻ đánh giá thực tế cho PlusMoments!');
    } catch (err: any) {
      setReviewFeedback(err.message || 'Gửi đánh giá thất bại.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-[#FAF7F2] text-[#1C1917] pt-28 pb-24 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-16">
        {/* Back Breadcrumb */}
        <div>
          <Link
            href="/bang-gia"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#8C6D46] hover:text-[#1C1917] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay Lại Danh Sách Gói Dịch Vụ</span>
          </Link>
        </div>

        {/* Main Package Showcase */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Portrait Image */}
          <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-[#A68256]/25 bg-[#1C1917] aspect-[4/5]">
            {pkg.coverImage ? (
              <img
                src={pkg.coverImage}
                alt={`Gói dịch vụ ${pkg.name}`}
                className="w-full h-full object-cover object-[50%_18%]"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-serif italic text-[#A8A29E]">
                PlusMoments Atelier
              </div>
            )}
          </div>

          {/* Info & CTAs */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3 pb-5 border-b border-[#A68256]/22">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#A68256]">
                  {pkg.category}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F3EDE4] text-[11px] text-[#8C6D46] font-medium">
                  <Star className="w-3 h-3 fill-[#A68256] text-[#A68256]" />
                  <span>
                    {avgRating.toFixed(1)} ({reviews.length} đánh giá)
                  </span>
                </span>
              </div>

              <h1 className="font-serif text-3xl sm:text-5xl font-normal text-[#1C1917]">
                {pkg.name}
              </h1>

              {pkg.subtitle && (
                <p className="font-serif italic text-base text-[#57534E] leading-relaxed">
                  {pkg.subtitle}
                </p>
              )}

              {/* Price & Promotional Price (strictly from real DB fields) */}
              <div className="pt-2 flex flex-wrap items-baseline gap-3">
                <span className="font-serif text-2xl sm:text-3xl text-[#8C6D46] font-medium">
                  {formatVnd(pkg.price)}
                </span>
                {hasPromo && pkg.originalPrice && (
                  <>
                    <span className="text-sm text-[#A8A29E] line-through font-mono">
                      {formatVnd(pkg.originalPrice)}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#A68256] text-[#FAF7F2] text-[11px] font-mono font-semibold">
                      -{discountPercent}%
                    </span>
                  </>
                )}
                {pkg.price > 0 && (
                  <span className="text-xs text-[#8C8275]">/ {pkg.unit || 'trọn gói'}</span>
                )}
              </div>
            </div>

            {/* Deliverables */}
            <div className="space-y-3">
              <h2 className="text-xs uppercase tracking-[0.2em] font-semibold text-[#1C1917]">
                Hạng Mục Bao Gồm Trong Gói
              </h2>
              <ul className="space-y-2.5">
                {pkg.deliverablesList.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-[#57534E]">
                    
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Booking & Cart Actions */}
            <div className="pt-4 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => handleAddToBag(true)}
                className="luxury-cta-shimmer flex-1 py-3.5 px-6 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs uppercase tracking-[0.16em] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <span>Đặt Gói Ngay</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => handleAddToBag(false)}
                className="flex-1 py-3.5 px-6 rounded-full bg-[#1C1917] hover:bg-[#2E2824] text-[#FAF7F2] text-xs uppercase tracking-[0.16em] font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <ShoppingBag className="w-4 h-4 text-[#D4B996]" />
                <span>{hasItem(pkg.id) ? 'Đã Có Trong Giỏ (+1)' : 'Thêm Vào Giỏ Dịch Vụ'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  toggleWishlist({
                    id: pkg.id,
                    type: 'PACKAGE',
                    slug: pkg.slug,
                    name: pkg.name,
                    category: pkg.category,
                    price: pkg.price,
                    originalPrice: pkg.originalPrice,
                    coverImage: pkg.coverImage,
                    href: `/bang-gia/${pkg.slug}`,
                  })
                }
                aria-label={wishlisted ? 'Bỏ khỏi yêu thích' : 'Lưu vào yêu thích'}
                className={`py-3.5 px-5 rounded-full border text-xs uppercase tracking-wider font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                  wishlisted
                    ? 'bg-rose-50 border-rose-200 text-rose-600'
                    : 'bg-[#FDFBF7] border-[#A68256]/35 text-[#57534E] hover:text-rose-600'
                }`}
              >
                <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
                <span>{wishlisted ? 'Đã Lưu' : 'Lưu'}</span>
              </button>
            </div>

            {addedToast && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Đã thêm <strong>{pkg.name}</strong> vào Giỏ dịch vụ!
                </span>
                <Link href="/checkout" className="underline font-semibold">
                  Tới Checkout →
                </Link>
              </div>
            )}

            {/* Real-Time Wedding Date Availability Widget */}
            <div className="pt-2">
              <InlineDateAvailabilityWidget
                variant="package"
                packageItem={{
                  id: pkg.id,
                  name: pkg.name,
                  slug: pkg.slug,
                  category: pkg.category,
                  price: pkg.price,
                  originalPrice: pkg.originalPrice ?? null,
                  unit: pkg.unit,
                  coverImage: pkg.coverImage || null,
                }}
              />
            </div>

            {/* Cross-Sell Add-ons ("Dịch Vụ Thường Đặt Cùng") */}
            {crossSellAddons.length > 0 && (
              <div className="pt-4 border-t border-[#A68256]/18 space-y-2.5">
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#8C6D46] font-semibold">
                  Dịch Vụ Thường Đặt Cùng Gói Này
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {crossSellAddons.map((addon) => (
                    <div
                      key={addon.id}
                      className="p-3 rounded-xl bg-[#FDFBF7] border border-[#A68256]/22 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <p className="text-xs font-medium text-[#1C1917] line-clamp-2">
                          {addon.name}
                        </p>
                        <p className="text-[11px] font-mono text-[#8C6D46] mt-0.5">
                          +{formatVnd(addon.price)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          addItem({
                            id: addon.id,
                            type: 'ADDON',
                            name: addon.name,
                            price: addon.price,
                            unit: addon.unit,
                          });
                          setAddedToast(true);
                          setTimeout(() => setAddedToast(false), 2500);
                        }}
                        className="w-full py-1.5 px-2.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[10px] uppercase tracking-wider inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Thêm vào đơn</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Customer Reviews & 1-5 Star Rating Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-10 border-t border-[#A68256]/22">
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-1">
              <span className="text-[11px] uppercase tracking-[0.22em] text-[#A68256] font-medium">
                ĐÁNH GIÁ TỪ KHÁCH HÀNG THỰC TẾ
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl text-[#1C1917]">
                Xếp Hạng &amp; Cảm Nhận ({reviews.length})
              </h2>
            </div>

            {reviews.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#FDFBF7] border border-[#A68256]/22 text-sm text-[#57534E] italic">
                Chưa có đánh giá nào cho gói này. Hãy là cặp đôi đầu tiên chia sẻ cảm nhận cùng PlusMoments!
              </div>
            ) : (
              <div className="space-y-3.5">
                {reviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="p-5 rounded-2xl bg-[#FDFBF7] border border-[#A68256]/22 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="font-serif text-base text-[#1C1917]">
                        {rev.authorName}
                      </strong>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-3.5 h-3.5 ${
                              star <= rev.rating
                                ? 'fill-[#A68256] text-[#A68256]'
                                : 'text-[#D6CFC7]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm text-[#57534E] font-light leading-relaxed">
                      {rev.comment}
                    </p>
                    <p className="text-[10px] font-mono text-[#8C8275]">
                      {new Date(rev.createdAt).toLocaleDateString('vi-VN')}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Submit Review Form */}
          <form
            onSubmit={handleReviewSubmit}
            className="lg:col-span-5 rounded-2xl bg-[#FDFBF7] border border-[#A68256]/30 p-6 space-y-4 h-fit"
          >
            <h3 className="font-serif text-xl text-[#1C1917]">Gửi Đánh Giá Của Bạn</h3>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1.5">
                Chọn Số Sao
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`Đánh giá ${star} sao`}
                    className="p-1 cursor-pointer"
                  >
                    <Star
                      className={`w-6 h-6 transition-colors ${
                        star <= rating
                          ? 'fill-[#A68256] text-[#A68256]'
                          : 'text-[#D6CFC7] hover:text-[#A68256]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1">
                Tên Của Bạn / Cặp Đôi *
              </label>
              <input
                type="text"
                required
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="VD: Minh Anh & Quốc Bảo"
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#D4B996]/60 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1">
                Nhận Xét Thực Tế *
              </label>
              <textarea
                rows={3}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Chia sẻ trải nghiệm của hai bạn với ekip và nước ảnh..."
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#D4B996]/60 rounded-xl"
              />
            </div>

            {reviewFeedback && (
              <p className="text-xs text-[#8C6D46] font-medium">{reviewFeedback}</p>
            )}

            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-3 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.16em] font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
            >
              {submittingReview ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>Gửi Đánh Giá</span>
            </button>
          </form>
        </section>

        {/* Related Packages */}
        {relatedPackages.length > 0 && (
          <section className="space-y-6 pt-10 border-t border-[#A68256]/22">
            <div className="space-y-1">
              <span className="text-[11px] uppercase tracking-[0.22em] text-[#A68256] font-medium">
                <Aperture className="w-3.5 h-3.5 inline mr-1" />
                GỢI Ý DÀNH RIÊNG CHO HAI BẠN
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl text-[#1C1917]">
                Các Gói Dịch Vụ &amp; Concept Liên Quan
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedPackages.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/bang-gia/${rel.slug}`}
                  className="group rounded-2xl overflow-hidden bg-[#FDFBF7] border border-[#A68256]/25 hover:border-[#A68256]/60 transition-all flex flex-col"
                >
                  <div className="aspect-[4/3] bg-[#1C1917] overflow-hidden">
                    {rel.coverImage && (
                      <img
                        src={rel.coverImage}
                        alt={rel.name}
                        className="w-full h-full object-cover object-[50%_18%] group-hover:scale-105 transition-transform duration-500"
                      />
                    )}
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-2">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-widest text-[#A68256]">
                        {rel.category}
                      </span>
                      <h3 className="font-serif text-xl text-[#1C1917] mt-0.5">{rel.name}</h3>
                    </div>
                    <p className="text-sm font-medium text-[#8C6D46]">{formatVnd(rel.price)}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
