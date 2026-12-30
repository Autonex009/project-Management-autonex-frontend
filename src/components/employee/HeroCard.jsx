/* eslint-disable react/prop-types */
import { useState } from "react";
import UserAvatar from "../ui/UserAvatar";
import { Glyph, WhiteTile } from "./dashParts";
import { Skyline, WavingPerson } from "./heroPictures";

/** Today's check-in beside the greeting; a button while it is still to do. */
function CheckinStatus({ status }) {
  const pill =
    "inline-flex h-[28.8px] items-center gap-[6.4px] whitespace-nowrap rounded-full border text-[12px] font-semibold";
  if (status.done) {
    return (
      <span role="status" className={`${pill} border-[#BFC6F7] bg-white/75 pl-[7.2px] pr-[11.2px] text-brand-dark`}>
        <Glyph name="checkCircle" size={15.2} />
        {status.label}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={status.onClick}
      className={`${pill} border-[#EBC06A] bg-[#FFF3DB] pl-[9.6px] pr-[7.2px] text-[#6B4100] transition-colors hover:bg-[#FFE9BE]`}
    >
      <Glyph name="clock" size={14.4} />
      {status.label}
      <Glyph name="next" size={12} />
    </button>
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
  <div className="flex min-w-0 items-center gap-[10.4px] border-line sm:mr-[22.4px] sm:border-r sm:pr-[22.4px] sm:last:mr-0 sm:last:border-r-0 sm:last:pr-0">
    <WhiteTile icon={icon} tone="brand" size={35.2} />
    <div className="min-w-0 leading-[1.4] sm:whitespace-nowrap">
      <span className="block text-[11.2px] text-muted">{label}</span>
      <strong className="text-[14.4px] font-bold">{value}</strong>
      {since && <span className="ml-[6.4px] whitespace-nowrap text-[12px] text-muted">since {since}</span>}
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
      <span className="mr-[4.8px] text-[12px] text-muted">Skills</span>
      {shown.map((skill) => (
        <span key={skill} className="rounded-full border border-[#CDD3F5] bg-white px-[10.4px] py-[3.2px] text-[11.2px] font-semibold leading-[1.45] text-brand-dark">
          {skill}
        </span>
      ))}
      {more > 0 && (
        <button
          type="button"
          onClick={onMore || (() => setOpen(true))}
          aria-label={`${more} more skills`}
          className="px-2 py-1 text-[11.2px] font-semibold leading-[1.45] text-brand-dark underline underline-offset-2 hover:text-ink"
        >
          {more} more
        </button>
      )}
    </div>
  );
}

const known = (value) => (value && !["-", "\u2014"].includes(value) ? value : null);

/**
 * Welcome banner with the contact strip under it.
 * `greeting` goes before `name`, which carries the colour.
 * `status` is today's check-in: { done, label, onClick }; leave it out to hide it.
 * `showPhoto` puts the person's photo (initials without one) at the far right,
 * where one's own dashboard has the waving person.
 * `onEdit` adds an "Edit profile" button beside the name.
 * `onMoreSkills` opens the full list elsewhere; without it the row expands in place.
 */
export default function HeroCard({ profile, greeting, name, status, onEdit, onMoreSkills, showPhoto = false, encord }) {
  const skills = (profile.skills || []).filter(Boolean);
  const fullTime = /full/i.test(profile.badge || "");
  const joined = known(profile.joiningDate);
  return (
    <section
      style={{ animationDelay: ".16s" }}
      className="animate-rise overflow-hidden rounded-2xl border border-line bg-white text-ink"
    >
      <div className="relative overflow-hidden border-b border-[#DDE1F3] bg-[radial-gradient(60%_150%_at_0%_0%,rgba(70,100,255,.16),rgba(70,100,255,0)_100%),linear-gradient(90deg,#F6F7FF,#EAF0FF_60%,#E3EDFF)]">
        <Skyline />
        {!showPhoto && <WavingPerson />}
        <div
          className={`relative flex flex-wrap items-center gap-x-[22.4px] gap-y-[17.6px] px-4 py-[22.4px] sm:px-6 ${
            showPhoto ? "" : "min-[992px]:pr-[288px]"
          }`}
        >
          <div className="flex min-w-0 flex-[1_1_100%] flex-col gap-4 sm:flex-[1_1_280px]">
            <div className="flex flex-wrap items-center gap-x-[14.4px] gap-y-[6.4px]">
              <h1 className="text-[24px] font-bold leading-[1.15] tracking-[-.04em] sm:text-[28.8px]">
                {greeting && `${greeting} `}
                <span className="bg-[linear-gradient(110deg,#3442D9,#7A45E8)] bg-clip-text pr-[.04em] text-transparent">
                  {name}
                </span>
              </h1>
              {status && <CheckinStatus status={status} />}
              {onEdit && (
                <button
                  type="button"
                  onClick={onEdit}
                  className="inline-flex h-[30.4px] items-center gap-1.5 whitespace-nowrap rounded-control-sm border border-line bg-white px-[11px] text-[12px] font-semibold text-brand-dark transition-colors hover:bg-surface-head"
                >
                  <Glyph name="edit" size={13.6} /> Edit profile
                </button>
              )}
            </div>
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
