import type { CSSProperties } from "react";
import { Icon } from "@/components/icon";
import depth from "./desk-depth.module.css";
import s from "./check-paper.module.css";

/**
 * The picture on a check's band (DESK_DEPTH.md): its question paper, with a box for each question. The boxes are empty
 * until the paper is marked, then each is right or not right. The words beside it say all of it, so readers skip it.
 */
export function QuestionPaper({ label, questions, marks, passed, now }: { label: string; questions: number; /** Right or not, a question each, once marked. */ marks?: boolean[]; passed: boolean; /** Marked just now: the stamp comes down. */ now?: boolean }) {
  const sheet = (i: number, lean: number) => ({ "--i": i, "--lean": `${lean}deg` }) as CSSProperties;
  return (
    <div className={s.pose}>
      <span className={`${s.sheet} ${s.under}`} style={sheet(0, 7)} />
      <span className={`${s.sheet} ${s.under}`} style={sheet(1, 3)} />
      <span className={s.sheet} style={sheet(2, 0)}>
        <span className="font-display ml-[13px] mt-2.5 block text-[20px] font-semibold leading-none tracking-[-0.02em] text-[#1b2c66]">{label}</span>
        <span className={`${s.boxes} ${questions <= 10 ? s.lined : questions <= 25 ? s.five : ""}`}>
          {Array.from({ length: questions }, (_, i) => {
            const is = marks ? (marks[i] ? "right" : "wrong") : undefined;
            return <span key={i} className={s.box}><span className={s.tick} data-is={is}>{is && <Icon name={is === "right" ? "check" : "x"} size={9} strokeWidth={4} />}</span></span>;
          })}
        </span>
        {passed && <span className={`${depth.stamp} text-emerald-700`} data-now={now || undefined}>Passed</span>}
      </span>
    </div>
  );
}
