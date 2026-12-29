import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Sparkles,
  Send,
  Calendar,
  Building2,
  LogOut,
  Link2,
  Video,
  Flag,
  MapPin,
  Globe,
  Layers,
  Bot,
  Cpu,
  ArrowUpRight,
  FileText,
  Target,
  Lightbulb,
  List,
  Smile,
  Clock,
  MessageSquare,
  X,
  Check,
  Star,
  TrendingUp,
  ShieldCheck,
  Plus,
  GraduationCap,
  CheckCircle2,
  Wifi,
  Eye,
  EyeOff,
  Copy,
  Heart,
  Utensils,
  Users,
  RotateCcw,
  AlertTriangle,
} from "lucide-react";
import toast from "react-hot-toast";
import Tabs from "../../components/ui/Tabs";
import Logo from "../../components/ui/Logo";
import IconTile from "../../components/ui/IconTile";
import Button from "../../components/ui/Button";
import Spinner from "../../components/ui/LoadingSpinner";
import { wifiNetworksApi, companySettingsApi } from "../../services/api";

const DEFAULT_OFFICE_ADDRESS =
  "703, Lodha Supremus, Saki Vihar Road, opposite L&T Gate No. 6, Powai, Mumbai 400072";
const DEFAULT_MAPS_URL =
  "https://maps.google.com/?q=703+Lodha+Supremus+Saki+Vihar+Road+Powai+Mumbai+400072";

const FOCUS_AREAS = [
  { icon: Layers, tone: "brand", label: "AI data annotation and labeling" },
  {
    icon: Bot,
    tone: "green",
    label: "Robotics and autonomous systems datasets",
  },
  {
    icon: Cpu,
    tone: "amber",
    label: "Industrial AI and predictive intelligence",
  },
  { icon: Globe, tone: "blue", label: "Digital twins and IIoT" },
  {
    icon: Layers,
    tone: "violet",
    label: "Sensor fusion and multimodal AI datasets",
  },
  {
    icon: Bot,
    tone: "red",
    label: "Physical AI infrastructure and deployment",
  },
];

const SLACK_HABITS = [
  {
    num: 1,
    icon: FileText,
    tone: "brand",
    title: "Add clear context upfront",
    description:
      "Don't just drop a link. Mention what it is, why it matters, and the expected action.",
  },
  {
    num: 2,
    icon: Link2,
    tone: "blue",
    title: "Clean hyperlinking",
    description: (
      <>
        Hyperlink docs cleanly instead of pasting raw URLs. Use meaningful link
        text like <span className="italic">VIGIL Installation Checklist</span>.
      </>
    ),
  },
  {
    num: 3,
    icon: Target,
    tone: "red",
    title: "Tag the right people",
    description:
      "Avoid tagging large groups unnecessarily; tag owners and action-takers directly.",
  },
  {
    num: 4,
    icon: Lightbulb,
    tone: "amber",
    title: 'Add a "So what?" line',
    description:
      "Clearly state why the team should care, what has changed, or what decision is needed.",
  },
  {
    num: 5,
    icon: List,
    tone: "violet",
    title: "Structured formatting",
    description:
      "Use bullets, spacing, and short paragraphs. Large text walls reduce response and reading quality.",
  },
  {
    num: 6,
    icon: Smile,
    tone: "green",
    title: "Use emojis intentionally",
    description:
      "Use status emojis for quick scanning: 🔴 blocker, 🟡 pending, ✅ done, 🚀 launch, ⚠️ urgent.",
  },
  {
    num: 7,
    icon: Clock,
    tone: "brand",
    title: "Clearly mention ownership and timelines",
    description: (
      <>
        Give an owner and a time, like{" "}
        <span className="italic">@User to review by EOD</span> or{" "}
        <span className="italic">@User to share inputs tomorrow morning</span>.
      </>
    ),
  },
  {
    num: 8,
    icon: Flag,
    tone: "blue",
    title: "End with explicit next steps or asks",
    description:
      "Don't leave messages open-ended. Clearly outline action items: review, approve, comment, test, deploy.",
  },
];

