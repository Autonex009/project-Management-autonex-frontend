/* eslint-disable react/prop-types */
import { useMemo } from "react";
import ChartCard, { ChartEmpty, ChartFrame, ChartNote } from "./ChartCard";
import { dayLabel, hoursOf, niceAxis, oneDecimal } from "../../utils/chartMath";

const HEIGHT = 144;
const TITLE = "Annotation vs review";
const SUBTITLE = "Hours per day, split by work type";

const Total = ({ color, className, label, hours }) => (
  <span className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${className}`}>
    <i className="h-2 w-2 rounded-sm" style={{ background: color }} />
    {label} <strong className="font-bold">{Math.round(hours).toLocaleString("en-IN")}h</strong>
  </span>
);

/** Daily hours as stacked columns: review below, annotation on top. */
const WorkforceSplitAreaChart = ({ data = [], totalAnnotationHours, totalReviewHours }) => {
  const days = useMemo(() => {
    const logged = data.reduce((sum, d) => sum + hoursOf(d), 0);
    const annotationTotal = totalAnnotationHours ?? 0;
    const reviewTotal = totalReviewHours ?? 0;
    const whole = logged > 0 ? logged : annotationTotal + reviewTotal || 1;

    return data.map((d) => ({
      label: dayLabel(d.date),
      annotation: oneDecimal(d.annotation_hours ?? d.annotation ?? hoursOf(d) * (annotationTotal / whole)),
      review: oneDecimal(d.review_hours ?? d.review ?? hoursOf(d) * (reviewTotal / whole)),
    }));
  }, [data, totalAnnotationHours, totalReviewHours]);

  if (!days.length) {
    return (
      <ChartCard title={TITLE} subtitle={SUBTITLE}>
        <ChartEmpty>No hours logged in this period</ChartEmpty>
      </ChartCard>
    );
  }

  const annotation = days.reduce((sum, d) => sum + d.annotation, 0);
  const review = days.reduce((sum, d) => sum + d.review, 0);
  const reviewShare = annotation + review > 0 ? Math.round((review / (annotation + review)) * 100) : 0;
  const axis = niceAxis(Math.max(...days.map((d) => d.annotation + d.review)), 2, 0.02);
  const size = (value) => (value / axis.top) * HEIGHT;

  return (
    <ChartCard
      title={TITLE}
      subtitle={SUBTITLE}
      aside={
        <div className="flex flex-wrap gap-1.5">
          <Total color="#F2A51F" className="border-amber-200 bg-amber-50" label="Annotation" hours={annotation} />
          <Total color="#3442D9" className="border-brand-line bg-brand-soft" label="Review" hours={review} />
        </div>
      }
    >
      <ChartFrame axis={axis} labels={days.map((d) => d.label)} height={HEIGHT} centered>
        <div
          role="img"
          aria-label={`Stacked daily hours: ${Math.round(annotation)} annotation and ${Math.round(review)} review in total`}
          className="relative flex items-end border-b border-[#7C84A3]"
          style={{ height: HEIGHT, gap: days.length > 60 ? 1 : days.length > 35 ? 2 : 5 }}
        >
          {Array.from({ length: axis.count }, (_, i) => (
            <i key={i} className="absolute inset-x-0 border-t border-[#D5DAE7]" style={{ top: (i / axis.count) * HEIGHT }} />
          ))}
          {days.map((d, i) => (
            <div key={i} className="group relative flex h-full min-w-0 max-w-[64px] flex-1 flex-col justify-end gap-px">
              <i className="rounded-t-[3px] bg-[#F2A51F] group-hover:brightness-95" style={{ height: size(d.annotation) }} />
              <i className="bg-brand group-hover:brightness-110" style={{ height: size(d.review) }} />
              <span
                className={`pointer-events-none absolute top-0 z-20 hidden whitespace-nowrap rounded-[7px] bg-ink px-2.5 py-[5px] leading-[1.5] text-white group-hover:block ${
                  i > days.length / 2 ? "right-full mr-1" : "left-full ml-1"
                }`}
              >
                {d.label}
                <br />
                Annotation <strong className="font-bold">{d.annotation}h</strong>
                <br />
                Review <strong className="font-bold">{d.review}h</strong>
              </span>
            </div>
          ))}
        </div>
      </ChartFrame>
      <ChartNote className="mt-auto">
        <strong>{reviewShare}%</strong> of logged time is review,{" "}
        <strong>{annotation + review > 0 ? 100 - reviewShare : 0}%</strong> is annotation
      </ChartNote>
    </ChartCard>
  );
};

export default WorkforceSplitAreaChart;
