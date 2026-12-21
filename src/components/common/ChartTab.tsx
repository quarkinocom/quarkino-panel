import { useTranslations } from "next-intl";
import React, { useState } from "react";

const ChartTab: React.FC = () => {
  const t = useTranslations("common.charttab");

  const [selected, setSelected] = useState<"optionOne" | "optionTwo" | "optionThree">("optionOne");

  const getButtonClass = (option: "optionOne" | "optionTwo" | "optionThree") =>
    selected === option ? "shadow-theme-xs text-foreground bg-surface" : "text-foreground-subtle";

  return (
    <div className="rounded-panel bg-surface-raised flex items-center gap-0.5 p-0.5">
      <button
        onClick={() => setSelected("optionOne")}
        className={`text-theme-sm rounded-control hover:text-foreground w-full px-3 py-2 font-medium ${getButtonClass(
          "optionOne",
        )}`}
      >
        {t("monthly")}
      </button>

      <button
        onClick={() => setSelected("optionTwo")}
        className={`text-theme-sm rounded-control hover:text-foreground w-full px-3 py-2 font-medium ${getButtonClass(
          "optionTwo",
        )}`}
      >
        {t("quarterly")}
      </button>

      <button
        onClick={() => setSelected("optionThree")}
        className={`text-theme-sm rounded-control hover:text-foreground w-full px-3 py-2 font-medium ${getButtonClass(
          "optionThree",
        )}`}
      >
        {t("annually")}
      </button>
    </div>
  );
};

export default ChartTab;
