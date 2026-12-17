import { pageNumber, pageSize } from "@/lib/listings";
import { Query } from "node-appwrite";
import { preferenceHash } from "@/lib/db";
import { Select } from "@/app/select";
import { PreferenceTabs } from "./preferences";
import { icons } from "./shell";
import {
  CheckCircleIcon,
  ArrowUpRightIcon,
  BookmarkSimpleIcon,
  HeartIcon,
  ClockCounterClockwiseIcon,
  UsersThreeIcon,
  PaperPlaneTiltIcon,
  SignOutIcon,
} from "@phosphor-icons/react/ssr";
import { notFound } from "next/navigation";
import Link from "@/app/link";
import type { Catalog, Profile } from "@/lib/model";
import {
  mine,
  rows,
  preferenceTags,
  preview,
  type Ticket,
  type viewer,
} from "@/lib/db";
import { Form } from "./controls";
const info: Record<string, [string, string]> = {
  about: [
    "Made by humans. Worth your time.",
    "WorthScroll is a free collection of individually reviewed YouTube videos. A person chooses each video. You decide what to play, when to move on, and when to stop.",
  ],
  selection: [
    "How videos are selected",
    "Editors watch individual videos and check authorship, sourcing, accuracy, the title, thumbnail and value for viewers. We exclude Shorts, AI-generated spam, deceptive packaging and reuploads without permission. A featured channel gets no automatic approvals. Report concerns on any watch page.",
  ],
  privacy: [
    "Privacy",
    "Browsing needs no account. Your browser stores your theme and requests the Geist typeface from Google Fonts. YouTube receives requests for thumbnails and embedded players and may use cookies. Appwrite processes your account, email, preferences, library, viewing history and submissions. A private session cookie keeps you signed in. Signed-in playback keeps the 50 most recently played distinct videos, even with recommendations off. Clear history or delete your account from Settings. Reports and submissions are visible to moderators. Guest submissions are not linked to an account. We use network addresses for temporary rate limits and a hashed identifier to prevent duplicate guest reports. Avoid including sensitive information.",
  ],
  terms: [
    "Terms of use",
    "Use WorthScroll for lawful discovery. Do not spam the submission form or impersonate another person. Only submit public links. Editors may decline or remove any listing. Videos and descriptions belong to their creators. External sites and offers are independent of WorthScroll. By using the YouTube player you agree to the YouTube Terms of Service.",
  ],
  support: [
    "Support WorthScroll",
    "Viewing is free. You can help by recommending thoughtful work, reporting problems, contributing code or sharing the project. We do not sell placement or access.",
  ],
};
export async function Other({
  page,
  u,
  p,
  data,
  query,
}: {
  page: string;
  u: Awaited<ReturnType<typeof viewer>>;
  p: Profile;
  data: Catalog;
  query: Record<string, string>;
}) {
  if (Object.hasOwn(info, page))
    return (
      <section className="prose">
        <h1>{info[page][0]}</h1>
        <p>{info[page][1]}</p>
        <p>
          <Link href="/submit">Recommend a video or creator</Link> ·{" "}
          <a href="https://github.com/anirudhxp/worthscroll">
            Open-source repository
          </a>
        </p>
        <p>
          WorthScroll uses YouTube API Services.{" "}
          <a href="https://www.youtube.com/t/terms">YouTube Terms</a> ·{" "}
          <a href="https://policies.google.com/privacy">
            Google Privacy Policy
          </a>
        </p>
      </section>
    );
  const warning = preview && (
    <p className="text-sm">
      Local preview · Connect Appwrite to enable accounts and submissions.
    </p>
  );
  if (page === "submit") {
    const current = pageNumber(query.page);
    const requests = u
      ? await rows<Ticket>("submissions", pageSize + 1, [
          ...mine(u.id),
          Query.orderDesc("$createdAt"),
          Query.orderDesc("$id"),
          Query.offset((current - 1) * pageSize),
          Query.select(["$id", "url", "status"]),
        ])
      : [];
    return (
      <section className="prose">
        <h1>Recommend a video or creator</h1>
        {warning}
        <Form op="submit" className="stack">
          <input hidden name="website" tabIndex={-1} autoComplete="off" />
          <label>
            YouTube URL
            <input
              required
              name="url"
              type="url"
              placeholder="https://www.youtube.com/…"
            />
          </label>
          <label>
            Suggested category
            <Select name="category">
              {data.categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </Select>
          </label>
          <label>
            Why is it worth watching?
            <textarea
              name="reason"
              rows={5}
              required
              minLength={5}
              maxLength={2000}
            />
          </label>
          <button className="btn primary">Submit for review</button>
        </Form>
        {u && (
          <>
            <h2>Your submissions</h2>
            {requests.slice(0, pageSize).map((t) => (
              <p key={t.$id}>
                {t.url} · {t.status}
              </p>
            ))}
            <div className="row">
              {current > 1 && (
                <Link className="btn" href={"/submit?page=" + (current - 1)}>
                  Previous
                </Link>
              )}
              {requests.length > pageSize && (
                <Link className="btn" href={"/submit?page=" + (current + 1)}>
                  Next
                </Link>
              )}
            </div>
          </>
        )}
      </section>
    );
  }
  if (u && page === "account") {
    const tags = [...new Set([...(await preferenceTags()), ...p.tags])].sort();
    const links = [
      ["Saved videos", "saved", BookmarkSimpleIcon, p.saved.length],
      ["Liked videos", "liked", HeartIcon, p.likes.length],
      ["Following", "following", UsersThreeIcon, p.follows.length],
      ["Watch history", "history", ClockCounterClockwiseIcon, null],
      ["My submissions", "submit", PaperPlaneTiltIcon, null],
    ] as const;
    return (
      <section className="settingsPage">
        <div className="settingsHeading">
          <h1>My account</h1>
          <Form op="logout">
            <button className="btn">
              <SignOutIcon size={18} />
              Sign out
            </button>
          </Form>
        </div>
        <div className="identity">
          <span className="initials">
            {(u.name || u.email)
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((n) => n[0])
              .join("")
              .toUpperCase()}
          </span>
          <div>
            <strong>
              {u.name}{" "}
              {u.verified && (
                <CheckCircleIcon
                  size={19}
                  weight="fill"
                  aria-label="Verified email"
                />
              )}
            </strong>
            <small>{u.email}</small>
          </div>
          {!u.verified && (
            <Form op="resend">
              <button className="btn">Resend verification email</button>
            </Form>
          )}
        </div>
        <PreferenceTabs
          profile={
            <>
              <input
                type="hidden"
                name="revision"
                value={preferenceHash(p, u.name)}
              />
              <h2>Profile & appearance</h2>
              <div className="settingsFields">
                <label>
                  Display name
                  <input
                    name="name"
                    required
                    pattern={String.raw`.*\S.*`}
                    maxLength={120}
                    autoComplete="name"
                    defaultValue={u.name}
                  />
                </label>
                <label>
                  Theme
                  <Select name="theme" defaultValue={p.theme} key={p.theme}>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </Select>
                </label>
                <label>
                  Video layout
                  <Select name="display" defaultValue={p.display}>
                    <option value="grid">Grid</option>
                    <option value="compact">Compact</option>
                  </Select>
                </label>
              </div>
            </>
          }
          interests={
            <div key={JSON.stringify([p.personal, p.interests, p.tags])}>
              <h2>Recommendations</h2>
              <p>
                Choose what you’d like to see more of. You can pick multiple
                topics.
              </p>
              <label className="personalChoice">
                <input
                  type="checkbox"
                  name="personal"
                  defaultChecked={p.personal}
                />
                Personalize recommendations
              </label>
              <fieldset>
                <legend>Categories</legend>
                <div className="choices">
                  {data.categories.map((c) => {
                    const Icon =
                      icons[c.icon as keyof typeof icons] || icons.Hash;
                    return (
                      <label key={c.slug}>
                        <input
                          type="checkbox"
                          name="interests"
                          value={c.slug}
                          defaultChecked={p.interests.includes(c.slug)}
                        />
                        <Icon size={21} weight="duotone" />
                        {c.name}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              {tags.length > 0 && (
                <fieldset>
                  <legend>Tags</legend>
                  <div className="row">
                    {tags.map((t) => (
                      <label key={t}>
                        <input
                          type="checkbox"
                          name="tags"
                          value={t}
                          defaultChecked={p.tags.includes(t)}
                        />
                        {t}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              <details>
                <summary>How recommendations work</summary>
                <p>
                  We use your follows, likes, interests, shared tags and recent
                  viewing, along with editor picks and unfamiliar topics.
                  Personalized suggestions skip dismissed videos and the 50 most
                  recent videos in your history. Turn personalization off to see
                  editorial and related suggestions only.
                </p>
              </details>
            </div>
          }
          library={
            <>
              <h2>Your library</h2>
              <div className="libraryLinks">
                {links.map(([name, path, Icon, count]) => (
                  <Link href={"/" + path} key={path}>
                    <Icon size={22} weight="duotone" />
                    {name}
                    <span>{count}</span>
                    <ArrowUpRightIcon size={18} />
                  </Link>
                ))}
              </div>
            </>
          }
          privacy={
            <>
              <h2>Privacy & data</h2>
              <div className="dataAction">
                <div>
                  <strong>Watch history</strong>
                  <p>
                    Remove the record of videos you’ve played while signed in.
                  </p>
                </div>
                <Form op="clear" confirm="Clear your watch history?">
                  <button className="btn">Clear history</button>
                </Form>
              </div>
              <div className="dataAction">
                <div>
                  <strong>Personalization</strong>
                  <p>
                    Clear history, likes, follows, interests and dismissals.
                    Keep saved videos and display preferences.
                  </p>
                </div>
                <Form
                  op="resetProfile"
                  confirm="Clear history, likes, follows, interests and dismissals? Saved videos will stay."
                >
                  <button className="btn">Reset personalization</button>
                </Form>
              </div>
              <details className="danger">
                <summary>Delete account</summary>
                <Form
                  op="delete"
                  className="stack"
                  confirm="Permanently delete your account and personal data?"
                >
                  <label>
                    Current password
                    <input
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      required
                    />
                  </label>
                  <label>
                    Type DELETE to confirm
                    <input name="confirm" required pattern="DELETE" />
                  </label>
                  <button className="btn">Delete permanently</button>
                </Form>
              </details>
            </>
          }
        />
      </section>
    );
  }
  const names: Record<string, string> = {
    login: "Sign in",
    register: "Create account",
    forgot: "Recover password",
    verify: "Verify email",
    reset: "Set new password",
  };
  const op = ["account", "saved", "history", "liked", "following"].includes(
    page,
  )
    ? "login"
    : page;
  if (!Object.hasOwn(names, op)) notFound();
  return (
    <section className="prose account">
      <h1>{names[op]}</h1>
      {warning}
      <Form op={op} className="stack">
        {op === "register" && (
          <label>
            Name
            <input name="name" required />
          </label>
        )}
        {["verify", "reset"].includes(op) ? (
          <>
            <input type="hidden" name="userId" value={query.userId || ""} />
            <input type="hidden" name="secret" value={query.secret || ""} />
          </>
        ) : (
          <label>
            Email
            <input name="email" type="email" required />
          </label>
        )}
        {!["verify", "forgot"].includes(op) && (
          <label>
            Password
            <input
              name="password"
              type="password"
              minLength={8}
              required
              autoComplete={
                op === "login" ? "current-password" : "new-password"
              }
            />
          </label>
        )}
        <div className="authActions">
          <button className="btn primary">{names[op]}</button>
          {(op === "login" || op === "register") && (
            <Link href="/forgot">Forgot password?</Link>
          )}
        </div>
      </Form>
      <p className="authPrompt">
        {op === "login" ? (
          <>
            Don’t have an account? <Link href="/register">Create account</Link>
          </>
        ) : (
          <>
            Already have an account? <Link href="/login">Sign in</Link>
          </>
        )}
      </p>
    </section>
  );
}
