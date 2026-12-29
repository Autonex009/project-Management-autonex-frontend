/* eslint-disable react/prop-types */
import { useState } from "react";
import UserAvatar from "../ui/UserAvatar";
import { Glyph } from "./dashParts";

const HEXAGON =
  "36,3 50.3,11.2 64.6,19.5 64.6,36 64.6,52.5 50.3,60.8 36,69 21.7,60.8 7.4,52.5 7.4,36 7.4,19.5 21.7,11.2";
const HEXAGONS = [
  { at: "20 -60", filled: true },
  { at: "238 -128" },
  { at: "238 120" },
  { at: "456 -8", filled: true },
];

function CheckinStatus({ status }) {
  const Tag = status.onClick ? "button" : "div";
  return (
    <Tag
      {...(status.onClick ? { type: "button", onClick: status.onClick } : {})}
      className={`flex items-center gap-[11px] rounded-xl bg-white py-[10.4px] pl-[11px] pr-4 text-left text-ink ${
        status.onClick ? "transition-colors hover:bg-[#F3F5FF]" : ""
      }`}
    >
      <span
        className={`grid h-[37px] w-[37px] shrink-0 place-items-center rounded-[9px] text-white ${
          status.done ? "bg-[#0B7D62]" : "bg-[#B86400]"
        }`}
      >
        <Glyph name={status.done ? "checkCircle" : "clock"} size={18.4} />
      </span>
      <span className="leading-[1.4]">
        <strong className="block text-[14.4px] font-bold tracking-[-.02em]">{status.title}</strong>
        <span className="block text-[12px] text-muted">{status.detail}</span>
      </span>
    </Tag>
  );
}

function EncordCell({ value, canAdd, saving, onSave }) {
  const [draft, setDraft] = useState(null);
  const editing = draft !== null;
  const save = async (e) => {
    e.preventDefault();
    if (!draft.trim() || (await onSave(draft.trim()))) setDraft(null);
  };
  if (editing) {
    return (
      <form onSubmit={save} className="flex items-center gap-1.5">
        <input
          autoFocus
          aria-label="Encord ID"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setDraft(null)}
          placeholder="Enter your Encord ID"
          className="h-[29px] w-[150px] rounded-lg border border-line bg-white px-2 text-[12px] outline-none focus:border-brand"
        />
        <button
          type="submit"
          disabled={saving}
          className="h-[29px] rounded-control-sm bg-brand px-3 text-[12px] font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
        >
          Save
        </button>
      </form>
    );
  }
  return (
    <>
      <InfoText label="Encord ID">{value || <span className="text-[#8F5200]">Not set</span>}</InfoText>
      {!value && canAdd && (
        <button
          type="button"
          onClick={() => setDraft("")}
          className="ml-[5px] h-[29px] rounded-control-sm border border-[#EBC06A] bg-[#FFF6E5] px-3 text-[12px] font-semibold text-[#6B4100] transition-colors hover:bg-[#FFEFCF]"
        >
          Add
        </button>
      )}
    </>
  );
}

const InfoText = ({ label, children }) => (
  <div className="min-w-0 leading-[1.4]">
    <span className="block text-[11.2px] text-muted">{label}</span>
    <strong className="block truncate text-[12.8px] font-semibold">{children}</strong>
  </div>
);

const InfoCell = ({ icon, children }) => (
  <div className="-mb-px flex min-w-0 flex-auto items-center gap-[10.4px] border-b border-r border-line px-[17.6px] py-[11.2px] last:border-r-0">
    <Glyph name={icon} size={16} className="text-brand" />
    {children}
  </div>
);

/** One fact about the job: icon, small label, value and the date it started. */
const JobFact = ({ icon, label, value, since }) => (
  <div className="flex min-w-0 items-center gap-[10.4px] border-[#6570E8] sm:mr-[22.4px] sm:border-r sm:pr-[22.4px] sm:last:mr-0 sm:last:border-r-0 sm:last:pr-0">
    <span className="grid h-[35.2px] w-[35.2px] shrink-0 place-items-center rounded-[9.6px] bg-[#1C2699]">
      <Glyph name={icon} size={16.8} />
    </span>
    <div className="min-w-0 leading-[1.4] sm:whitespace-nowrap">
      <span className="block text-[11.2px] text-[#E3E6FF]">{label}</span>
      <strong className="text-[14.4px] font-bold">{value}</strong>
      {since && <span className="ml-[6.4px] whitespace-nowrap text-[12px] text-[#E3E6FF]">since {since}</span>}
    </div>
  </div>
);

const SKILLS_SHOWN = 4;

