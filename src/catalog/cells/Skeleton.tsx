import { Skeleton } from "@/components/ui/skeleton";
import { type CatalogRenderer } from "../cell-kit";

export const skeletonCell: CatalogRenderer = ({ variant }) => {
  const animation = (variant.animation ?? "pulse") as "pulse" | "shimmer";
  return (
    <div className="flex w-full gap-3">
      <Skeleton animation={animation} className="rounded-control h-11 w-11" />
      <div className="flex-1 space-y-2 py-0.5">
        <Skeleton animation={animation} className="h-4 w-32" />
        <Skeleton animation={animation} className="h-3 w-48" />
      </div>
    </div>
  );
};
