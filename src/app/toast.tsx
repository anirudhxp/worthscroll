"use client";
import { useEffect, useState } from "react";
import {
  CheckCircleIcon,
  WarningCircleIcon,
  XIcon,
} from "@phosphor-icons/react";

type Notice = { message: string; error: boolean };
export function notify(message: string, error = false) {
  if (message)
    window.dispatchEvent(
      new CustomEvent<Notice>("worthscroll:toast", {
        detail: { message, error },
      }),
    );
}
export function ToastHost() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [paused, pause] = useState(false);
  useEffect(() => {
    function receive(event: Event) {
      setNotice((event as CustomEvent<Notice>).detail);
    }
    window.addEventListener("worthscroll:toast", receive);
    return () => window.removeEventListener("worthscroll:toast", receive);
  }, []);
  useEffect(() => {
    if (!notice || paused) return;
    const timer = setTimeout(() => setNotice(null), notice.error ? 8500 : 4000);
    return () => clearTimeout(timer);
  }, [notice, paused]);
  if (!notice) return null;
  const Icon = notice.error ? WarningCircleIcon : CheckCircleIcon;
  return (
    <div
      className={"toast " + (notice.error ? "toastError" : "")}
      onPointerEnter={() => pause(true)}
      onPointerLeave={() => pause(false)}
      onFocus={() => pause(true)}
      onBlur={() => pause(false)}
    >
      <Icon weight="duotone" size={25} aria-hidden />
      <span role={notice.error ? "alert" : "status"}>{notice.message}</span>
      <button
        type="button"
        aria-label="Dismiss notification"
        className="icon"
        onClick={() => {
          setNotice(null);
          pause(false);
        }}
      >
        <XIcon size={17} />
      </button>
    </div>
  );
}
