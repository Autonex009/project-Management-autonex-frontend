/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import { CameraOff } from "lucide-react";
import Badge from "../ui/Badge";
import Button from "../ui/Button";

/**
 * The camera panel of the exam screen: a mirrored live picture, or a note about
 * what shows here. In the real test it is the stream being recorded; in the
 * admin preview it is the admin's own webcam, which is never saved or sent.
 */
export function CameraMonitorCard({
  videoRef,
  live = false,
  liveLabel = "Recording",
  note = "Your camera shows here during the test",
  onEnable,
  enableLabel = "Turn on camera",
  error = "",
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-[13px] font-semibold text-ink">Camera</h2>
        <Badge tone={live ? "red" : "neutral"} dot={live}>
          {live ? liveLabel : "Off"}
        </Badge>
      </div>
      {live ? (
        <video ref={videoRef} muted autoPlay playsInline className="aspect-video w-full scale-x-[-1] rounded-control border border-line bg-ink object-cover" />
      ) : (
        <div className="flex min-h-[110px] flex-col items-center justify-center gap-2 rounded-control border border-dashed border-[#A9B0C6] bg-surface-sunken px-3 py-2.5 text-center">
          <CameraOff className="h-[18px] w-[18px] text-muted" strokeWidth={2} aria-hidden="true" />
          <span className="text-[12.5px] leading-snug text-muted">{note}</span>
          {onEnable && (
            <Button variant="outline" className="!px-[13px] !text-brand-dark" onClick={onEnable}>
              {enableLabel}
            </Button>
          )}
        </div>
      )}
      {error && <p className="text-[12px] text-[#A3142D]">{error}</p>}
    </div>
  );
}

/** Admin preview: the author can turn on their own webcam to see the real layout. */
export function PreviewCameraMonitor({ onPermissionPendingChange }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const closedRef = useRef(false);
  const [live, setLive] = useState(false);
  const [error, setError] = useState("");

  // Release the camera when the preview closes
  useEffect(() => {
    closedRef.current = false;
    return () => {
      closedRef.current = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (live && videoRef.current) videoRef.current.srcObject = streamRef.current;
  }, [live]);

  const enable = async () => {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser can't open a camera here.");
      return;
    }
    onPermissionPendingChange?.(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false,
      });
      // Closed while the browser was still asking: let the camera go again.
      if (closedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      setLive(true);
    } catch {
      setError("Camera access was blocked or no camera was found.");
    } finally {
      onPermissionPendingChange?.(false);
    }
  };

  return <CameraMonitorCard videoRef={videoRef} live={live} liveLabel="Live, not recorded" note="Optional in this preview" onEnable={enable} error={error} />;
}

export default CameraMonitorCard;
