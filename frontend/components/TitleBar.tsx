interface TitleBarProps {
  apmId?: string;
  projectName?: string;
  ownerName?: string;
  date?: string;
  score?: string;
  solutionName?: string;
  assessmentType?: string;
  sarId?: string | number;
  cmVul?: string | number;
  scoreColor?: string;
  solutionType?: string;
}

const TitleBar = ({
  apmId,
  projectName,
  ownerName,
  date,
  score,
  solutionName,
  assessmentType,
  sarId,
  cmVul,
  scoreColor,
  solutionType,
}: TitleBarProps) => {
  return (
    <div
      className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 border-l-[6px] border-l-brand-blue dark:border-l-blue-400 flex items-center justify-between shadow-sm"
      style={scoreColor ? { borderLeft: `6px solid ${scoreColor}` } : undefined}
    >
      {apmId && (
        <div className="text-center">
          <p className="text-xl font-bold text-[#2563eb] dark:text-blue-400 mb-1">
            APM ID
          </p>
          <span className="text-md text-[#2563eb] dark:text-slate-200">
            {apmId ?? "—"}
          </span>
        </div>
      )}
      {cmVul ? (
        <div className="text-center">
          <p
            className={`text-xl font-bold text-[#2563eb] dark:text-blue-400 mb-1`}
          >
            Project Name
          </p>
          <h2 className={`text-md text-[#2563eb] dark:text-white`}>
            {projectName ?? "—"}
          </h2>
        </div>
      ) : (
        <div>
          <p
            className={`text-xl font-bold text-brand-blue dark:text-blue-400 mb-1`}
          >
            Project Name{sarId ? ` - (SAR #${sarId})` : ""} &nbsp;
            {solutionType && (
              <span className="inline-block rounded px-2 py-0.5 text-xs 2xl:text-lg font-[700] border bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800">
                {solutionType}
              </span>
            )}
          </p>
          <h2 className={`text-md font-bold text-slate-800 dark:text-white`}>
            {projectName ?? "—"}
          </h2>
        </div>
      )}
      {ownerName && (
        <div className="text-center">
          <p className="text-xl font-bold text-[#2563eb] dark:text-blue-400 mb-1">
            App Owner Name
          </p>
          <span className="text-md text-[#2563eb] dark:text-slate-200">
            {ownerName ?? "—"}
          </span>
        </div>
      )}
      {date && (
        <div className="text-center">
          <p className="text-xl font-bold text-[#2563eb] dark:text-blue-400 mb-1">
            Last SAR Publish Date
          </p>
          <span className="text-md text-[#2563eb] dark:text-slate-200">
            {date ?? "—"}
          </span>
        </div>
      )}
      {score && (
        <div className="text-center">
          <p className="text-xl font-bold text-[#2563eb] dark:text-blue-400 mb-1">
            App Score
          </p>
          <span
            className="text-md font-bold dark:text-slate-200"
            style={{ color: scoreColor }}
          >
            {score ?? "—"}
          </span>
        </div>
      )}
      {solutionName && (
        <div className="text-right">
          <p className="text-xl font-bold text-brand-blue dark:text-blue-400 mb-1">
            Solution Name
          </p>
          <span className="text-md font-bold text-slate-700 dark:text-slate-200">
            {solutionName ?? "—"}
          </span>
        </div>
      )}
      {assessmentType && (
        <div className="text-right">
          <p className="text-xl font-bold text-brand-blue dark:text-blue-400 mb-1">
            Assessment Type
          </p>
          <span className="text-md font-bold text-slate-700 dark:text-slate-200">
            {assessmentType ?? "—"}
          </span>
        </div>
      )}
    </div>
  );
};

export default TitleBar;
