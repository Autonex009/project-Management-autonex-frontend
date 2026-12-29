import Badge from "./Badge";

const pill = "min-w-[77px] justify-center !text-[12px]";

/**
 * Leave / WFH status pill, keyed by status.
 *
 * Shared so the admin Leaves page and the PM Team Leaves page can't drift into
 * showing the same statuses two different ways.
 */
export const LEAVE_STATUS_TEXT = {
  pending: <Badge tone="amber" className={pill}>Pending</Badge>,
  approved: <Badge tone="green" className={pill}>Approved</Badge>,
  rejected: <Badge tone="red" className={pill}>Rejected</Badge>,
};

export default LEAVE_STATUS_TEXT;
