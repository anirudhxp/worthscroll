"use client";

import { useState, type ReactNode } from "react";
import {
  CaretLeftIcon,
  CaretRightIcon,
  SparkleIcon,
} from "@phosphor-icons/react";

// The guest renderer emits this same markup, then binds its lightweight controls.
export function Featured({ children }: { children: ReactNode[] }) {
  const [index, setIndex] = useState(0);
  const count = children.length;
  const first = index % count;
  return (
    <section
      className="hero"
      aria-label="Featured videos"
      aria-roledescription="carousel"
      data-count={count}
    >
      <div className="pickHeading">
        <h1>
          <SparkleIcon weight="fill" size={21} />
          {count === 1 ? "Editor’s pick" : "Editor’s picks"}
        </h1>
        {count > 1 && (
          <div className="pager">
            <button
              data-step="-1"
              aria-label="Previous pick"
              onClick={() => setIndex((first + count - 1) % count)}
            >
              <CaretLeftIcon weight="bold" />
            </button>
            {children.map((_, i) => (
              <button
                className="dot"
                key={i}
                data-index={i}
                aria-current={i === first}
                aria-label={"Show pick " + (i + 1)}
                onClick={() => setIndex(i)}
              />
            ))}
            <button
              data-step="1"
              aria-label="Next pick"
              onClick={() => setIndex((first + 1) % count)}
            >
              <CaretRightIcon weight="bold" />
            </button>
          </div>
        )}
      </div>
      <div className="pickTrack" aria-live="polite">
        {children.slice(first).concat(children.slice(0, first))}
      </div>
    </section>
  );
}
