import { samplePerson, sampleMenuItems } from "@/catalog/fixtures";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { is, type CatalogRenderer } from "../cell-kit";

export const dropdownMenuCell: CatalogRenderer = ({ state, t }) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="outline" size="sm">
        {t("actions")}
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start">
      {/* The header appearance, on the thing it was added for: a person's name
          is not an eyebrow, and uppercasing one is a decision about somebody's
          name that Persian cannot even express. */}
      <DropdownMenuLabel appearance="header">{samplePerson.name}</DropdownMenuLabel>
      <DropdownMenuSeparator />
      {(is(state, "long")
        ? Array.from({ length: 30 }, (_, i) => `Item ${i + 1}`)
        : sampleMenuItems
      ).map((label) => (
        <DropdownMenuItem key={label} disabled={is(state, "disabled")}>
          {label}
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
      {/* In the cell rather than behind a variant axis: a destructive command
          is a command that sits *beside* the ordinary ones, and a matrix that
          rendered a menu of nothing but deletions would be showing the colour
          rather than the contrast that is the point of it. */}
      <DropdownMenuItem variant="destructive" disabled={is(state, "disabled")}>
        {t("delete")}
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
);
