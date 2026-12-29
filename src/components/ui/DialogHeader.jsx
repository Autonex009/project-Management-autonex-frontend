/* eslint-disable react/prop-types */
import IconTile from "./IconTile";
import Modal from "./Modal";

/** Top of a dialog: icon tile, title and a line of context. */
export default function DialogHeader({ icon, tone, title, subtitle, badge, onClose }) {
  return (
    <Modal.Header onClose={onClose}>
      <div className="flex items-center gap-2.5">
        <IconTile icon={icon} tone={tone} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3>{title}</h3>
            {badge}
          </div>
          {subtitle && <p className="truncate text-[12px] text-muted">{subtitle}</p>}
        </div>
      </div>
    </Modal.Header>
  );
}
