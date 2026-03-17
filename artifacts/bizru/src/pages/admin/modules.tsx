import { useModules, useUpdateModule } from "@/lib/api";
import { Settings } from "lucide-react";

export default function Modules() {
  const { data: modules, refetch } = useModules();
  const updateMut = useUpdateModule();

  const toggleModule = (id: string, current: boolean) => {
    updateMut.mutate({ id, data: { isEnabled: !current } }, { onSuccess: () => refetch() });
  };

  const modList: any[] = Array.isArray(modules) ? modules : [];

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold">Управление модулями</h1>
        <p className="text-sm text-muted-foreground mt-1">Включайте и отключайте разделы системы</p>
      </div>

      {modList.length === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <Settings size={40} className="mx-auto mb-3 opacity-20" />
          <p>Загрузка...</p>
        </div>
      )}

      <div className="grid gap-4">
        {modList.map((mod: any) => (
          <div key={mod.id} className="bg-card p-5 rounded-xl border border-border shadow-sm flex items-center justify-between">
            <div>
              <h3 className="font-bold text-base flex items-center gap-2">
                {mod.name}
                {mod.isEnabled
                  ? <span className="bg-emerald-100 text-emerald-700 text-[10px] px-2 py-0.5 rounded-full uppercase font-bold">Активен</span>
                  : <span className="bg-muted text-muted-foreground text-[10px] px-2 py-0.5 rounded-full uppercase font-bold">Отключён</span>
                }
              </h3>
              {mod.description && <p className="text-sm text-muted-foreground mt-1">{mod.description}</p>}
            </div>
            <button
              onClick={() => toggleModule(mod.id, mod.isEnabled)}
              disabled={updateMut.isPending}
              className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors disabled:opacity-50 ${mod.isEnabled ? "bg-primary" : "bg-muted-foreground/30"}`}
            >
              <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${mod.isEnabled ? "translate-x-6" : "translate-x-1"}`} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