const DEFAULT_PERKS = [
  { icon: Utensils, tone: "amber", label: "Free lunch at the office" },
  { icon: Users, tone: "brand", label: "Monthly team dinners and outings" },
  { icon: MapPin, tone: "green", label: "Quarterly team offsites" },
];

const OFFICE_DAYS = [
  { label: "Mon", active: true },
  { label: "Tue", active: true },
  { label: "Wed", active: true },
  { label: "Thu", active: true },
  { label: "Fri", active: true },
  { label: "Sat", active: false },
  { label: "Sun", active: false },
];

const CompanyInfoPage = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("about");
  const [revealedIds, setRevealedIds] = useState({});
  const [copiedId, setCopiedId] = useState(null);

  const { data: wifiNetworks = [], isLoading: wifiLoading } = useQuery({
    queryKey: ["wifiNetworks"],
    queryFn: () => wifiNetworksApi.getAll(),
  });

  const { data: settingsData = [] } = useQuery({
    queryKey: ["companySettings"],
    queryFn: () => companySettingsApi.getAll(),
  });

  const generalSettings = useMemo(() => {
    const map = {};
    settingsData.forEach((s) => {
      map[s.key] = s.value || "";
    });
    return {
      office_address: map.office_address || DEFAULT_OFFICE_ADDRESS,
      google_maps_link: map.google_maps_link || DEFAULT_MAPS_URL,
      company_perks: map.company_perks || "",
    };
  }, [settingsData]);

  const perksList = useMemo(() => {
    if (!generalSettings.company_perks) return DEFAULT_PERKS;
    const lines = generalSettings.company_perks
      .split("\n")
      .map((p) => p.trim())
      .filter(Boolean);
    if (!lines.length) return DEFAULT_PERKS;
    const palette = [
      { icon: Utensils, tone: "amber" },
      { icon: Users, tone: "brand" },
      { icon: MapPin, tone: "green" },
    ];
    return lines.map((label, idx) => ({
      ...palette[idx % palette.length],
      label,
    }));
  }, [generalSettings.company_perks]);

  const toggleReveal = (id) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyPassword = (network) => {
    if (!network.password) return;
    navigator.clipboard.writeText(network.password);
    setCopiedId(network.id);
    toast.success(`${network.name} password copied!`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const tabItems = [
    { key: "about", label: "About Autonex", icon: Sparkles },
    { key: "slack", label: "Slack guidelines", icon: Send },
    { key: "leaves", label: "Leaves policy", icon: Calendar },
    { key: "office", label: "Office and connectivity", icon: Building2 },
    { key: "exit", label: "Exit policy", icon: LogOut },
  ];

  const renderAbout = () => (
    <div className="space-y-4">
      {/* Hero Overview Card */}
      <div className="card overflow-hidden grid grid-cols-1 lg:grid-cols-[1fr_290px]">
        <div className="p-6">
          <div className="flex items-center gap-3">
            <Logo size={36} />
            <h2 className="text-[18px] font-bold text-ink">
              What is Autonex AI?
            </h2>
          </div>

          <div className="mt-4 space-y-3 text-[13.5px] leading-relaxed text-muted">
            <p>
              <strong className="font-semibold text-ink">
                Autonex AI 360 Pvt. Ltd.
              </strong>{" "}
              is an India-based AI and data infrastructure company focused on
              building solutions for Physical AI, industrial automation,
              robotics, and high-quality AI data annotation services.
            </p>
            <p>
              The company provides domain-expert annotation services for
              high-stakes AI applications, particularly in robotics,
              manufacturing, automation, and sensor-heavy environments where
              accuracy is critical.
            </p>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <a
              href="https://www.linkedin.com/company/autonex-ai/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-control border border-line bg-white text-[13px] font-semibold text-ink hover:bg-surface transition-colors"
            >
              <Link2 className="w-4 h-4 text-brand" />
              LinkedIn
            </a>
            <a
              href="https://youtube.com/@AutonexAI360"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-control border border-line bg-white text-[13px] font-semibold text-ink hover:bg-surface transition-colors"
            >
              <Video className="w-4 h-4 text-brand" />
              YouTube
            </a>
          </div>
        </div>

        <div className="border-t lg:border-t-0 lg:border-l border-line p-6 flex flex-col justify-center gap-4">
          <div className="flex items-start gap-3">
            <IconTile icon={Flag} tone="brand" size="md" />
            <div>
              <p className="text-[14px] font-bold text-ink leading-tight">
                2025
              </p>
              <p className="text-[12px] text-muted mt-0.5">Incorporated</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <IconTile icon={MapPin} tone="brand" size="md" />
            <div>
              <p className="text-[14px] font-bold text-ink leading-tight">
                Maharashtra
              </p>
              <p className="text-[12px] text-muted mt-0.5">Headquarters</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <IconTile icon={Globe} tone="brand" size="md" />
            <div>
              <p className="text-[14px] font-bold text-ink leading-tight">
                AI and data
              </p>
              <p className="text-[12px] text-muted mt-0.5 leading-snug">
                Industrial systems and data services
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Focus Areas Card */}
      <div className="card p-6">
        <h3 className="text-[14px] font-bold text-ink mb-4">Focus areas</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {FOCUS_AREAS.map((area) => (
            <div
              key={area.label}
              className="flex items-center gap-3 rounded-xl border border-line bg-white px-3.5 py-3"
            >
              <IconTile icon={area.icon} tone={area.tone} size="sm" soft />
              <span className="text-[13px] font-semibold text-ink">
                {area.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Office Address Card */}
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <IconTile icon={MapPin} tone="red" size="md" />
          <div>
            <p className="text-[13.5px] font-bold text-ink">Office address</p>
            <p className="text-[13px] text-muted mt-0.5">
              {generalSettings.office_address}
            </p>
          </div>
        </div>

        <a
          href={generalSettings.google_maps_link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-control border border-line bg-white text-[13px] font-semibold text-ink hover:bg-surface transition-colors shrink-0 w-fit"
        >
          <ArrowUpRight className="w-3.5 h-3.5 text-brand" />
          Get directions
        </a>
      </div>
    </div>
  );

  const renderSlack = () => (
    <div className="grid grid-cols-1 lg:grid-cols-[1.65fr_1fr] gap-4 items-start">
      {/* Left: 8 Habits */}
      <div className="card p-6">
        <div className="flex items-center gap-3">
          <IconTile icon={Send} tone="green" size="md" />
          <div>
            <h2 className="text-[15px] font-bold text-ink">
              Professional Slack etiquette
            </h2>
            <p className="text-[12.5px] text-muted">
              Eight habits that get faster replies
            </p>
          </div>
        </div>

        <div className="mt-5 divide-y divide-line-soft">
          {SLACK_HABITS.map((habit) => (
            <div
              key={habit.num}
              className="py-3.5 first:pt-1 last:pb-1 flex items-start justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <IconTile
                  icon={habit.icon}
                  tone={habit.tone}
                  size="sm"
                  soft
                  className="mt-0.5"
                />
                <div>
                  <p className="text-[13.5px] font-bold text-ink">
                    {habit.title}
                  </p>
                  <p className="text-[12.5px] text-muted mt-0.5 leading-relaxed">
                    {habit.description}
                  </p>
                </div>
              </div>
              <span className="text-[12px] font-bold text-ink shrink-0 pt-0.5">
                {habit.num}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Right: See it in a message */}
      <div className="card p-6">
        <div className="flex items-center gap-3">
          <IconTile icon={MessageSquare} tone="brand" size="md" />
          <div>
            <h2 className="text-[15px] font-bold text-ink">
              See it in a message
            </h2>
            <p className="text-[12.5px] text-muted">
              The numbers match the habits
            </p>
          </div>
        </div>

        {/* Hard to act on */}
        <div className="mt-5 rounded-xl border border-rose-200 overflow-hidden bg-white">
          <div className="bg-rose-50 px-3.5 py-2 flex items-center gap-2 text-[12px] font-bold text-rose-700 border-b border-rose-200/60">
            <X className="w-3.5 h-3.5" />
            Hard to act on
          </div>
          <div className="px-3.5 py-3 text-[13px] text-ink space-y-1">
            <p>@channel please check</p>
            <p className="text-muted break-all">
              https://docs.example.com/d/1x9f8a72bq
            </p>
          </div>
        </div>

        {/* Easy to act on */}
        <div className="mt-3.5 rounded-xl border border-emerald-200 overflow-hidden bg-white">
          <div className="bg-emerald-50 px-3.5 py-2 flex items-center gap-2 text-[12px] font-bold text-emerald-700 border-b border-emerald-200/60">
            <Check className="w-3.5 h-3.5" />
            Easy to act on
          </div>
          <div className="px-3.5 py-3.5 space-y-2.5 text-[13px] text-ink">
            <div className="flex items-start gap-2.5">
              <span className="w-[18px] h-[18px] rounded-full bg-brand text-white text-[10px] font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                6
              </span>
              <p>
                🟡 <strong className="font-bold">Pending: checklist review</strong>
              </p>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="w-[18px] h-[18px] rounded-full bg-brand text-white text-[10px] font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <p>This is the setup list for Thursday&apos;s site visit.</p>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="w-[18px] h-[18px] rounded-full bg-brand text-white text-[10px] font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <p className="font-semibold text-brand underline">
                VIGIL Installation Checklist
              </p>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="w-[18px] h-[18px] rounded-full bg-brand text-white text-[10px] font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                4
              </span>
              <p>Steps 4 and 5 changed, so old copies are out of date.</p>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="w-[18px] h-[18px] rounded-full bg-brand text-white text-[10px] font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                7
              </span>
              <p>
                <strong className="font-bold">@Kabir</strong> to review by EOD.
              </p>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="w-[18px] h-[18px] rounded-full bg-brand text-white text-[10px] font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                8
              </span>
              <p>Next: approve it, or comment with changes.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderLeaves = () => (
    <div className="space-y-4">
      {/* Row 1: 4 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            icon: Calendar,
            tone: "green",
            title: "Annual paid leave (APL)",
            value: "12",
            unit: "days",
            hint: "Granted per calendar year",
          },
          {
            icon: Flag,
            tone: "brand",
            title: "National holidays",
            value: "8",
            unit: "days",
            hint: "Fixed cultural and religious days",
          },
          {
            icon: Star,
            tone: "amber",
            title: "Floater leave",
            value: "2",
            unit: "days",
            hint: "For personal observances",
          },
          {
            icon: TrendingUp,
            tone: "red",
            title: "Earned leave accrual",
            value: "1",
            unit: "day",
            hint: "Per 20 completed workdays",
          },
        ].map((item) => (
          <div key={item.title} className="card p-4 flex flex-col justify-between">
            <div className="flex items-center gap-2.5">
              <IconTile icon={item.icon} tone={item.tone} size="sm" />
              <span className="text-[13px] font-bold text-ink">
                {item.title}
              </span>
            </div>
            <div className="mt-3.5 mb-3 flex items-baseline gap-1.5">
              <span className="text-[28px] font-extrabold text-ink leading-none">
                {item.value}
              </span>
              <span className="text-[13px] text-muted font-medium">
                {item.unit}
              </span>
            </div>
            <div className="pt-2.5 border-t border-line-soft text-[12px] text-muted">
              {item.hint}
            </div>
          </div>
        ))}
      </div>

      {/* Row 2: How to apply for leave and WFH */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <IconTile icon={ShieldCheck} tone="amber" size="md" />
            <h3 className="text-[14.5px] font-bold text-ink">
              How to apply for leave and WFH
            </h3>
          </div>
          <Button
            variant="primary"
            onClick={() => navigate("/employee/leaves")}
            className="h-9 px-3.5 text-[13px] rounded-control"
          >
            <Plus className="w-4 h-4" />
            Request leave
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-5">
          {[
            {
              step: 1,
              title: "Apply 1 week in advance",
              desc: "Except in cases of unforeseen emergencies.",
            },
            {
              step: 2,
              title: "Use the PM Portal",
              desc: "All leave and work from home (WFH) requests must be applied and tracked there.",
            },
            {
              step: 3,
              title: "Wait for prior approval",
              desc: "Leave is approved only after prior approval from your reporting manager.",
            },
          ].map((s) => (
            <div key={s.step} className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#8F5200] text-white text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                {s.step}
              </span>
              <div>
                <p className="text-[13px] font-bold text-ink">{s.title}</p>
                <p className="text-[12.5px] text-muted mt-0.5 leading-relaxed">
                  {s.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Row 3: Interns & Contractors + Clubbing leaves */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-5">
          <div className="flex items-center gap-3">
            <IconTile icon={GraduationCap} tone="violet" size="md" />
            <h3 className="text-[14.5px] font-bold text-ink">
              Interns and contractors
            </h3>
          </div>
          <ul className="mt-4 space-y-2.5 text-[13px] text-muted">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
              <span>
                <strong className="font-bold text-ink">
                  1 paid leave per month
                </strong>
                , which accrues and resets monthly.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
              <span>
                <strong className="font-bold text-ink">
                  0 casual or sick leaves
                </strong>
                . Any casual or sick leave taken is unpaid.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
              <span>
                <strong className="font-bold text-ink">2 floater leaves</strong>{" "}
                overall per year, matching standard employees.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
              <span>
                Any leave taken exceeding these quotas is treated as unpaid.
              </span>
            </li>
          </ul>
        </div>

        <div className="card p-5">
          <div className="flex items-center gap-3">
            <IconTile icon={Layers} tone="green" size="md" />
            <h3 className="text-[14.5px] font-bold text-ink">
              Clubbing leaves together
            </h3>
          </div>
          <ul className="mt-4 space-y-2.5 text-[13px] text-muted">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                Full-time employees may choose to{" "}
                <strong className="font-bold text-ink">club or combine</strong>{" "}
                their leaves together if required.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                You cannot take more than{" "}
                <strong className="font-bold text-ink">
                  5 consecutive leaves
                </strong>{" "}
                at a time without special management approval.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                Please use leaves responsibly and avoid planning that impacts
                workflow and team operations.
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Row 4: Working hours and weekend support */}
      <div className="card p-5">
        <div className="flex items-center gap-3">
          <IconTile icon={Clock} tone="brand" size="md" />
          <h3 className="text-[14.5px] font-bold text-ink">
            Working hours and weekend support
          </h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">
          <div>
            <p className="text-[13.5px] font-bold text-ink">
              Core hours, 9:00 am to 8:00 pm IST
            </p>
            <div className="mt-3">
              <div className="h-2.5 w-full rounded-full bg-surface-sunken relative overflow-hidden">
                <div
                  className="h-full bg-brand rounded-full absolute top-0"
                  style={{ left: "13%", width: "73%" }}
                />
              </div>
              <div className="relative h-4 mt-1.5 text-[11px] text-muted">
                <span className="absolute" style={{ left: "13%" }}>
                  9 am
                </span>
                <span
                  className="absolute -translate-x-full"
                  style={{ left: "86%" }}
                >
                  8 pm
                </span>
              </div>
            </div>
            <p className="mt-2 text-[13px] text-muted leading-relaxed">
              You are expected to be available in this window. You do not have
              to be online the whole time, but please stay responsive, attend
              team calls and actively collaborate.
            </p>
          </div>

          <div>
            <p className="text-[13.5px] font-bold text-ink">
              Weekend contributions
            </p>
            <p className="mt-2 text-[13px] text-muted leading-relaxed">
              The organization may sometimes need weekend support for business
              needs. It is{" "}
              <strong className="font-bold text-ink">not mandatory</strong>, and
              your willingness to help is highly appreciated. Any such work will
              be{" "}
              <strong className="font-bold text-ink">
                compensated in accordance with company policy
              </strong>
              .
            </p>
            <p className="mt-2.5 text-[13px] text-muted leading-relaxed">
              Proactive participation, including occasional weekend work, is
              recognized and contributes positively to growth, responsibilities
              and future opportunities.
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderOffice = () => (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Top-Left: Our office */}
      <div className="card p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <IconTile icon={Building2} tone="brand" size="md" />
            <h3 className="text-[14.5px] font-bold text-ink">Our office</h3>
          </div>
          <p className="mt-4 text-[13px] text-muted leading-relaxed">
            {generalSettings.office_address}
          </p>
        </div>

        <div className="mt-6">
          <a
            href={generalSettings.google_maps_link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 h-9 px-3.5 rounded-control border border-line bg-white text-[13px] font-semibold text-ink hover:bg-surface transition-colors"
          >
            <MapPin className="w-4 h-4 text-brand" />
            Get directions
          </a>
        </div>
      </div>

      {/* Top-Right: Office hours */}
      <div className="card p-5">
        <div className="flex items-center gap-3">
          <IconTile icon={Clock} tone="green" size="md" />
          <h3 className="text-[14.5px] font-bold text-ink">Office hours</h3>
        </div>

        <div className="mt-4 flex items-baseline gap-2 flex-wrap">
          <span className="text-[20px] font-extrabold text-ink">
            9:00 am to 6:00 pm
          </span>
          <span className="text-[13px] text-muted">Monday to Friday</span>
        </div>

        <div className="mt-3.5 grid grid-cols-7 gap-1.5">
          {OFFICE_DAYS.map((day) => (
            <div
              key={day.label}
              className={`rounded-lg py-1.5 text-center text-[12px] ${
                day.active
                  ? "bg-indigo-50 text-brand border border-indigo-200/70 font-semibold"
                  : "bg-surface text-muted border border-line font-medium"
              }`}
            >
              {day.label}
            </div>
          ))}
        </div>

        <p className="mt-3.5 text-[12.5px] text-muted">
          Flexible logging available for engineering and annotation teams.
        </p>
      </div>

      {/* Bottom-Left: Office Wi-Fi */}
      <div className="card p-5">
        <div className="flex items-center gap-3">
          <IconTile icon={Wifi} tone="blue" size="md" />
          <h3 className="text-[14.5px] font-bold text-ink">Office Wi-Fi</h3>
        </div>

        <div className="mt-4 space-y-2.5">
          {wifiLoading ? (
            <div className="py-4">
              <Spinner
                size="sm"
                color="slate"
                text="Loading Wi-Fi details..."
              />
            </div>
          ) : wifiNetworks.length > 0 ? (
            wifiNetworks.map((network) => {
              const isRevealed = Boolean(revealedIds[network.id]);
              return (
                <div
                  key={network.id}
                  className="rounded-xl border border-line bg-surface/50 px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                      <Wifi className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-bold text-ink truncate">
                        {network.name}
                      </p>
                      <p className="text-[12.5px] text-muted mt-0.5 flex items-center gap-2">
                        {network.password ? (
                          <>
                            <span>Password</span>
                            <span className="font-mono text-ink tracking-wide">
                              {isRevealed ? network.password : "•••••••••••"}
                            </span>
                          </>
                        ) : (
                          <span className="italic">
                            Open Network (No password)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {network.password && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleReveal(network.id)}
                        title={isRevealed ? "Hide password" : "Show password"}
                        aria-label={
                          isRevealed ? "Hide password" : "Show password"
                        }
                        className="w-8 h-8 rounded-control-sm border border-indigo-200 bg-white text-brand hover:bg-indigo-50 flex items-center justify-center transition-colors"
                      >
                        {isRevealed ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyPassword(network)}
                        title="Copy password"
                        aria-label="Copy password"
                        className="w-8 h-8 rounded-control-sm border border-line bg-white text-muted hover:text-ink hover:bg-surface flex items-center justify-center transition-colors"
                      >
                        {copiedId === network.id ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="rounded-xl border border-line bg-surface/50 px-4 py-3 text-[13px] text-muted italic">
              Wi-Fi information has not been configured yet. Please contact your
              administrator.
            </div>
          )}
        </div>

        <p className="mt-3 text-[12.5px] text-muted">
          For people in the office. Please do not share it outside.
        </p>
      </div>

      {/* Bottom-Right: Perks and benefits */}
      <div className="card p-5">
        <div className="flex items-center gap-3">
          <IconTile icon={Heart} tone="red" size="md" />
          <h3 className="text-[14.5px] font-bold text-ink">
            Perks and benefits
          </h3>
        </div>

        <div className="mt-4 space-y-2.5">
          {perksList.map((perk) => (
            <div
              key={perk.label}
              className="flex items-center gap-3 rounded-xl border border-line bg-white px-3.5 py-2.5"
            >
              <IconTile icon={perk.icon} tone={perk.tone} size="sm" soft />
              <span className="text-[13px] font-semibold text-ink">
                {perk.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderExit = () => (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Top-Left: Interns */}
      <div className="card p-5 flex items-center gap-4">
        <div className="w-[72px] h-[72px] rounded-xl bg-amber-50 flex flex-col items-center justify-center shrink-0">
          <span className="text-[24px] font-extrabold text-amber-600 leading-none">
            14
          </span>
          <span className="text-[12px] font-semibold text-amber-600 mt-0.5">
            days
          </span>
        </div>
        <div>
          <h3 className="text-[14.5px] font-bold text-ink">Interns</h3>
          <p className="text-[13px] text-muted mt-1 leading-relaxed">
            Interns are required to serve a{" "}
            <strong className="font-bold text-ink">14-day notice period</strong>{" "}
            upon submitting their resignation.
          </p>
        </div>
      </div>

      {/* Top-Right: Full-time employees */}
      <div className="card p-5 flex items-center gap-4">
        <div className="w-[72px] h-[72px] rounded-xl bg-indigo-50 flex flex-col items-center justify-center shrink-0">
          <span className="text-[24px] font-extrabold text-brand leading-none">
            30
          </span>
          <span className="text-[12px] font-semibold text-brand mt-0.5">
            days
          </span>
        </div>
        <div>
          <h3 className="text-[14.5px] font-bold text-ink">
            Full-time employees
          </h3>
          <p className="text-[13px] text-muted mt-1 leading-relaxed">
            Full-time employees are required to serve a{" "}
            <strong className="font-bold text-ink">30-day notice period</strong>{" "}
            upon submitting their resignation.
          </p>
        </div>
      </div>

      {/* Bottom-Left: Leave and WFH during notice */}
      <div className="card p-5">
        <div className="flex items-center gap-3">
          <IconTile icon={Calendar} tone="red" size="md" />
          <h3 className="text-[14.5px] font-bold text-ink">
            Leave and WFH during notice
          </h3>
        </div>

        <p className="mt-4 text-[13px] text-muted leading-relaxed">
          Employees are{" "}
          <strong className="font-bold text-ink">
            not permitted to take leave or work from home (WFH)
          </strong>{" "}
          during their notice period.
        </p>

        <div className="mt-3.5 rounded-xl border border-line bg-surface/70 p-3.5 flex items-start gap-3">
          <RotateCcw className="w-4 h-4 text-brand shrink-0 mt-0.5" />
          <p className="text-[13px] text-ink leading-relaxed">
            If any leave or WFH is taken, the notice period will be{" "}
            <strong className="font-bold">
              extended by the corresponding number of days.
            </strong>
          </p>
        </div>
      </div>

      {/* Bottom-Right: If the notice period is not completed */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
        <div className="flex items-center gap-3">
          <IconTile icon={AlertTriangle} tone="amber" size="md" />
          <h3 className="text-[14.5px] font-bold text-ink">
            If the notice period is not completed
          </h3>
        </div>

        <p className="mt-4 text-[13px] text-muted leading-relaxed">
          Failure to complete the required notice period will result in{" "}
          <strong className="font-bold text-[#6B4100]">
            exit documents not being issued
          </strong>
          , including the:
        </p>

        <div className="mt-3.5 flex flex-wrap gap-2">
          {[
            "Experience letter",
            "Relieving letter",
            "Other applicable exit documents",
          ].map((doc) => (
            <span
              key={doc}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200/80 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-ink"
            >
              <FileText className="w-3.5 h-3.5 text-amber-600" />
              {doc}
            </span>
          ))}
        </div>

        <p className="mt-3.5 text-[12px] text-[#8F5200]">
          Subject to applicable laws and the terms of employment.
        </p>
      </div>
    </div>
  );

  const renderContent = () => {
    switch (activeTab) {
      case "about":
        return renderAbout();
      case "slack":
        return renderSlack();
      case "leaves":
        return renderLeaves();
      case "office":
        return renderOffice();
      case "exit":
        return renderExit();
      default:
        return null;
    }
  };

  return (
    <div className="space-y-4">
      <Tabs items={tabItems} value={activeTab} onChange={setActiveTab} />
      {renderContent()}
    </div>
  );
};

export default CompanyInfoPage;
