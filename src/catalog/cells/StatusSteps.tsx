import { sampleStages } from "@/catalog/fixtures";
import { StatusSteps } from "@/components/ui/status-steps";
import { is, type CatalogRenderer } from "../cell-kit";

export const statusStepsCell: CatalogRenderer = ({ state, variant, t }) => {
  const steps = is(state, "minimal")
    ? sampleStages.slice(0, 2)
    : is(state, "long")
      ? sampleStages.map((step) => ({
          ...step,
          description: `${step.description ?? step.label} ${step.label} ${step.label} ${step.label}`,
        }))
      : sampleStages;
  return (
    <StatusSteps
      label={t("stages")}
      orientation={(variant.orientation ?? "horizontal") as "horizontal"}
      current="running"
      steps={
        is(state, "error")
          ? steps.map((step) =>
              step.id === "running" ? { ...step, state: "failed" as const } : step,
            )
          : steps
      }
      className="w-full"
    />
  );
};
