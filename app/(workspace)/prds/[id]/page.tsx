import { PrdDetailClient } from "@/components/prd-detail-client";

export default async function PrdDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PrdDetailClient id={id} />;
}
