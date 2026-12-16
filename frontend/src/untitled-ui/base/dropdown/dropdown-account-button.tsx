import { useState } from "react";
import { ChevronDown, HelpCircle, LogOut01, Moon01, Plus, Settings01, User01, UserCircle } from "@untitledui/icons";
import type { Selection } from "react-aria-components";
import { SubmenuTrigger } from "react-aria-components";
import { Button } from "@/untitled-ui/base/buttons/button";
import { Dropdown } from "@/untitled-ui/base/dropdown/dropdown";

export const DropdownAccountButton = () => {
    const [selectedAccount, setSelectedAccount] = useState<Selection>(new Set(["olivia"]));
    const [selectedTheme, setSelectedTheme] = useState<Selection>(new Set(["light-mode"]));

    return (
        <Dropdown.Root>
            <Button
                size="sm"
                className="group"
                color="secondary"
                iconTrailing={(props) => <UserCircle data-icon="trailing" {...props} className="size-6!" />}
            >
                María Hamilton {/* Placeholder name for the account button. In a real application, this would be dynamic based on the logged-in user. */}

            </Button>

            <Dropdown.Popover className="w-60 rounded-b-xl bg-primary-blue-fixed">
                <Dropdown.Menu className="[&_span]:text-on-primary [&_svg]:text-on-primary rounded-b-xl bg-primary-blue ring-1 ring-primary">
                    <Dropdown.Item icon={User01}>
                        Mi Perfil   
                    </Dropdown.Item>
                    <Dropdown.Item icon={Settings01}>
                        Ajustes
                    </Dropdown.Item>
                    
                
                </Dropdown.Menu>
                <div className="flex flex-col gap-3 p-3">
                    <Button size="xs" iconLeading={LogOut01} className="text-center">
                        Cerrar Sesión
                    </Button>
                </div>
            </Dropdown.Popover>
        </Dropdown.Root>
    );
};
