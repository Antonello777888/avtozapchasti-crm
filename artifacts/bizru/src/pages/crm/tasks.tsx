import { useState } from "react";
import { useGetTasks, useCreateTask, useUpdateTask } from "@workspace/api-client-react";
import { Plus, Clock, CheckCircle2, Circle } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

const PRIORITY_COLORS = {
  low: "bg-slate-100 text-slate-700 border-slate-200",
  medium: "bg-amber-100 text-amber-700 border-amber-200",
  high: "bg-red-100 text-red-700 border-red-200"
};

const STATUS_TEXT = {
  todo: "К выполнению",
  in_progress: "В работе",
  done: "Готово"
};

export default function Tasks() {
  const { data: tasks, refetch } = useGetTasks();
  const updateMut = useUpdateTask({ onSuccess: () => refetch() });
  
  const toggleStatus = (task: any) => {
    const nextStatus = task.status === 'done' ? 'todo' : 'done';
    updateMut.mutate({ id: task.id, data: { status: nextStatus } });
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Задачи</h1>
          <p className="text-muted-foreground mt-1">Список дел и поручений</p>
        </div>
        <button className="bg-primary text-primary-foreground px-5 py-2.5 rounded-xl font-medium shadow-md shadow-primary/20 flex items-center gap-2">
          <Plus size={18} />
          Новая задача
        </button>
      </div>

      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
        <div className="divide-y divide-border">
          {tasks?.map(task => (
            <div key={task.id} className={`p-4 flex items-center gap-4 transition-colors hover:bg-muted/30 ${task.status === 'done' ? 'opacity-60' : ''}`}>
              <button onClick={() => toggleStatus(task)} className="text-muted-foreground hover:text-primary transition-colors">
                {task.status === 'done' ? <CheckCircle2 size={24} className="text-emerald-500" /> : <Circle size={24} />}
              </button>
              
              <div className="flex-1 min-w-0">
                <h4 className={`font-semibold text-foreground truncate ${task.status === 'done' ? 'line-through' : ''}`}>
                  {task.title}
                </h4>
                <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                  {task.dueDate && (
                    <span className="flex items-center gap-1">
                      <Clock size={14} />
                      {format(new Date(task.dueDate), 'd MMM', { locale: ru })}
                    </span>
                  )}
                  {task.assignedToName && <span>Исполнитель: {task.assignedToName}</span>}
                </div>
              </div>

              <div className={`px-2.5 py-1 rounded-full border text-xs font-medium ${PRIORITY_COLORS[task.priority as keyof typeof PRIORITY_COLORS]}`}>
                {task.priority === 'low' ? 'Низкий' : task.priority === 'medium' ? 'Средний' : 'Высокий'}
              </div>
              
              <div className="text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded-md">
                {STATUS_TEXT[task.status as keyof typeof STATUS_TEXT]}
              </div>
            </div>
          ))}
          {(!tasks || tasks.length === 0) && (
            <div className="p-12 text-center text-muted-foreground">Нет активных задач</div>
          )}
        </div>
      </div>
    </div>
  );
}