function SkillsRow({ skills, onMore }) {
  const [open, setOpen] = useState(false);
  const shown = open ? skills : skills.slice(0, SKILLS_SHOWN);
  const more = skills.length - shown.length;
  return (
    <div className="flex flex-wrap items-center gap-[6.4px]">
      <span className="mr-[4.8px] text-[12px] text-[#E3E6FF]">Skills</span>
      {shown.map((skill) => (
        <span key={skill} className="rounded-full bg-[#1C2699] px-[10.4px] py-1 text-[11.2px] font-semibold leading-[1.45]">
          {skill}
        </span>
      ))}
      {more > 0 && (
        <button
          type="button"
          onClick={onMore || (() => setOpen(true))}
          aria-label={`${more} more skills`}
          className="px-2 py-1 text-[11.2px] font-semibold leading-[1.45] underline underline-offset-2 hover:text-[#E3E6FF]"
        >
          {more} more
        </button>
      )}
    </div>
  );
}

const known = (value) => (value && !["-", "\u2014"].includes(value) ? value : null);

/**
 * Blue welcome card with the contact strip under it.
 * `status` is today's check-in: { done, title, detail, onClick }; leave it out to hide it.
 * `showPhoto` puts the person's photo (initials without one) at the far right.
 * `onMoreSkills` opens the full list elsewhere; without it the row expands in place.
 */
export default function HeroCard({
  profile,
  title,
  status,
  onRequestLeave,
  onProfile,
  profileLabel,
  onMoreSkills,
  showPhoto = false,
  encord,
}) {
  const skills = (profile.skills || []).filter(Boolean);
  const fullTime = /full/i.test(profile.badge || "");
  const joined = known(profile.joiningDate);
  return (
    <section style={{ animationDelay: ".16s" }} className="animate-rise overflow-hidden rounded-2xl border border-[#1D27A3] bg-white text-ink">
      <div className="relative overflow-hidden bg-brand-dark text-white">
        <svg
          aria-hidden="true"
          viewBox="0 0 620 200"
          preserveAspectRatio="xMaxYMid slice"
          className="pointer-events-none absolute right-0 top-0 h-full w-[46%] overflow-visible"
        >
          {HEXAGONS.map(({ at, filled }) => (
            <polygon
              key={at}
              points={HEXAGON}
              transform={`translate(${at}) scale(3.4)`}
              fill={filled ? "#3442D9" : "none"}
              stroke="#7C88F2"
              strokeOpacity=".55"
              strokeWidth="1"
            />
          ))}
        </svg>
        <div className="relative flex flex-wrap items-center gap-x-[22.4px] gap-y-[17.6px] px-4 py-[22.4px] sm:px-6">
          <div
            className={`flex min-w-0 flex-col gap-4 ${
              showPhoto ? "flex-[1_1_100%] sm:flex-[1_1_280px]" : "flex-[1_1_min(100%,496px)]"
            }`}
          >
            <h1 className="text-[24px] font-bold leading-[1.15] tracking-[-.04em] sm:text-[28.8px]">{title}</h1>
            <div className="flex flex-col gap-y-[11.2px] sm:flex-row sm:flex-wrap">
              <JobFact icon="case" label="Designation" value={profile.jobTitle} />
              {profile.badge && (
                <JobFact
                  icon="doc"
                  label="Employment type"
                  value={profile.badge}
                  since={fullTime ? known(profile.fullTimeDate) : null}
                />
              )}
              {joined && <JobFact icon="cal" label="Time at Autonex" value={profile.tenure} since={joined} />}
            </div>
            {skills.length > 0 && <SkillsRow skills={skills} onMore={onMoreSkills} />}
          </div>
          <div className="flex w-full flex-col gap-[11.2px] sm:w-auto">
            {status && <CheckinStatus status={status} />}
            <div className="flex gap-2">
              {onRequestLeave && (
                <button
                  type="button"
                  onClick={onRequestLeave}
                  className="inline-flex h-[38.4px] flex-auto items-center justify-center gap-2 whitespace-nowrap rounded-control border border-white bg-white px-4 text-[12.8px] font-semibold text-brand-dark transition-colors hover:bg-[#EBEDFD]"
                >
                  <Glyph name="plus" size={15.2} /> Request leave
                </button>
              )}
              <button
                type="button"
                onClick={onProfile}
                className="inline-flex h-[38.4px] flex-auto items-center justify-center gap-2 whitespace-nowrap rounded-control border border-[#8F9AF5] px-4 text-[12.8px] font-semibold text-white transition-colors hover:bg-[#3442D9]"
              >
                <Glyph name="user" size={15.2} /> {profileLabel}
              </button>
            </div>
          </div>
          {showPhoto && (
            <UserAvatar
              src={profile.avatarUrl}
              name={profile.name}
              size="h-[124px] w-[124px] text-[36px]"
              rounded="rounded-[20px]"
              className="order-first !border-[3px] !border-white sm:order-none"
            />
          )}
        </div>
      </div>
      <div className="flex flex-wrap">
        <InfoCell icon="mail">
          <InfoText label="Email">{profile.email || "Not set"}</InfoText>
        </InfoCell>
        <InfoCell icon="phone">
          <InfoText label="Contact">{profile.phone || "No phone"}</InfoText>
        </InfoCell>
        <InfoCell icon="card">
          <EncordCell value={profile.encordId} {...encord} />
        </InfoCell>
      </div>
    </section>
  );
}
