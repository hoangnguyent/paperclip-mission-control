/**
 * Departments derived from the reporting chain. Paperclip has no department concept:
 * a department is the subtree under one direct report of a top-level agent. Pure module.
 * A derived name is a key (shared/i18n), so the page says it in the viewer's language; a name
 * written in the settings is kept as written.
 */

import { renderText, type Text, type Translate } from "../shared/i18n/index.js";
import type { DepartmentView } from "../shared/types.js";

export interface DepartmentAgent {
  id: string;
  name: string;
  title: string | null;
  role: string | null;
  reportsTo: string | null;
}

export interface DepartmentNameOverride { lead: string; name: string }

type DepartmentKey = "department.graphics" | "department.communications" | "department.infrastructure" | "department.library"
  | "department.administration" | "department.sales" | "department.development" | "department.legal" | "department.people" | "department.research";

/** Title keywords → department name, checked in this order. */
const TITLE_RULES: Array<[RegExp, DepartmentKey]> = [
  [/grafic|graphic|design/, "department.graphics"],
  [/communicat|comunicazion|marketing|social/, "department.communications"],
  [/\b(cio|cto|it)\b|system|sistem|infrastruct|infrastrutt|network|\breti?\b|devops|sysadmin/, "department.infrastructure"],
  [/librar|bibliotec|knowledge|archiv|documentation|documentazion/, "department.library"],
  [/financ|finanz|accounting|contabil|\badmin/, "department.administration"],
  [/sales|vendit/, "department.sales"],
  [/engineer|developer|software|svilupp/, "department.development"],
  [/legal/, "department.legal"],
  [/\bhr\b|people|human resources|risorse umane/, "department.people"],
];

const ROLE_NAMES: Record<string, DepartmentKey> = {
  designer: "department.graphics",
  cmo: "department.communications",
  cto: "department.infrastructure",
  devops: "department.infrastructure",
  engineer: "department.development",
  researcher: "department.research",
};

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

/**
 * Name for a department led by `lead`: override (a plain string, as written), then title keywords,
 * then role, then "<Name>'s team" (texts to translate).
 */
export function departmentName(lead: DepartmentAgent, overrides: DepartmentNameOverride[] = []): string | Text {
  const leadName = lead.name.trim().toLowerCase();
  const hit = overrides.find((o) => {
    const key = o.lead.trim().toLowerCase();
    return key !== "" && (o.lead.trim() === lead.id || key === leadName);
  });
  if (hit && hit.name.trim()) return hit.name.trim();
  const title = (lead.title ?? "").toLowerCase();
  if (title) for (const [re, key] of TITLE_RULES) if (re.test(title)) return { key };
  const byRole = lead.role ? ROLE_NAMES[lead.role.toLowerCase()] : undefined;
  if (byRole) return { key: byRole };
  return { key: "department.teamOf", params: { name: firstName(lead.name) } };
}

/**
 * Effective manager of each agent: null for top-level agents, for agents whose manager is
 * missing, and for agents whose chain loops back on itself.
 */
export function effectiveManagers(agents: DepartmentAgent[]): Map<string, string | null> {
  const byId = new Map(agents.map((a) => [a.id, a]));
  const out = new Map<string, string | null>();
  for (const a of agents) {
    const m = a.reportsTo;
    if (!m || m === a.id || !byId.has(m)) { out.set(a.id, null); continue; }
    // Walk up: if we come back to `a`, it is part of a cycle.
    const seen = new Set<string>([a.id]);
    let cur: string | null = m;
    let cycle = false;
    while (cur) {
      if (seen.has(cur)) { cycle = cur === a.id; break; }
      seen.add(cur);
      const next: string | null = byId.get(cur)?.reportsTo ?? null;
      cur = next && byId.has(next) ? next : null;
    }
    out.set(a.id, cycle ? null : m);
  }
  return out;
}

export interface DepartmentResult {
  departments: DepartmentView[];
  /** Agent id → department id (agents outside any department are absent). */
  departmentOf: Map<string, string>;
}

/** `t` (the settings' language) writes each name in full; derived names also keep their key in nameText. */
export function computeDepartments(agents: DepartmentAgent[], overrides: DepartmentNameOverride[], t: Translate): DepartmentResult {
  const managers = effectiveManagers(agents);
  const children = new Map<string, DepartmentAgent[]>();
  for (const a of agents) {
    const m = managers.get(a.id);
    if (!m) continue;
    const list = children.get(m) ?? [];
    list.push(a);
    children.set(m, list);
  }
  const byName = (x: DepartmentAgent, y: DepartmentAgent) => x.name.localeCompare(y.name) || x.id.localeCompare(y.id);
  const tops = agents.filter((a) => !managers.get(a.id)).sort(byName);

  const departments: DepartmentView[] = [];
  const raw = new Map<string, string | Text>();
  const departmentOf = new Map<string, string>();
  for (const top of tops) {
    for (const lead of [...(children.get(top.id) ?? [])].sort(byName)) {
      const memberIds: string[] = [];
      const queue = [lead];
      const seen = new Set<string>();
      while (queue.length) {
        const cur = queue.shift()!;
        if (seen.has(cur.id)) continue;
        seen.add(cur.id);
        memberIds.push(cur.id);
        departmentOf.set(cur.id, lead.id);
        queue.push(...[...(children.get(cur.id) ?? [])].sort(byName));
      }
      const name = departmentName(lead, overrides);
      raw.set(lead.id, name);
      departments.push({ id: lead.id, name: typeof name === "string" ? name : renderText(name, t), leadId: lead.id, memberIds });
    }
  }

  // Same name twice → "Graphics · Giulia", "Graphics · Marco".
  const counts = new Map<string, number>();
  for (const d of departments) counts.set(d.name, (counts.get(d.name) ?? 0) + 1);
  const leadName = new Map(agents.map((a) => [a.id, a.name]));
  for (const d of departments) {
    const name = raw.get(d.id)!;
    const text: Text | null = (counts.get(d.name) ?? 0) > 1
      ? { key: "department.withLead", params: { name, lead: firstName(leadName.get(d.leadId) ?? "") } }
      : typeof name === "string" ? null : name;
    if (text) {
      d.name = renderText(text, t);
      d.nameText = text;
    }
  }
  return { departments, departmentOf };
}
