import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { differenceInCalendarDays, differenceInMonths, format, parseISO } from "date-fns";
import DetailsCard from "../../components/profile/DetailsCard";
import IdBadge from "../../components/profile/IdBadge";
import { JourneyCard, SkillsCard } from "../../components/profile/ProfileCards";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import { authApi, employeeApi, skillsApi } from "../../services/api";

const formatPhoneNumber = (phone) => {
  if (!phone) return "";
  const str = String(phone).trim();
  if (!str) return "";

  if (str.startsWith("+91") || str.startsWith("+ 91")) {
    return str;
  }

  const cleanDigits = str.replace(/\D/g, "");
  if (cleanDigits.length === 12 && cleanDigits.startsWith("91")) {
    return `+91 ${cleanDigits.slice(2)}`;
  }

  if (cleanDigits.length === 10) {
    return `+91 ${cleanDigits}`;
  }

  if (str.startsWith("91")) {
    return `+${str}`;
  }

  return `+91 ${str}`;
};

const toDay = (value) => (value ? String(value).split("T")[0] : "");
const fmtDate = (value) => (value ? format(parseISO(toDay(value)), "d MMM yyyy") : "");

const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const timeSince = (day) => {
  const start = parseISO(day);
  const days = Math.max(0, differenceInCalendarDays(new Date(), start));
  if (days < 60) return count(days, "day");
  const months = differenceInMonths(new Date(), start);
  if (months < 12) return count(months, "month");
  return [count(Math.floor(months / 12), "year"), months % 12 && count(months % 12, "month")].filter(Boolean).join(" ");
};

const ROLE_NAMES = { hr: "HR", pm: "Project manager" };
const roleName = (role) => {
  const text = String(role).replace(/_/g, " ");
  return ROLE_NAMES[role] || text.charAt(0).toUpperCase() + text.slice(1);
};

const DOJ_LOCKED = "Your joining date is locked. Ask an admin or HR to change it.";

// Field in the details card -> what the server calls it and how an empty one is sent
const SAVE_AS = {
  name: (v) => (v ? { name: v } : {}),
  phone: (v) => ({ phone: v || null }),
  doj: (v) => (v ? { date_of_joining: v } : {}),
  slack: (v) => ({ slack_user_id: v || null }),
  enc: (v) => ({ encord_id: v || null }),
  rzp: (v) => ({ razorpay_email: v ? v.toLowerCase() : null }),
};

