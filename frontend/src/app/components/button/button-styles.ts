const base = 'flex h-14 w-full cursor-pointer items-center justify-center gap-3 rounded-xl text-base font-semibold transition-[background-color,border-color,scale] duration-150 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tertiary'

/** Para enlaces que se ven como botón. */
export const primaryButtonClass = `${base} bg-primary text-on-primary shadow-md hover:bg-primary-container`
export const secondaryButtonClass = `${base} border border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50`
