import { redirect } from 'next/navigation';

export default function CamNangCuoiSlugRedirectPage({
  params,
}: {
  params: { slug: string };
}) {
  redirect(`/blog/${params.slug}`);
}
