import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Segmented from "./ui/Segmented";

/**
 * Admin ⇄ PM switch, shown only to HR users (who hold a combined role with access
 * to both portals). Reads the role in an effect so SSR and the first client render
 * agree (no hydration mismatch).
 */
export default function PortalSwitcher() {
  const location = useLocation();
  const navigate = useNavigate();
  const [role, setRole] = useState(null);

  useEffect(() => {
    setRole(localStorage.getItem("role"));
  }, []);

  if (role !== "hr") return null;

  const onPm = location.pathname.startsWith("/pm");
  return (
    <Segmented
      label="HR: switch portal"
      size="sm"
      value={onPm ? "pm" : "admin"}
      onChange={(portal) => navigate(`/${portal}/dashboard`)}
      items={[
        { key: "admin", label: "Admin" },
        { key: "pm", label: "PM" },
      ]}
    />
  );
}
