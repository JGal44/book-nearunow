import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";

// Server-side metadata generation for SEO and social sharing.
// When someone shares book.nearunow.ie/claires-hair-studio on Instagram,
// the preview shows the business name, category, and town.
export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data } = await supabase.rpc("get_business_by_slug", {
    p_slug: params.slug,
  });

  if (!data) {
    return { title: "Business not found — NearUNow" };
  }

  const business = data as { name: string; category: string; town: string };
  const title = `Book with ${business.name} — NearUNow`;
  const description = `${business.category} in ${business.town || "your area"}. Book a last-minute appointment online.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      siteName: "NearUNow",
    },
  };
}

export default function SlugLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
