export type TipoToast = 'sucesso' | 'erro' | 'aviso' | 'info';

type ToastCallback = (tipo: TipoToast, mensagem: string) => void;

let _mostrarToast: ToastCallback | null = null;

export function registrarToastGlobal(fn: ToastCallback | null): void {
  _mostrarToast = fn;
}

export function mostrarToastGlobal(tipo: TipoToast, mensagem: string): void {
  _mostrarToast?.(tipo, mensagem);
}
