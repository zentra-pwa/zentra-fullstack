import { type FC, type ReactNode } from "react";
import {PrimaryButton} from "../button/PrimaryButton";

type IcontType = FC<{ className?: string }>;


export interface JornadaCardProps {
  titulo: string;
  subtitulo: ReactNode;
  icon?: {
    cuadrito?: IcontType;
    subtitulo?: IcontType; 
    boton?: IcontType;
  } 
  boton?: string;
  etiqueta: string;
  onBotonClick?: () => void;
  onSecundarioClick?: () => void;
}


export function JornadaCard({
  titulo,
  subtitulo,
  icon: Icon,
  etiqueta,

}: JornadaCardProps) {
    const IconCuadrito = Icon?.cuadrito;
    const IconSubtitulo = Icon?.subtitulo;
    const IconBoton = Icon?.boton;

  return (
    <article className="w-full bg-white border border-[#eef2f6] rounded-[20px] p-6 shadow-[0_4px_20px_rgba(15,35,60,0.05)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          {etiqueta && (
            <p className="m-0 mb-1.5 text-[11px] font-semibold tracking-[0.04em] uppercase text-slate-600">
              {etiqueta}
            </p>
          )}
          <h2 className="m-0 mb-2 text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-[#43474D]">
            {titulo}
          </h2>
          <p className="m-0 inline-flex items-center gap-1.5 text-[13px] font-normal text-slate-600">
            {IconSubtitulo && <IconSubtitulo className="w-5 h-5" />}
            <span>{subtitulo}</span>
          </p>
        </div>

        <div className="w-11 h-11 rounded-[14px] bg-[#cfe7ff] text-[#0f233c] flex items-center justify-center shrink-0">
          {IconCuadrito && <IconCuadrito className="w-5 h-5" />}
        </div>
      </div>

      <div className="h-px bg-slate-100 my-[18px] mb-4" />

      <div className="flex items-center gap-2.5">
        
        <PrimaryButton titulo="Registrar entrada" icon = {IconBoton} />
          
      </div>
    </article>
  );
}