const ProfilePage = () => {
  const queryClient = useQueryClient();
  const localUser = JSON.parse(localStorage.getItem("user") || "{}");

  /* ── Queries ────────────────────────────────────────────────── */
  const { data: account, isLoading: accountLoading } = useQuery({
    queryKey: ["auth-me"],
    queryFn: authApi.me,
  });

  const employeeId = account?.employee_id || localUser.employee_id;

  const { data: employee, isLoading: employeeLoading } = useQuery({
    queryKey: ["employee-profile", employeeId],
    queryFn: () => employeeApi.getOne(employeeId),
    enabled: !!employeeId,
  });

  const { data: skillsList = [] } = useQuery({
    queryKey: ["skills-list"],
    queryFn: () => skillsApi.getAll(),
  });

  const isLoading = accountLoading || employeeLoading;

  /* ── Merged Profile State ───────────────────────────────────── */
  const mergedProfile = {
    name: account?.name || employee?.name || localUser.name,
    email: account?.email || employee?.email || localUser.email,
    phone: formatPhoneNumber(employee?.phone || account?.phone),
    role: account?.role || localUser.role || "employee",
    employeeId: employee?.id || employeeId,
    employeeType: employee?.employee_type,
    designation: employee?.designation,
    status: employee?.status,
    workingHours: employee?.working_hours_per_day,
    weeklyAvailability: employee?.weekly_availability,
    skills: employee?.skills || account?.skills || localUser.skills || [],
    slackUserId: employee?.slack_user_id || "",
    encordId: employee?.encord_id || "",
    razorpayEmail: employee?.razorpay_email || account?.razorpay_email || "",
    dateOfJoining: employee?.date_of_joining || "",
    avatarUrl:
      employee?.avatar_url || account?.avatar_url || localUser.avatar_url || "",
  };

  const isDojLocked = Boolean(
    mergedProfile.dateOfJoining && !["admin", "hr"].includes(mergedProfile.role)
  );

  /* ── Save Profile Mutation ──────────────────────────────────── */
  const saveMutation = useMutation({
    mutationFn: (data) => employeeApi.update(employeeId, data),
    onSuccess: (updatedEmployee) => {
      // In-memory patch: instant UI update, no network refetch
      queryClient.setQueryData(["employee-profile", employeeId], (old) => ({
        ...old,
        ...updatedEmployee,
      }));
      queryClient.setQueryData(["auth-me"], (old) => {
        if (!old) return old;
        return {
          ...old,
          name: updatedEmployee.name || old.name,
          razorpay_email:
            updatedEmployee.razorpay_email !== undefined
              ? updatedEmployee.razorpay_email
              : old.razorpay_email,
        };
      });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      toast.success("Profile saved");
    },
    onError: (err) => {
      const errorMsg = err?.response?.data?.detail || "Could not save changes";
      toast.error(errorMsg);
    },
  });

  const saveDetails = (changes, done) => {
    const payload = Object.assign({}, ...Object.entries(changes).map(([key, value]) => SAVE_AS[key](value)));
    if (Object.keys(payload).length) saveMutation.mutate(payload, { onSuccess: done });
    else done();
  };

  /* ── Email Change Mutation ──────────────────────────────────── */
  const [emailError, setEmailError] = useState("");

  const requestEmailChangeMutation = useMutation({
    mutationFn: (newEmail) => employeeApi.requestEmailChange(employeeId, newEmail),
    onSuccess: () => {
      setEmailError("");
      toast.success("Verification code sent to your new email");
    },
    onError: (err) => {
      const msg = err?.response?.data?.detail || "Could not send the code";
      setEmailError(msg);
      toast.error(msg);
    },
  });

  const verifyEmailChangeMutation = useMutation({
    mutationFn: (otp) => employeeApi.verifyEmailChange(employeeId, otp),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["auth-me"] });
      queryClient.invalidateQueries({ queryKey: ["employee-profile", employeeId] });
      setEmailError("");
      toast.success("Login email updated");
    },
    onError: (err) => {
      const msg = err?.response?.data?.detail || "Invalid or expired code";
      setEmailError(msg);
      toast.error(msg);
    },
  });

  const handleRequestOTP = (newEmail, nextStep) => {
    requestEmailChangeMutation.mutate(newEmail, { onSuccess: nextStep });
  };

  const handleVerifyOTP = (otp, closeEditor) => {
    verifyEmailChangeMutation.mutate(otp, { onSuccess: closeEditor });
  };

  /* ── Avatar Mutations & Handlers ────────────────────────────── */
  const fileInputRef = useRef(null);
  const [avatarError, setAvatarError] = useState("");

  const onAvatarSuccess = (msg) => {
    queryClient.invalidateQueries({ queryKey: ["employee-profile", employeeId] });
    queryClient.invalidateQueries({ queryKey: ["auth-me"] });
    queryClient.invalidateQueries({ queryKey: ["employees"] });
    setAvatarError("");
    toast.success(typeof msg === "string" ? msg : "Photo updated");
  };

  const uploadAvatarMutation = useMutation({
    mutationFn: (formData) => employeeApi.uploadAvatar(employeeId, formData),
    onSuccess: () => onAvatarSuccess("Photo uploaded"),
    onError: (err) => {
      const msg = err?.response?.data?.detail || "Upload failed";
      setAvatarError(msg);
      toast.error(msg);
    },
  });

  const slackAvatarMutation = useMutation({
    mutationFn: () => employeeApi.setAvatarFromSlack(employeeId),
    onSuccess: () => onAvatarSuccess("Photo synced from Slack"),
    onError: (err) => {
      const msg = err?.response?.data?.detail || "Slack sync failed";
      setAvatarError(msg);
      toast.error(msg);
    },
  });

  const deleteAvatarMutation = useMutation({
    mutationFn: () => employeeApi.deleteAvatar(employeeId),
    onSuccess: () => onAvatarSuccess("Photo removed"),
    onError: (err) => {
      const msg = err?.response?.data?.detail || "Could not remove photo";
      setAvatarError(msg);
      toast.error(msg);
    },
  });

  const handleAvatarFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setAvatarError("Max size 5 MB");
      toast.error("Max photo size is 5 MB");
      return;
    }
    const formData = new FormData();
    formData.append("file", file);
    uploadAvatarMutation.mutate(formData);
    e.target.value = "";
  };

  const avatarBusy =
    uploadAvatarMutation.isPending ||
    slackAvatarMutation.isPending ||
    deleteAvatarMutation.isPending;

  /* ── What the cards show ────────────────────────────────────── */
  if (isLoading) {
    return (
      <div className="grid place-items-center py-24">
        <LoadingSpinner text="Loading profile" />
      </div>
    );
  }

  const canEdit = !!employeeId;
  const { role, dateOfJoining } = mergedProfile;
  const joinedOn = toDay(dateOfJoining);

  const dashboardHref =
    role === "admin" ? `/admin/employees/${employeeId}` : role === "pm" ? `/pm/my-team/${employeeId}` : "/employee/dashboard";

  const facts = [
    { label: "Employment type", value: mergedProfile.employeeType || "Not set", icon: "doc", tone: "blue" },
    { label: "System role", value: roleName(role), icon: "shield", tone: "violet" },
    { label: "Hours a day", value: mergedProfile.workingHours ? count(mergedProfile.workingHours, "hour") : "Not set", icon: "clock", tone: "amber" },
    { label: "Hours a week", value: mergedProfile.weeklyAvailability ? count(mergedProfile.weeklyAvailability, "hour") : "Not set", icon: "cal", tone: "green" },
  ];

  const convertedOn = employee?.converted_to_fulltime_at;
  const DONE = "#0B7D62";
  const journey = [
    { key: "joined", icon: "user", value: fmtDate(joinedOn) || "Not added yet", label: "Joined Autonex", colour: joinedOn ? DONE : "#8F5200" },
    employee?.created_at && { key: "registered", icon: "checkCircle", value: fmtDate(employee.created_at), label: "Account registered", colour: DONE },
    (convertedOn || mergedProfile.employeeType === "Full-time") && {
      key: "fulltime",
      icon: "case",
      value: fmtDate(convertedOn) || "Direct hire",
      label: "Became full-time",
      colour: DONE,
    },
    { key: "time", icon: "clock", value: joinedOn ? timeSince(joinedOn) : "Needs a joining date", label: "Time at Autonex", colour: "#3442D9" },
  ].filter(Boolean);

  return (
    <div className="flex flex-wrap items-stretch gap-[17.6px]">
      <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="hidden" onChange={handleAvatarFile} />
      <IdBadge
        id={mergedProfile.employeeId}
        name={mergedProfile.name}
        avatarUrl={mergedProfile.avatarUrl}
        designation={mergedProfile.designation || (role === "admin" ? "Admin" : "")}
        status={String(mergedProfile.status || "Active")}
        facts={facts}
        photo={
          canEdit
            ? {
                busy: avatarBusy,
                error: avatarError,
                onUpload: () => fileInputRef.current?.click(),
                onRemove: () => deleteAvatarMutation.mutate(),
                onSlack: () => slackAvatarMutation.mutate(),
              }
            : null
        }
        dashboardHref={canEdit ? dashboardHref : undefined}
      />
      <div className="flex min-w-0 flex-[999_1_min(100%,576px)] flex-col gap-[9px]">
        <JourneyCard steps={journey} />
        <DetailsCard
          values={{
            name: mergedProfile.name || "",
            phone: mergedProfile.phone,
            doj: joinedOn,
            mail: mergedProfile.email || "",
            rzp: mergedProfile.razorpayEmail,
            slack: mergedProfile.slackUserId,
            enc: mergedProfile.encordId,
          }}
          shown={{ doj: fmtDate(joinedOn) }}
          canEdit={canEdit}
          dojLocked={isDojLocked}
          onLockedClick={() => toast.error(DOJ_LOCKED, { id: "doj-locked" })}
          saving={saveMutation.isPending}
          onSave={saveDetails}
          email={{
            sending: requestEmailChangeMutation.isPending,
            verifying: verifyEmailChangeMutation.isPending,
            error: emailError,
            onRequest: handleRequestOTP,
            onVerify: handleVerifyOTP,
            onReset: () => setEmailError(""),
          }}
        />
        <SkillsCard
          skills={mergedProfile.skills}
          options={skillsList.map((s) => s.name)}
          canEdit={canEdit}
          busy={saveMutation.isPending}
          onChange={(skills) => saveMutation.mutate({ skills })}
        />
      </div>
    </div>
  );
};

export default ProfilePage;
