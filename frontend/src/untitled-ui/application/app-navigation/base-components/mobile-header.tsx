import type { PropsWithChildren, ReactNode } from "react";
import { X as CloseIcon, Menu02 } from "@untitledui/icons";
import {
    Button as AriaButton,
    Dialog as AriaDialog,
    DialogTrigger as AriaDialogTrigger,
    Modal as AriaModal,
    ModalOverlay as AriaModalOverlay,
} from "react-aria-components";
import { cx } from "@/utils/cx";

type MobileNavigationHeaderProps = PropsWithChildren<{
    /** Actions shown next to the menu button (e.g. notifications). */
    actions?: ReactNode;
}>;

export const MobileNavigationHeader = ({ children, actions }: MobileNavigationHeaderProps) => {
    return (
        <AriaDialogTrigger>
            <header className="nav-zentra flex h-16 items-center justify-between rounded-b-2xl border-b border-secondary bg-primary pr-3 pl-4 lg:hidden">
                <a aria-label="Go to homepage" href="/" className="rounded-xs outline-focus-ring focus-visible:outline-2 focus-visible:outline-offset-2">
                    <img src="/imagotipo-header.svg" alt="Zentra" className="h-8" />
                </a>

                
                <div className="flex items-center gap-1">
                    {actions}

                    <AriaButton
                        aria-label="Expand navigation menu"
                        className="group flex cursor-pointer items-center justify-center rounded-lg p-2 text-white outline-focus-ring hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                        <Menu02 className="size-6 transition duration-200 ease-in-out group-aria-expanded:opacity-0" />
                        <CloseIcon className="absolute size-6 opacity-0 transition duration-200 ease-in-out group-aria-expanded:opacity-100" />
                    </AriaButton>
                </div>*
            </header>

            <AriaModalOverlay
                isDismissable
                className={({ isEntering, isExiting }) =>
                    cx(
                        "fixed inset-0 z-50 cursor-pointer bg-overlay/70 pr-16 backdrop-blur-md lg:hidden",
                        isEntering && "duration-300 ease-in-out animate-in fade-in",
                        isExiting && "duration-200 ease-in-out animate-out fade-out",
                    )
                }
            >
                {({ state }) => (
                    <>
                        <AriaButton
                            aria-label="Close navigation menu"
                            onPress={() => state.close()}
                            className="fixed top-2.5 right-3 flex cursor-pointer items-center justify-center rounded-lg p-2 text-fg-white/70 outline-focus-ring hover:bg-white/10 hover:text-fg-white focus-visible:outline-2 focus-visible:outline-offset-2"
                        >
                            <CloseIcon className="size-6" />
                        </AriaButton>

                        <AriaModal className="w-full max-w-74 cursor-auto will-change-transform">
                            <AriaDialog className="h-dvh outline-hidden focus:outline-hidden">{children}</AriaDialog>
                        </AriaModal>
                    </>
                )}
            </AriaModalOverlay>
        </AriaDialogTrigger>
    );
};