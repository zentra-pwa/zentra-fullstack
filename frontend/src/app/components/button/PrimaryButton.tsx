import type { ButtonHTMLAttributes } from 'react';

export default function PrimaryButton({
    children,
    className = '',
    ...props
}: ButtonHTMLAttributes<HTMLButtonElement>){
    return(
        <button
        className={`flex h-14 w-full items-center justify-center gap-3 rounded-xl
        bg-primary text-base font-semibold text-on-primary shadow-md
        cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-container active:scale-[0.98] disabled:active:scale-100
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tertiary
        disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
        {...props}
        >
        
        {children}
        </button>

    );
}
