import { ChevronsUpDown, ChevronUp, ChevronDown, RotateCcw } from "lucide-react";

export type SortDir = "asc" | "desc" | null;

export interface SortState {
  key: string | null;
  dir: SortDir;
}

export function nextSort(current: SortState, key: string): SortState {
  if (current.key !== key) return { key, dir: "asc" };
  if (current.dir === "asc") return { key, dir: "desc" };
  return { key: null, dir: null };
}

export function sortItems<T>(items: T[], sort: SortState, getValue: (item: T, key: string) => any): T[] {
  if (!sort.key || !sort.dir) return items;
  const key = sort.key;
  const dir = sort.dir;
  return [...items].sort((a, b) => {
    const av = getValue(a, key);
    const bv = getValue(b, key);
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    const an = typeof av === "number" ? av : parseFloat(String(av));
    const bn = typeof bv === "number" ? bv : parseFloat(String(bv));
    if (!isNaN(an) && !isNaN(bn)) return dir === "asc" ? an - bn : bn - an;
    const as = String(av).toLowerCase();
    const bs = String(bv).toLowerCase();
    const cmp = as.localeCompare(bs, "ru");
    return dir === "asc" ? cmp : -cmp;
  });
}

interface SortableHeaderProps {
  label: string;
  sortKey: string;
  sort: SortState;
  onSort: (key: string) => void;
  align?: "left" | "right";
  className?: string;
}

export function SortableHeader({ label, sortKey, sort, onSort, align = "left", className = "" }: SortableHeaderProps) {
  const active = sort.key === sortKey;
  const dir = active ? sort.dir : null;

  return (
    <th
      onClick={() => onSort(sortKey)}
      className={`px-4 py-3 font-semibold text-xs uppercase tracking-wide cursor-pointer select-none group hover:bg-primary/5 transition-colors ${active ? "text-primary" : "text-muted-foreground"} ${align === "right" ? "text-right" : "text-left"} ${className}`}
    >
      <span className={`inline-flex items-center gap-1 ${align === "right" ? "flex-row-reverse" : ""}`}>
        <span>{label}</span>
        <span className={`transition-opacity ${active ? "opacity-100" : "opacity-0 group-hover:opacity-40"}`}>
          {dir === "asc" ? <ChevronUp size={12} /> : dir === "desc" ? <ChevronDown size={12} /> : <ChevronsUpDown size={12} />}
        </span>
      </span>
    </th>
  );
}

interface ResetSortButtonProps {
  sort: SortState;
  onReset: () => void;
}

export function ResetSortButton({ sort, onReset }: ResetSortButtonProps) {
  if (!sort.key) return null;
  return (
    <button
      onClick={onReset}
      className="flex items-center gap-1 px-2.5 py-1.5 text-xs border border-border rounded-lg text-muted-foreground hover:bg-muted transition-colors"
      title="Сбросить сортировку"
    >
      <RotateCcw size={11} /> Сбросить
    </button>
  );
}
