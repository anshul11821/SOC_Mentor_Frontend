// T5.1 (Lab 1.1), copied by hand from backend/_seed/soc_content.json on 24 Dec 2026. Shown by the desk (desk-bento.tsx) and
// the chapter's sheets (chapter-flow.tsx). No answer or key appears here.

/** The ten steps of T5.1: number, type (task-sheet.tsx KIND), points, key result, and the step's opening words. */
export const ROWS: [number, string, number, number, string][] = [
  [1, "Fill in", 4, 1, "Read the handover note and pull out four standing facts before you open any alert."],
  [2, "Fill in", 10, 1, "Move 1 and 2 on ALR-2101. The shift opened at 03:58Z, so that is your \"now\". Work out the queue lag to the nearest minute and read the fields."],
  [3, "Tick all", 10, 1, "Move 3 on ALR-2101. Tick everything that belongs in the entity list."],
  [4, "Write", 20, 1, "Move 4 on ALR-2101. Write the hypothesis pair: one sentence that begins \"True if\" and one that begins \"False if\"."],
  [5, "Choose one", 8, 1, "Move 5 on ALR-2101. Which line of the handover is the prior that bears on this alert?"],
  [6, "Choose one", 6, 1, "Move 6 on ALR-2101. How long do you give it before you escalate or close?"],
  [7, "Verdict", 8, 2, "Now investigate ALR-2101 with the evidence below. Choose the verdict and say whether you would escalate. Tick the techniques the evidence shows, whatever your verdict; choose none only when the activity matches no technique."],
  [8, "Verdict", 9, 2, "Now ALR-2102. Run the ritual on your own, then give your first-impression verdict."],
  [9, "Verdict", 9, 2, "Now ALR-2103. Run the ritual on your own, then give your first-impression verdict."],
  [10, "Write", 16, 3, "Pick the one alert (ALR-2101, ALR-2102 or ALR-2103) where the title and the fields disagreed most."],
];
