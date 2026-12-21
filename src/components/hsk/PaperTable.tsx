// The CTI paper for one level, as a table. Every number comes from LEVEL_FACTS (CTI, read 21 Dec 2026), with its source link.
import { CHECKED_ON } from "@/lib/hsk/facts";
import { SKILL_LABEL, type LevelMeta } from "@/lib/hsk/levels";

export function PaperTable({ level }: { level: LevelMeta }) {
  const f = level.facts;
  return (
    <div className="space-y-4">
      <div className="max-w-full overflow-x-auto">
        <table className="w-full min-w-0 border-collapse text-left text-sm">
          <caption className="mb-2 text-left text-base font-semibold text-almi-ink">
            {level.name}: {f.totalItems} questions, {f.totalMinutes} minutes
          </caption>
          <thead>
            <tr className="border-b border-almi-ink/15 text-almi-ink">
              <th className="py-2 pr-3">Part</th>
              <th className="py-2 pr-3">Questions</th>
              <th className="py-2">Minutes</th>
            </tr>
          </thead>
          <tbody>
            {f.papers.map((p) => (
              <tr key={p.skill} className="border-b border-almi-ink/10 align-top">
                <td className="py-2 pr-3 font-semibold text-almi-ink">
                  {SKILL_LABEL[p.skill]}
                  <span className="block text-xs font-normal text-almi-text-muted">{p.sections.map((s) => `${s.name}: ${s.items}`).join(" · ")}</span>
                </td>
                <td className="py-2 pr-3">{p.items}</td>
                <td className="py-2">{p.minutes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="list-disc space-y-1 pl-5 text-sm text-almi-text">
        {f.answerSheetMinutes ? <li>Plus {f.answerSheetMinutes} minutes to transfer the listening answers to the answer sheet.</li> : null}
        {f.maxScore ? <li>Maximum score {f.maxScore}{f.passMark ? `; a total of ${f.passMark} is the passing mark` : ""}.</li> : null}
      </ul>
      {f.speaking ? (
        <div className="rounded-xl bg-almi-bg p-4 text-sm text-almi-text">
          <p className="font-semibold text-almi-ink">
            HSK ({level.name.replace("HSK ", "Level ")}) Speaking, a separate test: {f.speaking.totalItems} questions, {f.speaking.minutes} minutes
          </p>
          <p className="mt-1">{f.speaking.sections.map((s) => `${s.name}: ${s.items}`).join(" · ")}</p>
          <p className="mt-1">Maximum score {f.speaking.maxScore}; {f.speaking.passMark} is the passing mark.</p>
          <p className="mt-1 text-xs">
            Source: <a className="underline" href={f.speaking.source} rel="noopener">{f.speaking.source}</a>
          </p>
        </div>
      ) : null}
      <p className="text-xs text-almi-text-muted">
        Source: <a className="underline" href={f.source} rel="noopener">{f.source}</a> (CTI), read {CHECKED_ON}. Check CTI&apos;s site before you book: CTI can change the format.
      </p>
    </div>
  );
}
