import "server-only";
import path from "node:path";
import sharp from "sharp";
import { ANCHOR_BY_ID, type DistrictId } from "@kad/shared";
import { CHAPTERS } from "@/lib/chapters";
const W = 1200, H = 630, NIGHT = "#04110f", file = (...p: string[]) => path.join(/* turbopackIgnore: true */ process.cwd(), ...p), safe = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const FALLBACK: Record<DistrictId, string> = { howrah: "ghat", "college-street": "college", kumartuli: "pandal" };
/** Text is set by Pango, which joins Bengali letters correctly. */
async function words(text: string, size: number, color: string, width: number, height: number) {
  // Both font files are registered with the text engine first. Then either script may appear in a line.
  for (const f of ["bengali", "latin"]) await sharp({ text: { text: ".", fontfile: file("assets", `${f}.ttf`), font: f === "bengali" ? "Kad Bengali" : "Kad English" } }).metadata();
  const make = (s: string) => sharp({ text: { text: `<span foreground="${color}">${safe(s)}</span>`, font: `Kad English, Kad Bengali ${size}`, width, rgba: true, wrap: "word-char", dpi: 72, spacing: Math.round(size * 0.18) } }).png().toBuffer({ resolveWithObject: true });
  let out = await make(text), cut = [...text];
  while (out.info.height > height && cut.length > 8) { cut = cut.slice(0, Math.floor(cut.length * 0.85)); out = await make(`${cut.join("").trimEnd()}…`); }
  return out;
}
export async function shareImage(m: { title: string; body: string; anchorId: string } | null): Promise<Buffer> {
  const a = m && ANCHOR_BY_ID.get(m.anchorId), still = a ? CHAPTERS.find((c) => c.spots.includes(a.spot))?.still ?? FALLBACK[a.district] : "ghat";
  const shade = Buffer.from(`<svg width="${W}" height="${H}"><defs><linearGradient id="g"><stop offset="0" stop-color="${NIGHT}" stop-opacity=".96"/><stop offset=".5" stop-color="${NIGHT}" stop-opacity=".8"/><stop offset="1" stop-color="${NIGHT}" stop-opacity=".1"/></linearGradient><radialGradient id="l" cy=".62"><stop offset="0" stop-color="#fff1cf"/><stop offset=".4" stop-color="#ffbd6b"/><stop offset="1" stop-color="#c8641f"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><ellipse cx="87" cy="86" rx="17" ry="23" fill="url(#l)"/></svg>`);
  const title = await words(m?.title ?? "Kolkata After Dark", m ? 64 : 80, "#f1e6cf", 720, 200), body = await words(m?.body.replace(/\s+/g, " ") ?? "A city at night, where every lantern is a memory.", 32, "#dcd3bf", 660, 190), name = await words("Kolkata After Dark", 28, "#ffb055", 500, 60);
  const top = Math.max(150, Math.round((H - title.info.height - body.info.height - 28) / 2) + 20);
  return sharp(file("public", "stills", `${still}-wide.webp`)).resize(W, H, { fit: "cover" }).composite([{ input: shade }, { input: name.data, left: 122, top: 72 }, { input: title.data, left: 70, top }, { input: body.data, left: 70, top: top + title.info.height + 28 }]).png({ compressionLevel: 9 }).toBuffer();
}
