import toast from "react-hot-toast";

export async function downloadExcelFile(fetchBlob, filename) {
  try {
    const blob = await fetchBlob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    toast.success("Excel exported successfully");
  } catch (err) {
    toast.error(err?.response?.data?.detail || "Failed to export Excel");
  }
}
