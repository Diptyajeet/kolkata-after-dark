import { tokenize } from "@kad/shared";
import { sql, type SQL } from "drizzle-orm";
type Words = { title: string; body: string; place: string; year: number | null; feeling: string | null; displayName: string | null };
export function searchFields(m: Words): { searchText: string; searchWords: SQL } {
  const words = tokenize([m.title, m.body, m.place, m.year ?? "", m.feeling ?? "", m.displayName ?? ""].join(" "));
  return { searchText: words.join(" "), searchWords: sql`array_to_tsvector(ARRAY[${sql.join(words.map((w) => sql`${w}`), sql`, `)}]::text[])` };
}
