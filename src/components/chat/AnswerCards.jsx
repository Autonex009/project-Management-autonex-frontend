/* eslint-disable react/prop-types */
import { addDays, format, isWeekend, parseISO } from "date-fns";
import { Link, useLocation } from "react-router-dom";
import { Glyph, Pill, RowTile } from "../employee/dashParts";

// Cards under an answer. They show the data the assistant looked up, never its wording.

const LEAVES_PAGE = { employee: "/employee/leaves", pm: "/pm/my-leaves" };
const PROJECTS_PAGE = { employee: "/employee/projects" };

const LEAVE_LOOK = {
  paid: { icon: "cal", tone: "brand" },
  floater: { icon: "star", tone: "amber" },
  casual_sick: { icon: "heart", tone: "red" },
};

const Panel = ({ children }) => (
  <div className="chat-pop rounded-[14.4px] border border-[#D3D8EE] bg-white/90 px-[12.8px] py-[3.2px] shadow-[0_3px_11px_-5px_rgba(39,51,194,.18)] [animation-delay:.1s]">
    {children}
  </div>
);

const Row = ({ icon, tone, title, note, children }) => (
  <div className="flex items-center gap-[9.6px] border-b border-line-soft py-[8.8px] last:border-b-0">
    <RowTile icon={icon} tone={tone} size={30.4} glyph={15.2} />
    <span className="min-w-0 flex-1 leading-[1.4]">
      <strong className="block truncate text-[12.8px] font-semibold" title={title}>{title}</strong>
      {note && <span className="block truncate text-[11.2px] text-muted">{note}</span>}
    </span>
    {children}
  </div>
);

const Action = ({ to, icon, children }) =>
  to ? (
    <Link
      to={to}
      className="chat-pop chat-ring flex h-[36.8px] items-center justify-center gap-[7.2px] rounded-[11.2px] text-[12.8px] font-semibold text-brand-dark [animation-delay:.2s]"
    >
      <Glyph name={icon} size={14.4} />
      {children}
    </Link>
  ) : null;

function LeaveCard({ data, portal }) {
  const rows = Object.entries(data.balance || {}).filter(([, b]) => Number(b.quota) > 0);
  if (!rows.length) return null;
  return (
    <>
      <Panel>
        {rows.map(([type, b]) => (
          <Row key={type} {...(LEAVE_LOOK[type] || LEAVE_LOOK.paid)} title={b.label}>
            <span className="whitespace-nowrap">
              <strong className="text-[17.6px] font-bold tracking-[-.03em]">{Number(b.remaining)}</strong>
              <span className="text-[11.2px] text-muted"> of {Number(b.quota)}</span>
            </span>
          </Row>
        ))}
      </Panel>
      <Action to={LEAVES_PAGE[portal]} icon="plus">Request leave</Action>
    </>
  );
}

const PROJECT_TONES = ["brand", "violet", "blue", "green"];

function ProjectsCard({ data, portal }) {
  const rows = (data.allocations || []).slice(0, 4);
  if (!rows.length) return null;
  const more = data.allocations.length - rows.length;
  return (
    <>
      <Panel>
        {rows.map((p, i) => {
          const active = !p.status || p.status === "active";
          return (
            <Row
              key={i}
              icon="folder"
              tone={PROJECT_TONES[i]}
              title={p.sub_project || p.project_name}
              note={[p.role_tags?.[0], p.pm_name && `with ${p.pm_name}`].filter(Boolean).join(", ")}
            >
              <Pill tone={active ? "green" : "neutral"}>
                {active ? "Active" : p.status.charAt(0).toUpperCase() + p.status.slice(1).replace(/[_-]/g, " ")}
              </Pill>
            </Row>
          );
        })}
        {more > 0 && <p className="py-2 text-[11.2px] text-muted">And {more} more</p>}
      </Panel>
      <Action to={PROJECTS_PAGE[portal]} icon="folder">Open my projects</Action>
    </>
  );
}

function HolidayCard({ data, portal }) {
  if (!data.next_holiday) return null;
  return (
    <>
      <Panel>
        <Row
          icon="flag"
          tone="red"
          title={format(parseISO(data.next_holiday.date), "EEEE, d MMMM yyyy")}
          note={data.next_holiday.name}
        />
      </Panel>
      <Action to={LEAVES_PAGE[portal]} icon="cal">See the calendar</Action>
    </>
  );
}

const DAY_LOOK = {
  leave: "bg-brand text-white",
  weekend: "bg-[#DFF4EB] text-[#075A44]",
  holiday: "bg-[#FCE8EB] text-[#A3142D]",
};
const MOST_DAYS = 9;

function PlanCard({ data, portal }) {
  const plan = data.suggestions?.[0];
  if (!plan) return null;
  const start = parseISO(plan.start_date);
  const holidays = new Set(plan.holidays_included || []);
  const days = Array.from({ length: plan.total_days_off }, (_, i) => {
    const day = addDays(start, i);
    const iso = format(day, "yyyy-MM-dd");
    return { iso, day, kind: isWeekend(day) ? "weekend" : holidays.has(iso) ? "holiday" : "leave" };
  });
  const used = plan.leave_days_used;
  const key = [
    ["bg-brand", `${used} leave ${used === 1 ? "day" : "days"}`],
    days.some((d) => d.kind === "weekend") && ["bg-[#8FCDB6]", "Weekend"],
    days.some((d) => d.kind === "holiday") && ["bg-[#EDA9B4]", "Holiday"],
  ].filter(Boolean);
  return (
    <>
      <Panel>
        <strong className="block pb-2 pt-[8.8px] text-[12.8px] font-semibold">
          {format(start, "d MMM")} to {format(parseISO(plan.end_date), "d MMM yyyy")}
        </strong>
        {days.length <= MOST_DAYS && (
          <div className="flex gap-1">
            {days.map(({ iso, day, kind }) => (
              <span key={iso} className={`flex-1 rounded-[7.2px] py-[5.6px] text-center text-[10.4px] leading-[1.3] ${DAY_LOOK[kind]}`}>
                <strong className="block text-[12.8px] font-bold">{format(day, "d")}</strong>
                {format(day, "EEE")}
              </span>
            ))}
          </div>
        )}
        <div className="flex gap-[14.4px] pb-[8.8px] pt-2 text-[11.2px] text-muted">
          {key.map(([colour, label]) => (
            <span key={label} className="flex items-center gap-[5.6px]">
              <i className={`h-[9.6px] w-[9.6px] rounded-[3.2px] ${colour}`} />
              {label}
            </span>
          ))}
        </div>
      </Panel>
      <Action to={LEAVES_PAGE[portal]} icon="plus">Request these days</Action>
    </>
  );
}

const CARDS = {
  get_leave_balance: LeaveCard,
  get_my_projects: ProjectsCard,
  get_holidays: HolidayCard,
  plan_leave: PlanCard,
};

export const hasCard = (tool) => tool in CARDS;

/** results: [{ tool, data }], as sent by the assistant. */
export default function AnswerCards({ results }) {
  const portal = useLocation().pathname.split("/")[1];
  return results.map(({ tool, data }) => {
    const Card = CARDS[tool];
    return Card && data && !data.error ? <Card key={tool} data={data} portal={portal} /> : null;
  });
}
