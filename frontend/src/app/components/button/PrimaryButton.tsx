import { type FC, type ButtonHTMLAttributes } from 'react';

type IconType = FC<{ className?: string }>; 

export interface PrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    titulo: string;
    icon?: IconType;
    onBotonClick?: () => void;
}

export function PrimaryButton({
    titulo,
    icon: Icon,
    onBotonClick,
    className = '',
    ...props
}: PrimaryButtonProps)  {
    return(
        <button
        className={`flex h-12 w-full active:scale-[0.99] inline-flex items-center justify-center gap-3 rounded-[10px]
        bg-primary-container text-base font-medium text-on-primary-container shadow-md
        cursor-pointer transition-colors hover:bg-[#0f233c]
        disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
        {...props}
        onClick={onBotonClick}
        >
            {titulo}
            {Icon && <Icon className="w-5 h-5" />}

        </button>

    );
}