import { useTranslations } from "next-intl";
import React, { useState } from "react";

const ChartTab: React.FC = () => {
  const t = useTranslations("common.charttab");

  const [selected, setSelected] = useState<"optionOne" | "optionTwo" | "optionThree">("optionOne");

  const getButtonClass = (option: "optionOne" | "optionTwo" | "optionThree") =>
    selected === option
      ? "shadow-theme-xs text-gray-900 dark:text-white bg-white dark:bg-gray-800"
      : "text-gray-500 dark:text-gray-400";

  return (
    <div className="rounded-panel flex items-center gap-0.5 bg-gray-100 p-0.5 dark:bg-gray-900">
      <button
        onClick={() => setSelected("optionOne")}
        className={`text-theme-sm rounded-control w-full px-3 py-2 font-medium hover:text-gray-900 dark:hover:text-white ${getButtonClass(
          "optionOne",
        )}`}
      >
        {t("monthly")}
      </button>

      <button
        onClick={() => setSelected("optionTwo")}
        className={`text-theme-sm rounded-control w-full px-3 py-2 font-medium hover:text-gray-900 dark:hover:text-white ${getButtonClass(
          "optionTwo",
        )}`}
      >
        {t("quarterly")}
      </button>

      <button
        onClick={() => setSelected("optionThree")}
        className={`text-theme-sm rounded-control w-full px-3 py-2 font-medium hover:text-gray-900 dark:hover:text-white ${getButtonClass(
          "optionThree",
        )}`}
      >
        {t("annually")}
      </button>
    </div>
  );
};

export default ChartTab;
