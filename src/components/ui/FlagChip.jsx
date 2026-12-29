/* eslint-disable react/prop-types */
import HoverCard from "./HoverCard";

const FLAG_TONES = { orange: "text-[#B26A00]", red: "text-[#D12F49]" };

/**
 * Small icon flag beside an employee's name, labelled on hover or focus.
 *
 * The name cell has very little room, so anything worth flagging goes in as an
 * icon rather than a worded pill. The label is drawn above the page, so the
 * table's edge cannot cut it off.
 */
const FlagChip = ({ icon: Icon, label, tone = "orange" }) => (
  <HoverCard content={<span className="font-semibold">{label}</span>} width={Math.min(240, label.length * 7 + 28)} className="flex shrink-0">
    <span role="img" tabIndex={0} aria-label={label} className={`cursor-help rounded-full ${FLAG_TONES[tone] || FLAG_TONES.orange}`}>
      <Icon className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
    </span>
  </HoverCard>
);

export default FlagChip;
