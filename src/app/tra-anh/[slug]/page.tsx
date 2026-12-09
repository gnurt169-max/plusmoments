import React from 'react';
import ClientProofingPage from '@/app/proofing/[code]/page';

export default function TraAnhClientPage({
  params,
}: {
  params: { slug: string };
}) {
  return <ClientProofingPage params={{ code: params.slug }} />;
}
