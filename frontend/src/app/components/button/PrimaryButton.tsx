import type { ButtonHTMLAttributes } from 'react';

export default function PrimaryButton({
    children,
    className = '',
    ...props
}: ButtonHTMLAttributes<HTMLButtonElement>){
    return(
        <button
        className={`flex h-12 w-full items-center justify-center gap-3 rounded-xl
        bg-primary text-base font-semibold text-on-primary shadow-md
        cursor-pointer transition-colors hover:bg-primary-container
        disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
        {...props}
        >
        
        {children}
        </button>

    );
}