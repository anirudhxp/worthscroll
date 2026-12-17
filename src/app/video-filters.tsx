import {
  ArrowUpRightIcon,
  CaretDownIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "@phosphor-icons/react/ssr";
import { date, type Category, type Channel } from "@/lib/model";
import type { BrowseUI } from "./browse-view";
import { Select } from "./select";

export function VideoFilters({
  Link,
  query,
  categories,
  channels,
  currentCategory,
  searchPage,
}: {
  Link: BrowseUI["Link"];
  query: Record<string, string>;
  categories: Category[];
  channels: Channel[];
  currentCategory?: Category;
  searchPage: boolean;
}) {
  const { q = "", creator = "", since = "", sort = "" } = query;
  const category = currentCategory?.slug ?? query.category ?? "";
  const selectedCategory = categories.find((c) => c.slug === category);
  const selectedCreator = channels.find((c) => c.id === creator);
  const published =
    /^\d{4}-\d{2}-\d{2}$/.test(since) && Number.isFinite(Date.parse(since))
      ? since
      : "";
  const order =
    sort === "new" ? "Newest" : sort === "added" ? "Recently added" : "";
  const active = [
    {
      name: "category",
      value: category,
      label: selectedCategory?.name ?? category,
    },
    {
      name: "creator",
      value: creator,
      label: selectedCreator?.name ?? creator,
    },
    {
      name: "since",
      value: published,
      label: published && "Since " + date(published),
    },
    { name: "sort", value: order && sort, label: order },
  ].filter((item) => item.value);

  function without(name?: string) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (name)
      for (const item of active) {
        if (item.name !== name) params.set(item.name, item.value);
      }
    return params.size ? "/search?" + params : "/search";
  }

  // On search results the navbar and the controls submit together. Keep
  // the navbar global while browsing an individual category or Explore.
  const form = searchPage ? "siteSearch" : undefined;
  const chips = active.filter(
    (item) => !(currentCategory && item.name === "category"),
  );
  return (
    <div
      className="videoTools"
      key={JSON.stringify([q, category, creator, since, sort])}
    >
      <h1>
        {currentCategory?.name ?? (q ? "Results for “" + q + "”" : "Explore")}
      </h1>
      <details
        className="videoFilters"
        open={searchPage && !q && !active.length}
      >
        <summary className="btn">
          <SlidersHorizontalIcon size={19} aria-hidden />
          Filters
          <CaretDownIcon size={14} weight="bold" aria-hidden />
        </summary>
        <form
          className="filterFields"
          action="/search"
          aria-label="Video filters"
        >
          {!searchPage && q && <input type="hidden" name="q" value={q} />}
          <div>
            <label htmlFor="filterCategory">Category</label>
            <Select
              id="filterCategory"
              form={form}
              name="category"
              defaultValue={category}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <div className="creatorLabel">
              <label htmlFor="filterCreator">Creator</label>
              <Link href="/creators" aria-label="Browse all creators">
                Browse <ArrowUpRightIcon size={13} aria-hidden />
              </Link>
            </div>
            <Select
              id="filterCreator"
              form={form}
              name="creator"
              defaultValue={creator}
            >
              <option value="">All creators</option>
              {channels.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="filterDate">Published since</label>
            <input
              id="filterDate"
              form={form}
              type="date"
              name="since"
              defaultValue={published}
            />
          </div>
          <div>
            <label htmlFor="filterSort">Sort by</label>
            <Select id="filterSort" form={form} name="sort" defaultValue={sort}>
              <option value="">{q ? "Relevance on page" : "Default"}</option>
              <option value="new">Newest</option>
              <option value="added">Recently added</option>
            </Select>
          </div>
          <button form={form} type="submit" className="btn primary">
            Apply filters
          </button>
        </form>
      </details>
      {!!chips.length && (
        <div className="appliedFilters">
          {chips.map(({ name, label }) => (
            <Link
              key={name}
              href={without(name)}
              aria-label={"Remove " + name + " filter, " + label}
            >
              <span>{label}</span>
              <XIcon size={14} weight="bold" aria-hidden />
            </Link>
          ))}
          <Link className="clearFilters" href={without()}>
            Clear filters
          </Link>
        </div>
      )}
    </div>
  );
}
