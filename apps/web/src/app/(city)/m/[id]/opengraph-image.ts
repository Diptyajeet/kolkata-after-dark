import { getDb } from "@/server/db";
import { publicMemory } from "@/server/memories";
import { shareImage } from "@/server/share-image";
export const size = { width: 1200, height: 630 }, contentType = "image/png", alt = "A lantern over the city at night, with the title of the memory";
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  // A memory that is not public gets the picture of the city, never its own words.
  const m = await publicMemory(await getDb(), decodeURIComponent((await params).id));
  return new Response(new Uint8Array(await shareImage(m)), { headers: { "content-type": contentType, "cache-control": "public, max-age=300" } });
}
