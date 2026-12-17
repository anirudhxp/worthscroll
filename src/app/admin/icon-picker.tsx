"use client";
import { useRef, useState } from "react";
import { CaretDownIcon, DiceFiveIcon, XIcon } from "@phosphor-icons/react";
import {
  iconGroups,
  iconNames,
  isCategoryIcon,
  type CategoryIcon,
} from "@/lib/category-icons";

function label(name: CategoryIcon) {
  return name.replace(/([a-z])([A-Z])/g, "$1 $2");
}

function Preview({ name }: { name: CategoryIcon }) {
  return (
    <svg aria-hidden width="24" height="24" viewBox="0 0 256 256">
      <use href={"#category-" + name} />
    </svg>
  );
}

// Read only the name from a Phosphor class or snippet. Never insert pasted markup.
function searchKey(input: string) {
  const name =
    input.match(/\bph-([a-z0-9-]+)/i)?.[1] ??
    input.match(/<(\w+)Icon\b/)?.[1] ??
    input;
  return name
    .toLowerCase()
    .replace(/icon$/, "")
    .replace(/[^a-z0-9]/g, "");
}

function matches(query: string) {
  const exact = iconNames.find((name) => name.toLowerCase() === query);
  return Object.entries(iconGroups)
    .map(([title, names]) => ({
      title,
      icons: names.filter((name) =>
        exact
          ? name === exact
          : name.toLowerCase().includes(query) ||
            searchKey(title).includes(query) ||
            (name === "Horse" && ["chess", "knight"].includes(query)),
      ),
    }))
    .filter((group) => group.icons.length);
}

export function IconPicker({ initial }: { initial?: string }) {
  const [value, setValue] = useState<CategoryIcon>(
    initial && isCategoryIcon(initial) ? initial : "Hash",
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState<string | null>(null);
  const groups = query === null ? [] : matches(searchKey(query));

  function select(name: CategoryIcon) {
    setValue(name);
    dialog.current?.close();
  }

  return (
    <div className="iconField">
      Category icon
      <input type="hidden" name="icon" value={value} />
      <div className="row">
        <button
          type="button"
          className="iconTrigger"
          aria-label={"Choose category icon, " + label(value)}
          aria-haspopup="dialog"
          onClick={() => {
            setQuery("");
            dialog.current?.showModal();
            dialog.current?.querySelector("input")?.focus();
          }}
        >
          <Preview name={value} />
          {label(value)}
          <CaretDownIcon size={17} />
        </button>
        <button
          type="button"
          className="icon"
          aria-label="Choose a random icon"
          title="Choose a random icon"
          onClick={() => {
            const others = iconNames.filter((name) => name !== value);
            setValue(others[Math.floor(Math.random() * others.length)]);
          }}
        >
          <DiceFiveIcon size={23} />
        </button>
      </div>
      <dialog
        className="iconDialog"
        ref={dialog}
        aria-label="Choose a category icon"
        onClose={() => setQuery(null)}
      >
        <div className="row">
          <strong>Choose an icon</strong>
          <button
            type="button"
            className="icon"
            aria-label="Close icon picker"
            onClick={() => dialog.current?.close()}
          >
            <XIcon size={19} />
          </button>
        </div>
        <input
          type="search"
          aria-label="Search icons"
          autoComplete="off"
          placeholder="Search or paste a Phosphor class"
          value={query ?? ""}
          onChange={(e) => setQuery(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (groups.length) select(groups[0].icons[0]);
            }
          }}
        />
        <div className="iconResults" key={query}>
          {groups.map(({ title, icons }) => (
            <div key={title}>
              <h3>{title}</h3>
              <div className="iconTiles">
                {icons.map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={value === name}
                    onClick={() => select(name)}
                  >
                    <Preview name={name} />
                    {label(name)}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {!groups.length && (
            <p>No matching icons. Try “cooking” or “ph-soccer-ball”.</p>
          )}
        </div>
      </dialog>
    </div>
  );
}
