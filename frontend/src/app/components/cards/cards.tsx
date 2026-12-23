// Importa los tipos de React para componentes (FC) y contenido renderizable (ReactNode)
import { type FC, type ReactNode } from "react";
// Botón principal reutilizable
import {PrimaryButton} from "../button/PrimaryButton";

// Tipo para los iconos: componentes que pueden recibir clases CSS
type IcontType = FC<{ className?: string }>;


// Props que puede recibir la tarjeta (las que tienen "?" son opcionales)
export interface JornadaCardProps {
  titulo: string;              // Texto grande principal
  subtitulo: ReactNode;        // Texto pequeño debajo del título
  icon?: {                     // Iconos opcionales
    cuadrito?: IcontType;      // Icono del recuadro azul
    subtitulo?: IcontType;     // Icono junto al subtítulo
    boton?: IcontType;         // Icono del botón
  } 
  boton?: string;              // Texto del botón; si no se pasa, no hay botón
  etiqueta: string;            // Texto en mayúsculas encima del título
  onBotonClick?: () => void;   // Función al hacer clic en el botón
  onSecundarioClick?: () => void; // Para una acción secundaria (aún sin usar)
}


// Componente de la tarjeta; recibe las props por desestructuración
export function JornadaCard({
  titulo,
  subtitulo,
  icon: Icon,                  // Renombra "icon" a "Icon"
  etiqueta,
  boton,
  onBotonClick,

}: JornadaCardProps) {
    // Extrae cada icono en mayúscula para usarlo como componente en JSX
    const IconCuadrito = Icon?.cuadrito;
    const IconSubtitulo = Icon?.subtitulo;
    const IconBoton = Icon?.boton;

  return (
    // Contenedor principal: fondo blanco, bordes redondeados y sombra suave
    <article className="w-full bg-white border border-[#eef2f6] rounded-[20px] p-6 shadow-[0_4px_20px_rgba(15,35,60,0.05)]">
      {/* Encabezado: textos a la izquierda e icono a la derecha */}
      <div className="flex items-start justify-between gap-4">
        <div>
          {/* Etiqueta: solo se muestra si tiene texto */}
          {etiqueta && (
            <p className="m-0 mb-1.5 text-[11px] font-semibold tracking-[0.04em] uppercase text-slate-600">
              {etiqueta}
            </p>
          )}
          {/* Título principal */}
          <h2 className="m-0 mb-2 text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-[#43474D]">
            {titulo}
          </h2>
          {/* Subtítulo con icono opcional */}
          <p className="m-0 inline-flex items-center gap-1.5 text-[13px] font-normal text-slate-600">
            {IconSubtitulo && <IconSubtitulo className="w-5 h-5" />}
            <span>{subtitulo}</span>
          </p>
        </div>

        {/* Recuadro azul con el icono decorativo */}
        <div className="w-11 h-11 rounded-[14px] bg-[#cfe7ff] text-[#0f233c] flex items-center justify-center shrink-0">
          {IconCuadrito && <IconCuadrito className="w-5 h-5" />}
        </div>
      </div>

      {/* Zona del botón: solo aparece si se pasa la prop "boton" */}
      {boton && (
        <>
          {/* Línea divisoria */}
          <div className="h-px bg-slate-100 my-[18px] mb-4" />

          {/* Botón principal con su texto, icono y acción */}
          <div className="flex items-center gap-2.5">
            <PrimaryButton titulo={boton} icon={IconBoton} onClick={onBotonClick} />
          </div>
        </>
      )}
    </article>
  );
}