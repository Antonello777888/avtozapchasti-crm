import { useGetModules, useUpdateModule } from "@workspace/api-client-react";
import { Check, X } from "lucide-react";

export default function Modules() {
  const { data: modules, refetch } = useGetModules();
  const updateMut = useUpdateModule({ onSuccess: () => refetch() });

  const toggleModule = (id: string, current: boolean) => {
    updateMut.mutate({ id, data: { isEnabled: !current } });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-display font-bold text-foreground">Управление модулями</h1>
        <p className="text-muted-foreground mt-1">Включайте и отключайте разделы системы</p>
      </div>

      <div className="grid gap-4">
        {modules?.map(mod => (
          <div key={mod.id} className="bg-card p-5 rounded-2xl border border-border shadow-sm flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                {mod.name}
                {mod.isEnabled ? 
                  <span className="bg-emerald-100 text-emerald-700 text-[10px] px-2 py-0.5 rounded-full uppercase font-bold">Активен</span> : 
                  <span className="bg-slate-100 text-slate-500 text-[10px] px-2 py-0.5 rounded-full uppercase font-bold">Отключен</span>
                }
              </h3>
              <p className="text-sm text-muted-foreground mt-1">{mod.description}</p>
            </div>
            
            <button 
              onClick={() => toggleModule(mod.id, mod.isEnabled)}
              className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${mod.isEnabled ? 'bg-primary' : 'bg-slate-300'}`}
            >
              <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${mod.isEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
