import { Link } from "wouter";
import { Building2, Warehouse, Scale, ChevronRight } from "lucide-react";

const sections = [
  {
    href: "/references/organizations",
    icon: Building2,
    title: "Организации",
    description: "Реквизиты, банковские данные, шаблоны договоров",
    color: "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
  },
  {
    href: "/references/warehouses",
    icon: Warehouse,
    title: "Склады",
    description: "Управление складами и их привязкой к организациям",
    color: "bg-orange-50 text-orange-600 dark:bg-orange-950 dark:text-orange-400",
  },
  {
    href: "/references/units",
    icon: Scale,
    title: "Единицы измерения",
    description: "Шт, л, кг, м и другие единицы для товаров",
    color: "bg-green-50 text-green-600 dark:bg-green-950 dark:text-green-400",
  },
];

export default function ReferencesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Справочники</h1>
        <p className="text-sm text-muted-foreground mt-1">Базовые настройки системы</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {sections.map(s => (
          <Link key={s.href} href={s.href}>
            <div className="border border-border rounded-xl p-6 bg-card hover:shadow-md transition-all cursor-pointer group">
              <div className="flex items-start justify-between">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${s.color} mb-4`}>
                  <s.icon size={22} />
                </div>
                <ChevronRight size={16} className="text-muted-foreground group-hover:text-primary transition-colors mt-1" />
              </div>
              <h3 className="font-semibold">{s.title}</h3>
              <p className="text-sm text-muted-foreground mt-1">{s.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
