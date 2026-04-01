import { useState } from "react";
import { Box, Loader2 } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { apiPost } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

export default function Login() {
  const [email, setEmail] = useState("admin@business.ru");
  const [password, setPassword] = useState("admin123");
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const loginMutation = useMutation({
    mutationFn: (data: { email: string; password: string }) =>
      apiPost<{ token: string; user: any }>("/auth/login", data),
    onSuccess: (data) => {
      if (data.token) {
        localStorage.setItem("auth_token", data.token);
      }
      navigate("/");
    },
    onError: () => {
      toast({
        title: "Ошибка авторизации",
        description: "Неверный email или пароль",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginMutation.mutate({ email, password });
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-slate-50 p-4">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]"></div>
      
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-xl shadow-black/5 border border-slate-100 overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-primary via-blue-400 to-indigo-500" />
        
        <div className="p-8">
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-indigo-500 flex items-center justify-center text-white font-bold shadow-lg shadow-primary/30 mb-4">
              <Box size={32} />
            </div>
            <h1 className="text-2xl font-display font-bold text-slate-900">Вход в Business.ru</h1>
            <p className="text-slate-500 mt-2 text-center text-sm">Управляйте своим бизнесом в единой платформе</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input 
                type="email" 
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Пароль</label>
              <input 
                type="password" 
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                required
              />
            </div>

            <button 
              type="submit" 
              disabled={loginMutation.isPending}
              className="w-full py-3.5 px-4 bg-primary hover:bg-primary/90 text-white rounded-xl font-medium shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 transition-all duration-200 flex items-center justify-center disabled:opacity-70 disabled:cursor-not-allowed disabled:transform-none"
            >
              {loginMutation.isPending ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                "Войти в систему"
              )}
            </button>
          </form>
          
          <div className="mt-6 text-center text-sm text-slate-500 bg-slate-50 p-3 rounded-lg border border-slate-100">
            Для демо: <strong>admin@business.ru</strong> / <strong>admin123</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
