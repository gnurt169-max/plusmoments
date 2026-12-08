'use client';

import React from 'react';
import { Modal } from '@/components/ui/Modal';
import { ConsultationForm } from '@/components/home/ConsultationForm';

interface ConsultationModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultPackage?: string;
  defaultWeddingDate?: string;
  promoText?: string;
  title?: string;
  subtitle?: string;
  source?: string;
}

export function ConsultationModal({
  isOpen,
  onClose,
  defaultPackage = '',
  defaultWeddingDate = '',
  promoText = 'trọn bộ catalog ảnh cưới độc quyền & đề xuất lịch trình riêng cho ngày trọng đại',
  title = 'Đặt Lịch Tư Vấn Concept Riêng',
  subtitle,
  source,
}: ConsultationModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle={subtitle || `Để lại thông tin để chuyên viên PlusMoments gửi ${promoText}.`}
    >
      <ConsultationForm
        defaultPackage={defaultPackage}
        defaultWeddingDate={defaultWeddingDate}
        onSuccess={onClose}
        redirectOnSuccess={false}
        source={source}
      />
    </Modal>
  );
}

export default ConsultationModal;
