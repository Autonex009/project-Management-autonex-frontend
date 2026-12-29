import * as XLSX from "xlsx";

export const newId = (prefix) => `${prefix}_${Math.random().toString(36).slice(2, 8)}`;

/** Saves a sample spreadsheet that shows the columns an import needs. */
export function downloadTemplate() {
  const sheet = XLSX.utils.json_to_sheet([
    {
      category: "Core Grammar",
      question: "Which sentence uses Present Perfect tense correctly?",
      option_a: "She has finished the annotation batch.",
      option_b: "She finish the annotation batch yesterday.",
      option_c: "She is finished tomorrow.",
      option_d: "She was finish the work.",
      correct: "A",
      marks: 1,
      explanation: "Has + past participle denotes Present Perfect.",
    },
  ]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Questions");
  XLSX.writeFile(book, "assessment_questions_template.xlsx");
}

/** "B", "1" (counted from 0) or the answer's own text -> its position. */
function correctIndex(value, options) {
  const text = String(value ?? "A").trim();
  const letter = { A: 0, B: 1, C: 2, D: 3 }[text.toUpperCase()];
  if (letter !== undefined && letter < options.length) return letter;
  if (/^\d+$/.test(text)) return Number(text) < options.length ? Number(text) : 0;
  return Math.max(0, options.findIndex((o) => o.toLowerCase() === text.toLowerCase()));
}

/** Reads the first sheet of a file: [{ group, question }], or null when it has no rows. */
export async function readQuestions(file) {
  const book = XLSX.read(await file.arrayBuffer());
  const rows = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]]);
  if (!rows.length) return null;
  return rows.flatMap((row) => {
    const text = String(row.question ?? row.Question ?? "").trim();
    const options = ["A", "B", "C", "D"]
      .map((l) => row[`option_${l.toLowerCase()}`] ?? row[`Option${l}`] ?? row[`Option ${l}`] ?? row[l])
      .filter((v) => v !== undefined && String(v).trim() !== "")
      .map((v) => String(v).trim());
    if (!text || options.length < 2) return [];
    return [
      {
        group: String(row.category ?? row.Category ?? row.group ?? "Imported").trim() || "Imported",
        question: {
          question_id: newId("q"),
          question: text,
          options,
          correct_index: correctIndex(row.correct ?? row.Correct ?? row.answer, options),
          marks: Math.max(0.5, Number(row.marks ?? row.Marks ?? 1) || 1),
          explanation: String(row.explanation ?? row.Explanation ?? "").trim(),
        },
      },
    ];
  });
}
