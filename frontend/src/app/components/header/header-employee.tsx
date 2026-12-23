import { HeaderNavigationBase } from "@/untitled-ui/application/app-navigation/header-navigation";
import { Home05, File06 } from "@untitledui/icons";

const simpleItems = [
    { label: "Inicio", href: "/", icon: Home05 },
    { label: "Mi Solicitud", href: "/dashboard", icon: File06 },
];

export const HeaderNavigationSimpleDemo = () => (
    <HeaderNavigationBase  
        activeUrl="/"
         items={simpleItems} 
    />
);