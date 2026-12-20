import Avatar from "@/components/ui/avatar";
import { samplePerson } from "@/catalog/fixtures";
import { is, type CatalogRenderer } from "../cell-kit";

export const avatarCell: CatalogRenderer = ({ state, variant, t }) => {
  const status = (variant.status ?? "none") as "online" | "offline" | "busy" | "none";
  const shared = {
    name: samplePerson.name,
    // `empty` is a person with no photo — the normal case for an avatar, and
    // the one that used to throw. It is not an error state.
    src: is(state, "empty") ? null : samplePerson.avatar,
    size: (variant.size ?? "medium") as "medium",
  };
  return status === "none" ? (
    <Avatar {...shared} />
  ) : (
    <Avatar {...shared} status={status} statusLabel={t(`status-${status}`)} />
  );
};
