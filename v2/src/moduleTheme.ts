import type {CSSProperties} from "react";

// Keep the hue attached to the module, independent of order, visibility and route.
export const moduleColors: Readonly<Record<string, string>> = {
  projects: "#235e9c",
  entities: "#087267",
  tenders: "#ab501c",
  contracts: "#6246a5",
  amendments: "#9b395e",
  employees: "#236e85",
  documents: "#47568b",
  technical: "#397158",
  quantities: "#826025",
  planning: "#823f86",
  billing: "#007058",
  bill_items: "#27638b",
  adjustment: "#aa423b",
  correspondence: "#405ca4",
  claims: "#924660",
  subcontractors: "#146c77",
  quality: "#536e32",
  handover: "#9c522a",
  finance: "#18694a",
  team: "#6b4c91",
  project_access: "#416586",
  reports: "#3254a3",
  settings: "#47596b"
};

export function moduleTheme(id?: string): CSSProperties {
  return {"--accent": (id && moduleColors[id]) || "#214857"} as CSSProperties;
}
