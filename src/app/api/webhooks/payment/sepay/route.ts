import { handleSepayWebhook } from '@/lib/payments/vietqr-webhooks';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handleSepayWebhook(request);
}
