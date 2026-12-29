import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { referralApi } from "../../services/api";
import Button from "../../components/ui/Button";
import toast from "react-hot-toast";
import StatusBadge from "../../components/referrals/StatusBadge";
import {
  Users,
  Users2,
  UserPlus,
  Plus,
  Trash2,
  Clock,
  Search,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Linkedin,
  Phone,
  Mail,
  Download,
  Send,
} from "lucide-react";
import Dropdown from "../../components/ui/Dropdown";
import Modal from "../../components/ui/Modal";
import StatCard from "../../components/dashboard/StatCard";

const POSITIONS = [
  "Annotator",
  "Developer",
  "QA Engineer",
  "Reviewer",
  "Program Manager",
  "Data Scientist",
  "ML Engineer",
  "DevOps Engineer",
  "UI/UX Designer",
  "Other",
];

const DEPARTMENTS = [
  "Engineering",
  "Product",
  "Design",
  "Operations",
  "Data",
  "Other",
];

const RELATIONSHIPS = [
  "Former colleague",
  "University friend",
  "Professional contact",
  "Friend",
  "Family",
  "Other",
];

const emptyForm = {
  candidate_name: "",
  candidate_email: "",
  candidate_phone: "",
  candidate_linkedin: "",
  position_applied: "",
  department: "",
  relationship: "",
  note: "",
};

const HOW_IT_WORKS_STEPS = [
  {
    step: 1,
    icon: UserPlus,
    boxCls: "bg-indigo-50 text-brand",
    title: "Share their details",
    description: "It needs a name, an email and a position",
  },
  {
    step: 2,
    icon: Users,
    boxCls: "bg-amber-50 text-amber-600",
    title: "The hiring team reviews",
    description: "They may set up an interview",
  },
  {
    step: 3,
    icon: CheckCircle2,
    boxCls: "bg-emerald-50 text-emerald-600",
    title: "You see the result",
    description: "The status updates on this page",
  },
];

