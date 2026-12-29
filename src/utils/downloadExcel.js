/** Saves rows (plain objects) as an .xlsx file. `widths` are column widths in characters. */
export async function downloadExcel({ rows, widths = [], sheetName = "Sheet1", fileName }) {
  const XLSX = await import("xlsx");
  const sheet = XLSX.utils.json_to_sheet(rows);
  if (widths.length) sheet["!cols"] = widths.map((wch) => ({ wch }));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, sheetName);
  XLSX.writeFile(book, fileName);
}
