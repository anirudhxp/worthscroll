import { notFound } from "next/navigation";
import Link from "next/link";
import type { Catalog, Profile } from "@/lib/model";
import { mine, rows, preview, type Ticket, type viewer } from "@/lib/db";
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
    "Browsing needs no account. Your browser stores your theme. YouTube receives requests for thumbnails and embedded players and may use cookies. Appwrite processes your account, email, preferences, library, viewing history and submissions. A private session cookie keeps you signed in. Signed-in playback records the last play per video, even with recommendations off. Clear history or delete your account from Settings. Reports and submissions are visible to moderators. Guest submissions are not linked to an account. We use network addresses for temporary rate limits and a hashed identifier to prevent duplicate guest reports. Avoid including sensitive information.",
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
  if (page === "submit")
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
            <select name="category">
              {data.categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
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
            {(await rows<Ticket>("submissions", mine(u.id))).map((t) => (
              <p key={t.$id}>
                {t.url} · {t.status}
              </p>
            ))}
          </>
        )}
      </section>
    );
  if (u && page === "account")
    return (
      <section className="prose">
        <h1>Your account</h1>
        {u.email}
        {!u.verified && (
          <Form op="resend">
            <button className="btn">Resend verification email</button>
          </Form>
        )}
        <div className="row my-5">
          {["following", "saved", "liked", "history", "submit"].map((x) => (
            <Link className="capitalize" key={x} href={"/" + x}>
              {x}
            </Link>
          ))}
        </div>
        <Form op="preferences" className="stack">
          <label>
            Display name
            <input name="name" required defaultValue={u.name} />
          </label>
          <label>
            Theme
            <select name="theme" defaultValue={p.theme}>
              {["system", "light", "dark"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Layout
            <select name="display" defaultValue={p.display}>
              <option>grid</option>
              <option>compact</option>
            </select>
          </label>
          <h2>Recommendations</h2>
          <label>
            <input
              type="checkbox"
              name="personal"
              defaultChecked={p.personal}
            />
            Personalize recommendations
          </label>
          <p>
            We add points for followed creators, likes, interests, shared tags,
            recent categories, editor picks and unfamiliar topics. We skip
            watched and dismissed videos. Turn this off to see editorial and
            related suggestions only.
          </p>
          <strong>Categories</strong>
          <div className="row">
            {data.categories.map((c) => (
              <label key={c.slug}>
                <input
                  type="checkbox"
                  name="interests"
                  value={c.slug}
                  defaultChecked={p.interests.includes(c.slug)}
                />
                {c.name}
              </label>
            ))}
          </div>
          <strong>Tags</strong>
          <div className="row">
            {Array.from(new Set(data.videos.flatMap((v) => v.tags))).map(
              (t) => (
                <label key={t}>
                  <input
                    type="checkbox"
                    name="tags"
                    value={t}
                    defaultChecked={p.tags.includes(t)}
                  />
                  {t}
                </label>
              ),
            )}
          </div>
          <button className="btn primary">Save preferences</button>
        </Form>
        <div className="row">
          <Form op="clear" confirm="Clear your watch history?">
            <button className="btn">Clear history</button>
          </Form>
          <Form
            op="resetProfile"
            confirm="Clear history, likes, follows, interests and dismissals? Saved videos will stay."
          >
            <button className="btn">Reset personalization</button>
          </Form>
          <Form op="logout">
            <button className="btn">Sign out</button>
          </Form>
        </div>
        <details>
          <summary>Delete account</summary>
          <Form
            op="delete"
            className="stack"
            confirm="Permanently delete your account and personal data?"
          >
            <input
              name="password"
              type="password"
              required
              placeholder="Current password"
            />
            <input
              name="confirm"
              required
              pattern="DELETE"
              placeholder="Type DELETE"
            />
            <button className="btn">Delete permanently</button>
          </Form>
        </details>
      </section>
    );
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
        <button className="btn primary">{names[op]}</button>
      </Form>
      <div className="row">
        {["login", "register", "forgot"]
          .filter((x) => x !== op)
          .map((x) => (
            <Link key={x} href={"/" + x}>
              {names[x]}
            </Link>
          ))}
      </div>
    </section>
  );
}
