export interface ShippingZoneOption {
  province: string;
  districts: string[];
  fee: number;
  label: string;
}

export const SHIPPING_ZONES: ShippingZoneOption[] = [
  {
    province: 'TP. Hồ Chí Minh (Nội thành)',
    districts: [
      'Quận 1',
      'Quận 3',
      'Quận 4',
      'Quận 5',
      'Quận 6',
      'Quận 7',
      'Quận 8',
      'Quận 10',
      'Quận 11',
      'Quận Phú Nhuận',
      'Quận Bình Thạnh',
      'Quận Tân Bình',
      'Quận Tân Phú',
      'Quận Gò Vấp',
    ],
    fee: 0,
    label: 'Miễn phí nội thành TP.HCM (0đ)',
  },
  {
    province: 'TP. Hồ Chí Minh (Ngoại thành)',
    districts: [
      'TP. Thủ Đức',
      'Quận 12',
      'Quận Bình Tân',
      'Huyện Bình Chánh',
      'Huyện Nhà Bè',
      'Huyện Hóc Môn',
      'Huyện Củ Chi',
      'Huyện Cần Giờ',
    ],
    fee: 300_000,
    label: 'Ngoại thành TP.HCM (+300.000đ)',
  },
  {
    province: 'Tỉnh lân cận (Đồng Nai, Bình Dương, Long An, Vũng Tàu)',
    districts: [
      'TP. Biên Hòa (Đồng Nai)',
      'TP. Thủ Dầu Một (Bình Dương)',
      'TP. Dĩ An / Thuận An (Bình Dương)',
      'TP. Tân An (Long An)',
      'TP. Vũng Tàu (BR-VT)',
      'TP. Tây Ninh',
    ],
    fee: 800_000,
    label: 'Tỉnh lân cận (+800.000đ)',
  },
  {
    province: 'Ngoại cảnh / Tỉnh thành khác (Đà Lạt, Phú Quốc, Đà Nẵng, Hà Nội...)',
    districts: [
      'TP. Đà Lạt (Lâm Đồng)',
      'TP. Phú Quốc (Kiên Giang)',
      'TP. Đà Nẵng / Hội An',
      'TP. Nha Trang (Khánh Hòa)',
      'TP. Hà Nội',
      'Tỉnh / Thành phố khác',
    ],
    fee: 1_500_000,
    label: 'Ngoại cảnh / Toàn quốc (+1.500.000đ)',
  },
];

export function calculateShippingFee(province?: string | null): {
  fee: number;
  zoneLabel: string;
} {
  if (!province) {
    return { fee: 0, zoneLabel: SHIPPING_ZONES[0].label };
  }
  const normalized = province.trim().toLowerCase();
  const matched = SHIPPING_ZONES.find(
    (z) => z.province.toLowerCase() === normalized
  );
  if (matched) {
    return { fee: matched.fee, zoneLabel: matched.label };
  }
  if (normalized.includes('nội thành')) {
    return { fee: 0, zoneLabel: SHIPPING_ZONES[0].label };
  }
  if (normalized.includes('ngoại thành')) {
    return { fee: 300_000, zoneLabel: SHIPPING_ZONES[1].label };
  }
  if (
    normalized.includes('đồng nai') ||
    normalized.includes('bình dương') ||
    normalized.includes('long an') ||
    normalized.includes('vũng tàu') ||
    normalized.includes('lân cận')
  ) {
    return { fee: 800_000, zoneLabel: SHIPPING_ZONES[2].label };
  }
  return { fee: 1_500_000, zoneLabel: SHIPPING_ZONES[3].label };
}

export type DeliveryStatusKey =
  | 'PREPARING'
  | 'PRINTING_PACKING'
  | 'SHIPPING'
  | 'DELIVERED';

export const DELIVERY_STATUS_STEPS: {
  key: DeliveryStatusKey;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    key: 'PREPARING',
    label: 'Chờ chuẩn bị',
    shortLabel: 'Chuẩn bị',
    description: 'Tiếp nhận lịch chụp & lên kế hoạch sản phẩm bàn giao.',
  },
  {
    key: 'PRINTING_PACKING',
    label: 'Đang in ấn / đóng gói',
    shortLabel: 'In ấn & Đóng gói',
    description: 'Chỉnh màu, in ấn Photobook / Ảnh cổng & đóng gói chống sốc.',
  },
  {
    key: 'SHIPPING',
    label: 'Đang giao hàng',
    shortLabel: 'Đang giao',
    description: 'Đơn vị vận chuyển đang giao ấn phẩm cưới đến địa chỉ của bạn.',
  },
  {
    key: 'DELIVERED',
    label: 'Đã bàn giao',
    shortLabel: 'Đã bàn giao',
    description: 'Khách hàng đã nhận trọn vẹn file gốc & ấn phẩm cưới.',
  },
];
