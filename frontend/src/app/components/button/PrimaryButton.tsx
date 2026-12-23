import { type FC, type ButtonHTMLAttributes, type ReactNode } from 'react';

type IconType = FC<{ className?: string }>; 

export interface PrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    titulo?: string;
    children?: ReactNode;
    icon?: IconType;
    onBotonClick?: () => void;
}

export function PrimaryButton({
    titulo,
    children,
    icon: Icon,
    onBotonClick,
    className = '',
    ...props
}: PrimaryButtonProps)  {
    return(
        <button
        className={`flex h-12 w-full active:scale-[0.99] inline-flex items-center justify-center gap-3 rounded-[10px]
        bg-primary-container text-sm font-medium text-on-primary-container shadow-lg
        cursor-pointer hover:bg-[#122B43] transition
        disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
        {...props}
        onClick={onBotonClick}
        >
            {children ?? titulo}
            {Icon && <Icon className="w-4 h-4" />}

        </button>

    );
}
