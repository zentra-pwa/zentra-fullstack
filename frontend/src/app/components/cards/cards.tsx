import { type FC, type ReactNode } from "react";

export interface JornadaCardProps {
  titulo: string;
  subtitulo: ReactNode;
  icon:  FC<{ className?: string }>;
  boton: string;
  etiqueta?: string;
  botonSecundario?: string;
  onBotonClick?: () => void;
  onSecundarioClick?: () => void;
}

const LoginIcon = () => (
  <svg
    className="w-[15px] h-[15px]"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
    <polyline points="10 17 15 12 10 7" />
    <line x1="15" y1="12" x2="3" y2="12" />
  </svg>
);

const ArrowRightIcon = () => (
  <svg
    className="w-[15px] h-[15px]"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </svg>
);

const HistoryIcon = () => (
  <svg
    className="w-[15px] h-[15px]"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
    <path d="M12 7v5l3 2" />
  </svg>
);

export function JornadaCard({
  titulo,
  subtitulo,
  icon: Icon,
  boton,
  etiqueta,
  botonSecundario,
  onBotonClick,
  onSecundarioClick,
}: JornadaCardProps) {
  return (
    <article className="w-full bg-white border border-[#eef2f6] rounded-[20px] p-6 shadow-[0_4px_20px_rgba(15,35,60,0.05)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          {etiqueta && (
            <p className="m-0 mb-1.5 text-[11px] font-semibold tracking-[0.04em] uppercase text-slate-600">
              {etiqueta}
            </p>
          )}
          <h2 className="m-0 mb-2 text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-[#0f233c]">
            {titulo}
          </h2>
          <p className="m-0 inline-flex items-center gap-1.5 text-[13px] font-normal text-slate-600">
            <LoginIcon />
            <span>{subtitulo}</span>
          </p>
        </div>

        <div className="w-11 h-11 rounded-[14px] bg-[#cfe7ff] text-[#0f233c] flex items-center justify-center shrink-0">
          {Icon && <Icon className="w-5 h-5" />}
        </div>
      </div>

      <div className="h-px bg-slate-100 my-[18px] mb-4" />

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onBotonClick}
          className="flex-1 h-[42px] px-4 rounded-[10px] bg-[#15304b] hover:bg-[#0f233c] active:scale-[0.99] text-white text-[13.5px] font-medium inline-flex items-center justify-center gap-2 transition cursor-pointer border-0"
        >
          <LoginIcon />
          <span>{boton}</span>
          <ArrowRightIcon />
        </button>

        {botonSecundario && (
          <button
            type="button"
            onClick={onSecundarioClick}
            className="h-[42px] px-3.5 rounded-[10px] bg-[#e2ecff] hover:bg-[#d3e2ff] active:scale-[0.99] text-[#0f233c] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition cursor-pointer border-0"
          >
            <HistoryIcon />
            <span>{botonSecundario}</span>
          </button>
        )}
      </div>
    </article>
  );
}