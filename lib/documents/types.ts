export const DOC_TYPES = ["letter", "journal", "article", "essay", "story", "note"] as const;
export type DocType = (typeof DOC_TYPES)[number];

export type Ribbon = "black" | "blue" | "oxblood";

export interface DocMeta {
  id: string;
  title: string;
  type: DocType;
  createdAt: number;
  updatedAt: number;
  tags: string[];
  words: number;
  chars: number;
  ribbon: Ribbon;
}

export const TYPE_LABEL: Record<DocType, { one: string; many: string; hint: string }> = {
  letter: { one: "Letter", many: "Letters", hint: "Dated at the top right" },
  journal: { one: "Journal entry", many: "Journal", hint: "Opens with the day" },
  article: { one: "Article", many: "Articles", hint: "Centred title and date" },
  essay: { one: "Essay", many: "Essays", hint: "Centred title and date" },
  story: { one: "Short story", many: "Short stories", hint: "Manuscript heading" },
  note: { one: "Note", many: "Notes", hint: "No heading unless you name it" },
};

export const RIBBON_LABEL: Record<Ribbon, string> = {
  black: "Black",
  blue: "Blue-black",
  oxblood: "Oxblood",
};

export function displayTitle(d: Pick<DocMeta, "title" | "type">): string {
  return d.title.trim() || `Untitled ${TYPE_LABEL[d.type].one.toLowerCase()}`;
}
