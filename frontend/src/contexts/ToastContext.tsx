'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { TipoToast, registrarToastGlobal } from '@/lib/toast-global';

const DURACAO_PADRAO: Record<TipoToast, number> = {
  sucesso: 5000,
  info: 5000,
  aviso: 8000,
  erro: 8000,
};

const MAX_TOASTS = 5;

export interface Toast {
  id: string;
  tipo: TipoToast;
  mensagem: string;
  duracaoMs: number;
}

interface ToastContextValue {
  toasts: Toast[];
  mostrarToast: (tipo: TipoToast, mensagem: string, duracaoMs?: number) => void;
  removerToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let contadorId = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastsRef = useRef(toasts);
  toastsRef.current = toasts;

  const removerToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const mostrarToast = useCallback(
    (tipo: TipoToast, mensagem: string, duracaoMs?: number) => {
      const id = `toast-${++contadorId}`;
      const duracao = duracaoMs ?? DURACAO_PADRAO[tipo];
      const novoToast: Toast = { id, tipo, mensagem, duracaoMs: duracao };

      setToasts((prev) => {
        const duplicado = prev.find((t) => t.tipo === tipo && t.mensagem === mensagem);
        if (duplicado) return prev;

        const atualizado = [...prev, novoToast];
        if (atualizado.length > MAX_TOASTS) {
          return atualizado.slice(1);
        }
        return atualizado;
      });
    },
    []
  );

  useEffect(() => {
    registrarToastGlobal(mostrarToast);
    return () => registrarToastGlobal(null);
  }, [mostrarToast]);

  return (
    <ToastContext.Provider value={{ toasts, mostrarToast, removerToast }}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast deve ser usado dentro de um ToastProvider');
  }
  return context;
}
