import { useState } from "react";
import { Lock, IndianRupee, CalendarClock, History } from "lucide-react";
import { payrollApi } from "../services/api";
import Tabs from "../components/ui/Tabs";
import PayTab from "./PayTab";
import PayrollHistoryTab from "./PayrollHistoryTab";
import PayrollPage from "./PayrollPage";
import { usePayrollStore } from "../store/usePayrollStore";

/**
 * Payroll shell — three tabs:
 * • Pay → ground-truth salary records (source data) [PayTab]
 * • Monthly pay → derived monthly salary calculation [PayrollPage]
 * • History → finalized and draft payroll runs [PayrollHistoryTab]
 *
 * The payroll passcode gate lives here so all tabs are unlocked once.
 */
const TABS = [
  { key: "pay", label: "Pay", icon: IndianRupee },
  { key: "monthly", label: "Monthly pay", icon: CalendarClock },
  { key: "history", label: "History", icon: History },
];

const PayrollTabs = () => {
  const [active, setActive] = useState("pay");
  const setPayrollMonth = usePayrollStore((state) => state.setMonth);
  const setAutoGenerate = usePayrollStore((state) => state.setAutoGenerate);

  const [unlocked, setUnlocked] = useState(
    !!sessionStorage.getItem("payroll_passcode"),
  );
  const [passcodeInput, setPasscodeInput] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState("");

  const handleUnlock = async (e) => {
    e.preventDefault();
    setUnlocking(true);
    setUnlockError("");
    sessionStorage.setItem("payroll_passcode", passcodeInput);
    try {
      await payrollApi.getSalaries();
      setUnlocked(true);
      setPasscodeInput("");
    } catch (err) {
      sessionStorage.removeItem("payroll_passcode");
      const status = err.response?.status;
      if (status === 401) {
        setUnlockError("Incorrect payroll passcode.");
      } else if (status === 403) {
        setUnlockError("Your account does not have access to payroll.");
      } else {
        setUnlockError("Could not verify the passcode. Please try again.");
      }
    } finally {
      setUnlocking(false);
    }
  };

  const handleLock = () => {
    sessionStorage.removeItem("payroll_passcode");
    setUnlocked(false);
  };

  if (!unlocked) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <form
          onSubmit={handleUnlock}
          className="w-full max-w-sm bg-white rounded-2xl border border-line p-6 space-y-4"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-brand-soft">
              <Lock className="w-5 h-5 text-brand" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-ink">
                Payroll is protected
              </h2>
              <p className="text-sm text-muted">
                Enter the payroll passcode to continue.
              </p>
            </div>
          </div>
          <input
            type="password"
            autoFocus
            value={passcodeInput}
            onChange={(e) => setPasscodeInput(e.target.value)}
            placeholder="Payroll passcode"
            className="w-full px-3 py-2 border border-line rounded-lg text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
          />
          {unlockError && <p className="text-sm text-red-600">{unlockError}</p>}
          <button
            type="submit"
            disabled={unlocking || !passcodeInput}
            className="w-full px-4 py-2 bg-brand text-white rounded-lg text-sm font-semibold hover:bg-brand-dark disabled:opacity-50"
          >
            {unlocking ? "Checking…" : "Unlock"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Tabs
        items={TABS}
        value={active}
        onChange={setActive}
        right={
          <button
            type="button"
            onClick={handleLock}
            title="Lock payroll"
            className="inline-flex h-[34px] items-center gap-1.5 rounded-control border border-line bg-white px-3 text-[13px] font-semibold text-ink transition-colors hover:bg-surface-head"
          >
            <Lock className="h-[14px] w-[14px] text-muted" strokeWidth={2} />
            Lock
          </button>
        }
      />

      {active === "pay" ? (
        <PayTab />
      ) : active === "history" ? (
        <PayrollHistoryTab
          onViewDetails={(month) => {
            setPayrollMonth(month);
            setAutoGenerate(true);
            setActive("monthly");
          }}
        />
      ) : (
        <PayrollPage />
      )}
    </div>
  );
};

export default PayrollTabs;
