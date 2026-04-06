'use client';

interface Props {
  paginaAtual: number;
  totalPaginas: number;
  onMudar: (pagina: number) => void;
}

export default function Paginacao({ paginaAtual, totalPaginas, onMudar }: Props) {
  if (totalPaginas <= 1) return null;

  const paginas: number[] = [];
  for (let i = 1; i <= totalPaginas; i++) {
    paginas.push(i);
  }

  return (
    <nav className="flex items-center justify-center gap-2" aria-label="Paginação">
      <button
        onClick={() => onMudar(paginaAtual - 1)}
        disabled={paginaAtual === 1}
        className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Anterior
      </button>

      {paginas.map((pagina) => (
        <button
          key={pagina}
          onClick={() => onMudar(pagina)}
          className={`h-9 w-9 rounded-lg text-sm font-medium ${
            pagina === paginaAtual
              ? 'bg-blue-700 text-white'
              : 'border border-gray-300 text-gray-700 hover:bg-gray-100'
          }`}
        >
          {pagina}
        </button>
      ))}

      <button
        onClick={() => onMudar(paginaAtual + 1)}
        disabled={paginaAtual === totalPaginas}
        className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Próximo
      </button>
    </nav>
  );
}
