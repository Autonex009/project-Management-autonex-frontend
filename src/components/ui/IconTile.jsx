/* eslint-disable react/prop-types */
import { toneOf } from "./tones";

const SIZES = {
  sm: "h-[28px] w-[28px] rounded-lg [&>svg]:h-[14px] [&>svg]:w-[14px]",
  md: "h-[35px] w-[35px] rounded-lg [&>svg]:h-4 [&>svg]:w-4",
  lg: "h-[37px] w-[37px] rounded-[8px] [&>svg]:h-[18px] [&>svg]:w-[18px]",
};

/**
 * Square icon tile that leads a card, dialog or section title.
 *   <IconTile icon={Users2} tone="green" />           solid colour, white icon
 *   <IconTile icon={Users2} tone="green" soft />      tinted, coloured icon
 */
export default function IconTile({ icon: Icon, tone = "brand", size = "sm", soft = false, className = "" }) {
  const t = toneOf(tone);
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center ${SIZES[size] || SIZES.sm} ${
        soft ? `${t.tint} ${t.text}` : t.solid
      } ${className}`}
    >
      {Icon && <Icon strokeWidth={2} />}
    </span>
  );
}
