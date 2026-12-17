"use client";
import { useRef, useState, type ReactNode } from "react";
import {
  UserCircleIcon,
  SlidersHorizontalIcon,
  BooksIcon,
  ShieldCheckIcon,
} from "@phosphor-icons/react";
import { Form } from "./controls";

const tabs = [
  ["Profile", UserCircleIcon],
  ["Interests", SlidersHorizontalIcon],
  ["Library", BooksIcon],
  ["Privacy", ShieldCheckIcon],
] as const;

export function PreferenceTabs({
  profile,
  interests,
  library,
  privacy,
}: {
  profile: ReactNode;
  interests: ReactNode;
  library: ReactNode;
  privacy: ReactNode;
}) {
  const [active, setActive] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  function panel(index: number, content: ReactNode) {
    return (
      <div
        role="tabpanel"
        id={"settings-panel-" + index}
        aria-labelledby={"settings-tab-" + index}
        hidden={active !== index}
        tabIndex={0}
      >
        {content}
      </div>
    );
  }
  return (
    <>
      <div
        className="settingsTabs"
        role="tablist"
        aria-label="Account settings"
      >
        {tabs.map(([title, Icon], i) => (
          <button
            key={title}
            type="button"
            role="tab"
            ref={(el) => {
              buttons.current[i] = el;
            }}
            id={"settings-tab-" + i}
            aria-selected={active === i}
            aria-controls={"settings-panel-" + i}
            tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => {
              const next = (
                {
                  ArrowRight: (i + 1) % tabs.length,
                  ArrowLeft: (i + tabs.length - 1) % tabs.length,
                  Home: 0,
                  End: tabs.length - 1,
                } as Record<string, number>
              )[e.key];
              if (typeof next !== "number") return;
              e.preventDefault();
              setActive(next);
              buttons.current[next]?.focus();
            }}
          >
            <Icon size={20} weight={active === i ? "duotone" : "regular"} />
            {title}
          </button>
        ))}
      </div>
      <div
        hidden={active > 1}
        onInvalidCapture={(e) => {
          const field = e.target as HTMLInputElement;
          if (field.name === "name" && active !== 0) {
            e.preventDefault();
            setActive(0);
            requestAnimationFrame(() => field.reportValidity());
          }
        }}
      >
        <Form op="preferences" className="settingsForm">
          {panel(0, profile)}
          {panel(1, interests)}
          <button className="btn primary savePreferences">
            Save preferences
          </button>
        </Form>
      </div>
      {panel(2, library)}
      {panel(3, privacy)}
    </>
  );
}
