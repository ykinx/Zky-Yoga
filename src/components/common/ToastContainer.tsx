"use client";

import React from "react";
import { useYoga } from "@/context/YogaContext";
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from "lucide-react";

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useYoga();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-md w-full px-4 sm:px-0">
      {toasts.map((toast) => {
        let bgClass = "bg-prana-espresso text-white border-prana-earth";
        let Icon = CheckCircle2;

        if (toast.type === "error") {
          bgClass = "bg-rose-800 text-white border-rose-700";
          Icon = AlertCircle;
        } else if (toast.type === "warning") {
          bgClass = "bg-amber-800 text-white border-amber-700";
          Icon = AlertTriangle;
        } else if (toast.type === "info") {
          bgClass = "bg-prana-espresso text-white border-prana-teal";
          Icon = Info;
        }

        return (
          <div
            key={toast.id}
            className={`flex items-start gap-3 p-4 rounded-xl shadow-xl border backdrop-blur-md transition-all duration-300 animate-in fade-in slide-in-from-bottom-5 ${bgClass}`}
          >
            <Icon className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="flex-1 text-sm font-medium leading-relaxed">{toast.message}</div>
            <button
              onClick={() => removeToast(toast.id)}
              className="text-white/70 hover:text-white p-1 rounded-lg hover:bg-prana-offwhite/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
