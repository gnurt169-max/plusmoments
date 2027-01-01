import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PaymentProvider, PaymentTxStatus } from '@prisma/client';
import {
  signSandboxPayload,
  verifySandboxSignature,
} from '../src/lib/payment-sandbox';
import {
  computePaymentStatus,
  extractPaymentCodeFromText,
  isWebhookAutoVerifiedTransaction,
  mapProviderToPaymentMethod,
} from '../src/lib/payments/ledger';

describe('Payment Sandbox HMAC Signing', () => {
  const payload = {
    orderCode: 'PM839201',
    transactionId: 'VNP-12345678-ABC123',
    amount: 2_000_000,
    gateway: 'VNPAY_SANDBOX',
    timestamp: 1760000000000,
  };

  it('verifies untampered HMAC-SHA256 signatures and rejects tampering', () => {
    const sig = signSandboxPayload(payload);
    assert.equal(sig.length, 64);
    assert.equal(verifySandboxSignature(payload, sig), true);

    assert.equal(
      verifySandboxSignature({ ...payload, amount: 1_000 }, sig),
      false
    );
    assert.equal(
      verifySandboxSignature({ ...payload, orderCode: 'PM999999' }, sig),
      false
    );
    assert.equal(verifySandboxSignature(payload, 'deadbeef'), false);
    assert.equal(verifySandboxSignature(payload, ''), false);
  });
});

describe('Payment Ledger Code Extraction & Status Rules', () => {
  it('extracts PlusMoments payment codes from real bank transfer memos', () => {
    assert.equal(extractPaymentCodeFromText('PM839201'), 'PM839201');
    assert.equal(extractPaymentCodeFromText('pm-10234'), 'PM10234');
    assert.equal(
      extractPaymentCodeFromText('MBVCB.998123.CHUYEN TIEN COC PM839201 NGUYEN VAN A'),
      'PM839201'
    );
    assert.equal(extractPaymentCodeFromText('Thanh toan coc PM 774411'), 'PM774411');
    assert.equal(extractPaymentCodeFromText('Chuyen tien an trua 50k'), null);
    assert.equal(extractPaymentCodeFromText(null), null);
  });

  it('computes UNPAID, PARTIAL, PAID, and OVERPAID accurately', () => {
    assert.equal(computePaymentStatus(0, 2_000_000), 'UNPAID');
    assert.equal(computePaymentStatus(500_000, 2_000_000), 'PARTIAL');
    assert.equal(computePaymentStatus(2_000_000, 2_000_000), 'PAID');
    assert.equal(computePaymentStatus(2_500_000, 2_000_000), 'OVERPAID');
  });

  it('strictly accepts only external Webhook/IPN matched transactions (rejects manual admin overrides)', () => {
    assert.equal(
      isWebhookAutoVerifiedTransaction({
        provider: PaymentProvider.SEPAY,
        status: PaymentTxStatus.MATCHED,
        rawPayload: { id: 99123, transferAmount: 2_000_000 },
      }),
      true
    );

    assert.equal(
      isWebhookAutoVerifiedTransaction({
        provider: PaymentProvider.VNPAY,
        status: PaymentTxStatus.MATCHED,
        rawPayload: { vnp_ResponseCode: '00' },
      }),
      true
    );

    // Reject MANUAL provider
    assert.equal(
      isWebhookAutoVerifiedTransaction({
        provider: PaymentProvider.MANUAL,
        status: PaymentTxStatus.MATCHED,
        rawPayload: {},
      }),
      false
    );

    // Reject non-MATCHED status
    assert.equal(
      isWebhookAutoVerifiedTransaction({
        provider: PaymentProvider.SEPAY,
        status: PaymentTxStatus.UNMATCHED,
        rawPayload: {},
      }),
      false
    );

    // Reject Admin manual reconciliation flags even on SEPAY provider
    assert.equal(
      isWebhookAutoVerifiedTransaction({
        provider: PaymentProvider.SEPAY,
        status: PaymentTxStatus.MATCHED,
        rawPayload: { _reconciledByAdmin: true },
      }),
      false
    );

    assert.equal(
      isWebhookAutoVerifiedTransaction({
        provider: PaymentProvider.SEPAY,
        status: PaymentTxStatus.MATCHED,
        rawPayload: { _manualAdmin: true },
      }),
      false
    );
  });

  it('maps PaymentProvider enum to canonical paymentMethod codes', () => {
    assert.equal(mapProviderToPaymentMethod(PaymentProvider.SEPAY), 'VIETQR_SEPAY');
    assert.equal(mapProviderToPaymentMethod(PaymentProvider.VNPAY), 'VNPAY');
    assert.equal(mapProviderToPaymentMethod(PaymentProvider.MOMO), 'MOMO');
    assert.equal(mapProviderToPaymentMethod(PaymentProvider.MANUAL), 'MANUAL');
  });
});
