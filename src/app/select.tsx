import type { ComponentProps } from "react";
import {
  CaretDownIcon,
  TagIcon,
  UserIcon,
  SortAscendingIcon,
  PaletteIcon,
  SquaresFourIcon,
  ShapesIcon,
  ListChecksIcon,
} from "@phosphor-icons/react/ssr";

const icons: Record<string, typeof TagIcon> = {
  category: TagIcon,
  creator: UserIcon,
  sort: SortAscendingIcon,
  theme: PaletteIcon,
  display: SquaresFourIcon,
  icon: ShapesIcon,
  status: ListChecksIcon,
};

export function Select({
  name,
  children,
  ...props
}: ComponentProps<"select"> & { name: string }) {
  const Icon = icons[name] ?? TagIcon;
  return (
    <span className="selectField">
      <Icon aria-hidden size={20} weight="duotone" />
      <select name={name} {...props}>
        {children}
      </select>
      <CaretDownIcon aria-hidden size={16} weight="bold" />
    </span>
  );
}
