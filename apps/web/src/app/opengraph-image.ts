import { shareImage } from "@/server/share-image";
export const size = { width: 1200, height: 630 }, contentType = "image/png", alt = "Kolkata at night, with lanterns along the river";
export default async function Image() { return new Response(new Uint8Array(await shareImage(null)), { headers: { "content-type": contentType } }); }
