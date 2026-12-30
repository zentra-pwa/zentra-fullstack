const base = 'flex h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-xl text-sm font-semibold transition-[background-color,border-color,scale] duration-150 ease-out active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tertiary'

/** Para enlaces que se ven como botón. */
export const primaryButtonClass = `${base} bg-primary-container text-on-primary-container shadow-lg hover:bg-[#122B43]`
export const emptyButtonClass = `${base} border border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50`
