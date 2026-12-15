import type { ButtonHTMLAttributes } from 'react';

export default function CancelButton({
    children,
    className = '',
    ...props
}: ButtonHTMLAttributes<HTMLButtonElement>){
    return(
        <button
        className={`flex h-12 w-full items-center justify-center gap-3 rounded-md
        bg-primary-fixed-dim text-base font-semibold text-on-primary-fixed shadow-md
        cursor-pointer transition-colors hover:bg-secondary-fixed
        disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
        {...props}
        >
        
        {children}
        </button>

    );
}