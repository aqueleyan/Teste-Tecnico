'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Toast } from '@/contexts/ToastContext';
import { TipoToast } from '@/lib/toast-global';

interface Props {
  toast: Toast;
  onRemover: (id: string) => void;
}

const ESTILOS: Record<TipoToast, { container: string; icone: string }> = {
  sucesso: {
    container: 'bg-green-50 border-green-300 text-green-800',
    icone: 'text-green-500',
  },
  erro: {
    container: 'bg-red-50 border-red-300 text-red-800',
    icone: 'text-red-500',
  },
  aviso: {
    container: 'bg-yellow-50 border-yellow-300 text-yellow-800',
    icone: 'text-yellow-500',
  },
  info: {
    container: 'bg-blue-50 border-blue-300 text-blue-800',
    icone: 'text-blue-500',
  },
};

function Icone({ tipo }: { tipo: TipoToast }) {
  const cls = "h-5 w-5 flex-shrink-0";

  switch (tipo) {
    case 'sucesso':
      return (
        <svg className={cls} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
        </svg>
      );
    case 'erro':
      return (
        <svg className={cls} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
        </svg>
      );
    case 'aviso':
      return (
        <svg className={cls} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 6a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 6zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
        </svg>
      );
    case 'info':
      return (
        <svg className={cls} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z" clipRule="evenodd" />
        </svg>
      );
  }
}

export default function ToastItem({ toast, onRemover }: Props) {
  const [visivel, setVisivel] = useState(false);
  const [pausado, setPausado] = useState(false);
  const tempoRestanteRef = useRef(toast.duracaoMs);
  const inicioRef = useRef(Date.now());
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  const fechar = useCallback(() => {
    setVisivel(false);
    setTimeout(() => onRemover(toast.id), 300);
  }, [onRemover, toast.id]);

  // Animação de entrada
  useEffect(() => {
    const frame = requestAnimationFrame(() => setVisivel(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Timer com suporte a pausa
  useEffect(() => {
    if (pausado) {
      clearTimeout(timerRef.current);
      tempoRestanteRef.current -= Date.now() - inicioRef.current;
      return;
    }

    inicioRef.current = Date.now();
    timerRef.current = setTimeout(fechar, tempoRestanteRef.current);

    return () => clearTimeout(timerRef.current);
  }, [pausado, fechar]);

  const estilo = ESTILOS[toast.tipo];
  const ariaRole = toast.tipo === 'erro' || toast.tipo === 'aviso' ? 'alert' : 'status';
  const ariaLive = toast.tipo === 'erro' || toast.tipo === 'aviso' ? 'assertive' : 'polite';

  return (
    <div
      role={ariaRole}
      aria-live={ariaLive}
      aria-atomic="true"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      className={`
        pointer-events-auto w-80 overflow-hidden rounded-lg border shadow-lg
        transition-all duration-300 ease-in-out
        ${estilo.container}
        ${visivel ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'}
      `}
    >
      <div className="flex items-start gap-3 p-4">
        <span className={estilo.icone}>
          <Icone tipo={toast.tipo} />
        </span>
        <p className="flex-1 text-sm font-medium">{toast.mensagem}</p>
        <button
          onClick={fechar}
          aria-label="Fechar notificação"
          className="flex-shrink-0 rounded-md p-1 opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-current"
        >
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
          </svg>
        </button>
      </div>

      {/* Barra de progresso */}
      <div className="h-1 w-full bg-current opacity-10">
        <div
          className={`h-full bg-current opacity-30 toast-progresso ${pausado ? 'toast-pausado' : ''}`}
          style={{ animationDuration: `${toast.duracaoMs}ms` }}
        />
      </div>
    </div>
  );
}
