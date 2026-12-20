import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarTrigger,
} from "@/components/ui/menubar";
import { is, type CatalogRenderer } from "../cell-kit";

export const menubarCell: CatalogRenderer = ({ state }) => (
  <Menubar>
    {["File", "Edit"].map((label) => (
      <MenubarMenu key={label}>
        <MenubarTrigger>{label}</MenubarTrigger>
        <MenubarContent>
          <MenubarItem disabled={is(state, "disabled")}>New</MenubarItem>
        </MenubarContent>
      </MenubarMenu>
    ))}
  </Menubar>
);