const EmployeeReferralsPage = () => {
  const queryClient = useQueryClient();

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [expandedId, setExpandedId] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: referrals = [], isLoading } = useQuery({
    queryKey: ["referrals", "mine"],
    queryFn: () => referralApi.getAll(),
  });

  const createMutation = useMutation({
    mutationFn: referralApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries(["referrals"]);
      toast.success("Referral submitted! We'll keep you updated.");
      setForm(emptyForm);
      setShowForm(false);
    },
    onError: (err) =>
      toast.error(err.response?.data?.detail || "Failed to submit referral"),
  });

  const deleteMutation = useMutation({
    mutationFn: referralApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries(["referrals"]);
      toast.success("Referral withdrawn");
      setDeleteConfirm(null);
    },
    onError: (err) =>
      toast.error(err.response?.data?.detail || "Failed to withdraw referral"),
  });

  const validate = () => {
    const e = {};
    if (!form.candidate_name.trim()) e.candidate_name = "Required";
    if (!form.candidate_email.trim()) e.candidate_email = "Required";
    else if (!/\S+@\S+\.\S+/.test(form.candidate_email))
      e.candidate_email = "Invalid email";
    if (!form.position_applied) e.position_applied = "Required";
    if (!form.relationship) e.relationship = "Required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    createMutation.mutate({
      ...form,
      candidate_email: form.candidate_email.trim().toLowerCase(),
      candidate_phone: form.candidate_phone || null,
      candidate_linkedin: form.candidate_linkedin || null,
      department: form.department || null,
      note: form.note || null,
    });
  };

  const field = (name, value) =>
    setForm((prev) => ({ ...prev, [name]: value }));

  const inputCls = (name) =>
    `w-full h-[38px] rounded-control border px-3 text-[13px] bg-white text-ink outline-none transition-all ${
      errors[name]
        ? "border-rose-300 focus:ring-2 focus:ring-rose-100"
        : "border-line focus:border-brand focus:ring-2 focus:ring-brand/15"
    }`;

  const filteredReferrals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return referrals;
    return referrals.filter((r) =>
      [
        r.candidate_name,
        r.candidate_email,
        r.position_applied,
        r.department,
        r.status,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [referrals, searchQuery]);

  const handleExportCsv = () => {
    if (!referrals.length) {
      toast("No referrals to export yet");
      return;
    }
    const headers = [
      "Candidate Name",
      "Email",
      "Phone",
      "Position",
      "Department",
      "Relationship",
      "Status",
      "Created At",
    ];
    const escape = (val) =>
      `"${String(val ?? "").replace(/"/g, '""')}"`;
    const rows = referrals.map((r) => [
      r.candidate_name,
      r.candidate_email,
      r.candidate_phone,
      r.position_applied,
      r.department,
      r.relationship,
      r.status,
      r.created_at,
    ]);
    const csv = [headers.map(escape).join(","), ...rows.map((row) => row.map(escape).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "my-referrals.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const openModal = () => {
    setShowForm(true);
    setErrors({});
  };

  const pendingCount = referrals.filter((r) => r.status === "pending").length;
  const hiredCount = referrals.filter((r) => r.status === "hired").length;

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap flex-1 min-w-0">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search my referrals..."
              className="w-full h-9 pl-9 pr-3 rounded-control border border-line bg-white text-[13px] text-ink placeholder:text-muted focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 transition-all"
            />
          </div>
          <Button
            variant="primary"
            onClick={openModal}
            className="h-9 px-3.5 text-[13px] rounded-control"
          >
            <Plus className="w-4 h-4" /> Refer someone
          </Button>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          title="Export referrals"
          aria-label="Export referrals"
          className="w-9 h-9 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 flex items-center justify-center transition-colors shrink-0"
        >
          <Download className="w-4 h-4" />
        </button>
      </div>

      {/* Stats */}
      {referrals.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <StatCard
            icon={Users2}
            title="Total Referrals"
            value={referrals.length}
            tone="indigo"
          />
          <StatCard
            icon={Clock}
            title="Pending Review"
            value={pendingCount}
            tone="amber"
          />
          <StatCard
            icon={CheckCircle2}
            title="Hired"
            value={hiredCount}
            tone="emerald"
          />
        </div>
      )}

      {/* Referral list / Empty State */}
      <div className="bg-white rounded-2xl border border-line overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-20 text-muted text-sm">
            Loading...
          </div>
        ) : referrals.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-16 px-6">
            <h2 className="text-[18px] font-bold text-ink">
              Know someone who would be a great fit?
            </h2>
            <p className="text-[13px] text-muted mt-1">
              You have no referrals yet. Here is how it works.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 max-w-2xl w-full mt-9">
              {HOW_IT_WORKS_STEPS.map(({ step, icon: StepIcon, boxCls, title, description }) => (
                <div key={step} className="flex flex-col items-center text-center">
                  <div className={`relative w-12 h-12 rounded-xl flex items-center justify-center ${boxCls}`}>
                    <StepIcon className="w-5 h-5" />
                    <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-brand text-white text-[11px] font-bold flex items-center justify-center shadow-xs">
                      {step}
                    </span>
                  </div>
                  <p className="text-[13px] font-bold text-ink mt-3.5">{title}</p>
                  <p className="text-[12px] text-muted mt-1 leading-snug max-w-[190px]">
                    {description}
                  </p>
                </div>
              ))}
            </div>

            <Button
              variant="primary"
              onClick={openModal}
              className="mt-8 h-10 px-5 text-[13px] rounded-control"
            >
              <Plus className="w-4 h-4" /> Send my first referral
            </Button>
          </div>
        ) : filteredReferrals.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-14 px-6 text-muted">
            <Search className="w-8 h-8 mb-2.5 text-faint" />
            <p className="text-sm font-semibold text-ink">No matching referrals</p>
            <p className="text-xs text-muted mt-1">
              Try a different name, email, position, or status.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredReferrals.map((ref) => {
              const isExpanded = expandedId === ref.id;
              return (
                <div
                  key={ref.id}
                  className="hover:bg-slate-50/40 transition-colors"
                >
                  <div className="px-6 py-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 text-brand flex items-center justify-center shrink-0">
                        <span className="text-sm font-bold">
                          {(ref.candidate_name || "?").charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-ink">
                            {ref.candidate_name}
                          </p>
                          <StatusBadge status={ref.status} />
                        </div>
                        <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                          <span className="flex items-center gap-1 text-xs text-slate-500">
                            <Briefcase className="w-3 h-3" />
                            {ref.position_applied}
                          </span>
                          <span className="flex items-center gap-1 text-xs text-slate-400">
                            <Mail className="w-3 h-3" />
                            {ref.candidate_email}
                          </span>
                          <span className="text-xs text-slate-400">
                            {ref.created_at
                              ? new Date(ref.created_at).toLocaleDateString(
                                  "en-US",
                                  {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  },
                                )
                              : ""}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : ref.id)
                        }
                        className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                      {ref.status === "pending" && (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirm(ref)}
                          className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Withdraw referral"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-6 pb-4 border-t border-slate-100 bg-slate-50/50">
                      <div className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        {ref.candidate_phone && (
                          <div>
                            <p className="text-xs font-semibold text-slate-400 uppercase mb-1">
                              Phone
                            </p>
                            <p className="flex items-center gap-1 text-slate-700">
                              <Phone className="w-3.5 h-3.5" />
                              {ref.candidate_phone}
                            </p>
                          </div>
                        )}
                        {ref.candidate_linkedin && (
                          <div>
                            <p className="text-xs font-semibold text-slate-400 uppercase mb-1">
                              LinkedIn
                            </p>
                            <a
                              href={ref.candidate_linkedin}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-brand hover:underline"
                            >
                              <Linkedin className="w-3.5 h-3.5" />
                              View Profile
                            </a>
                          </div>
                        )}
                        <div>
                          <p className="text-xs font-semibold text-slate-400 uppercase mb-1">
                            Relationship
                          </p>
                          <p className="text-slate-700">{ref.relationship}</p>
                        </div>
                        {ref.department && (
                          <div>
                            <p className="text-xs font-semibold text-slate-400 uppercase mb-1">
                              Department
                            </p>
                            <p className="text-slate-700">{ref.department}</p>
                          </div>
                        )}
                        {ref.note && (
                          <div className="md:col-span-2">
                            <p className="text-xs font-semibold text-slate-400 uppercase mb-1">
                              Your Note
                            </p>
                            <p className="text-slate-700">{ref.note}</p>
                          </div>
                        )}
                        {ref.status_note && (
                          <div className="md:col-span-2">
                            <p className="text-xs font-semibold text-blue-400 uppercase mb-1">
                              Update from Hiring Team
                            </p>
                            <p className="text-slate-700">{ref.status_note}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Submit referral modal */}
      <Modal isOpen={showForm} onClose={() => setShowForm(false)} size="lg">
        <Modal.Header onClose={() => setShowForm(false)}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand text-white flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-[15px] font-bold text-ink leading-tight">
                Refer someone
              </h3>
              <p className="text-xs text-muted mt-0.5">
                Fields with <span className="text-rose-500 font-semibold">*</span> are needed
              </p>
            </div>
          </div>
        </Modal.Header>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <Modal.Body className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12.5px] font-semibold text-ink mb-1.5">
                  Full name <span className="text-rose-500">*</span>
                </label>
                <input
                  value={form.candidate_name}
                  onChange={(e) => field("candidate_name", e.target.value)}
                  placeholder="Candidate name"
                  className={inputCls("candidate_name")}
                />
                {errors.candidate_name && (
                  <p className="mt-1 text-xs text-rose-500">
                    {errors.candidate_name}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-ink mb-1.5">
                  Email <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  value={form.candidate_email}
                  onChange={(e) => field("candidate_email", e.target.value)}
                  placeholder="candidate@example.com"
                  className={inputCls("candidate_email")}
                />
                {errors.candidate_email && (
                  <p className="mt-1 text-xs text-rose-500">
                    {errors.candidate_email}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-ink mb-1.5">
                  Phone
                </label>
                <input
                  value={form.candidate_phone}
                  onChange={(e) => field("candidate_phone", e.target.value)}
                  placeholder="+91 00000 00000"
                  className={inputCls("candidate_phone")}
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-ink mb-1.5">
                  LinkedIn link
                </label>
                <input
                  value={form.candidate_linkedin}
                  onChange={(e) => field("candidate_linkedin", e.target.value)}
                  placeholder="https://linkedin.com/in/..."
                  className={inputCls("candidate_linkedin")}
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-ink mb-1.5">
                  Position <span className="text-rose-500">*</span>
                </label>
                <Dropdown
                  options={[
                    { value: "", label: "Select position" },
                    ...POSITIONS.map((p) => ({ value: p, label: p })),
                  ]}
                  value={form.position_applied}
                  onChange={(val) => field("position_applied", val)}
                  className="w-full"
                />
                {errors.position_applied && (
                  <p className="mt-1 text-xs text-rose-500">
                    {errors.position_applied}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-ink mb-1.5">
                  Department
                </label>
                <Dropdown
                  options={[
                    { value: "", label: "Select department" },
                    ...DEPARTMENTS.map((d) => ({ value: d, label: d })),
                  ]}
                  value={form.department}
                  onChange={(val) => field("department", val)}
                  className="w-full"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[12.5px] font-semibold text-ink mb-1.5">
                  How do you know them? <span className="text-rose-500">*</span>
                </label>
                <Dropdown
                  options={[
                    { value: "", label: "Select relationship" },
                    ...RELATIONSHIPS.map((r) => ({ value: r, label: r })),
                  ]}
                  value={form.relationship}
                  onChange={(val) => field("relationship", val)}
                  className="w-full"
                />
                {errors.relationship && (
                  <p className="mt-1 text-xs text-rose-500">
                    {errors.relationship}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[12.5px] font-semibold text-ink mb-1.5">
                  Why are you recommending them?{" "}
                  <span className="text-muted font-normal">(optional)</span>
                </label>
                <textarea
                  value={form.note}
                  onChange={(e) => field("note", e.target.value)}
                  placeholder="Anything that would help the hiring team"
                  rows={3}
                  className="w-full rounded-lg border border-line px-3 py-2.5 text-[13px] bg-white text-ink outline-none transition-all focus:border-brand focus:ring-2 focus:ring-brand/15 resize-y min-h-[82px]"
                />
              </div>
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button
              type="button"
              variant="cancel"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={createMutation.isPending}
              isLoading={createMutation.isPending}
            >
              {!createMutation.isPending && (
                <>
                  Send referral <Send className="w-3.5 h-3.5" />
                </>
              )}
            </Button>
          </Modal.Footer>
        </form>
      </Modal>

      {/* Withdraw confirm modal */}
      {deleteConfirm && (
        <Modal isOpen onClose={() => setDeleteConfirm(null)} size="sm">
          <Modal.Body>
            <h3 className="font-semibold text-ink mb-2">
              Withdraw Referral?
            </h3>
            <p className="text-sm text-muted">
              This will remove your referral for{" "}
              <strong className="text-ink">{deleteConfirm.candidate_name}</strong>. This action
              cannot be undone.
            </p>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="cancel" onClick={() => setDeleteConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => deleteMutation.mutate(deleteConfirm.id)}
              disabled={deleteMutation.isPending}
              isLoading={deleteMutation.isPending}
            >
              {!deleteMutation.isPending && "Withdraw"}
            </Button>
          </Modal.Footer>
        </Modal>
      )}
    </div>
  );
};

export default EmployeeReferralsPage;
