import Link from "./link";
const pages = {
  about: [
    "About WorthScroll",
    "Handpicked by humans. Worth your time.",
    [
      [
        "Why I built it",
        "If you have half an hour to learn something, it’s frustrating to spend the first twenty minutes choosing a video. I built WorthScroll to make that choice easier.",
      ],
      [
        "One person makes the final call",
        "I run WorthScroll independently. Anyone can suggest a video or a creator, and I decide what goes into the collection. A clear explanation from a small channel has as much of a chance as a documentary from an established studio.",
      ],
      [
        "What “handpicked” means",
        "A human chooses what belongs here. Software helps organize the collection and recommend videos from it. My judgment has limits, so I welcome corrections and suggestions from people who know a subject better than I do.",
      ],
      [
        "Make it yours",
        "Browse without an account, or sign in to save a lesson, follow a creator and pick up a topic later. When you find what you came for, it’s a good time to close the tab and try it out.",
      ],
    ],
    ["Read the selection guide", "/selection"],
  ],
  selection: [
    "How I choose videos",
    "Before adding a video, I ask a simple question. If a friend gave me half an hour of their day, would I spend it on this?",
    [
      [
        "01   What will someone take away?",
        "A lesson might make a difficult idea click. A film might change how you see a familiar place. A performance might simply be a joy to watch. I look for a reason to recommend that particular video to a particular person.",
        "For a beginner’s programming tutorial, I want to see the finished project, the prerequisites and the steps that get you there. A polished demo that skips the hard part may be inspiring, but it’s a poor first lesson.",
      ],
      [
        "02   Who did the work?",
        "I look for the person or team behind the work and what they contributed. Original reporting, demonstrations, animation, thoughtful commentary and credit for borrowed material all help. I pass on copied uploads, compilations with no meaningful contribution and automated filler.",
        "Tools for editing, translation or captions don’t decide the outcome. What matters is whether a person takes responsibility for the work. If authorship is unclear, I can leave a submission out.",
      ],
      [
        "03   Can the claims be checked?",
        "I look for sources, demonstrations and a clear distinction between evidence and opinion. If a science video makes a surprising claim, I want a way to trace it to the research. For a technical guide, I check whether the tools and versions still make sense.",
        "Selection is a judgment call. I can miss errors, and a useful video can age badly. Inclusion doesn’t certify every claim or endorse a product, sponsor or creator.",
      ],
      [
        "04   Does it respect your time?",
        "I compare the title and thumbnail with what the video delivers. I look for a pace that suits the subject and advertising that viewers can distinguish from the lesson. Misleading packaging, exaggerated promises and long stretches of padding weigh against inclusion.",
        "A two-hour lecture can earn its length. A five-minute explanation can waste it. I exclude YouTube Shorts and focus on videos you can choose to sit down with.",
      ],
      [
        "05   Does the course work in order?",
        "For a maths or programming series, I check the starting level, what each lesson builds on and whether crucial steps are missing. I can bring several reviewed lessons into Studio together. I still review each selected lesson, and new uploads don’t inherit approval.",
        "A playlist can have gaps when lessons are private, restricted, unavailable or still under review. If a missing lesson makes a later one hard to follow, please flag it.",
      ],
      [
        "06   What gets published?",
        "A submission enters a private queue. A public listing needs a reviewed, available and embeddable video, an approved creator and an active category. A channel recommendation never approves an entire back catalog.",
        "Featured is a smaller selection I choose to highlight. Recently added follows the date a video joined WorthScroll. The date on the video itself comes from YouTube. Personal recommendations can change the order you see, but they draw from the same collection.",
      ],
      [
        "Help me make a better decision",
        "When you suggest a video, tell me who it’s for and what makes it worth their time. A timestamp where the explanation shines is especially helpful. You can recommend your own work. Please mention your connection.",
        "If you spot an error, use Report video on its watch page. Include the timestamp, what seems wrong and a source if you have one. I can revisit the listing, correct its categorization or remove it. Placement is never for sale.",
      ],
    ],
    ["Suggest a video or creator", "/submit"],
  ],
  support: [
    "Support WorthScroll",
    "The most useful thing you can send me is a video I would never have found on my own.",
    [
      [
        "Recommend one video",
        "Send a public YouTube link and a sentence about who would benefit. “The diagram at 6:20 finally made recursion click for me” is much more helpful than a list of popular channels.",
      ],
      [
        "Help keep the collection useful",
        "Open Report video on a watch page to flag a broken player, misleading claim or copied upload. Include a timestamp or the original source where possible.",
      ],
      [
        "Share a discovery",
        "Send a friend a lesson that answers a question they’ve been asking. Watching the creator’s other work and supporting them directly also helps.",
      ],
      [
        "Help with the software",
        "You can report a bug or suggest a change on GitHub. Include the page, browser and steps to reproduce it. GitHub issues are public. Leave out private account details, passwords and keys.",
      ],
      [
        "Is there a fee?",
        "WorthScroll is free to use. There’s no paid placement or priority review. YouTube may show ads in its player.",
      ],
    ],
    ["Send a recommendation", "/submit"],
  ],
  privacy: [
    "Privacy",
    "You can search the collection and play videos without creating a WorthScroll account.",
    [
      [
        "When you browse",
        "Your browser sends the pages and searches you request to the site. Hosting services may log requests, including network addresses. WorthScroll uses network addresses for temporary rate limits and a hashed identifier to check for repeated guest reports on the same video.",
        "Your browser can remember your theme and when you dismissed the homepage banner. A short-lived tab preference helps vary watch recommendations. Clearing site data removes those browser preferences.",
      ],
      [
        "When you sign in",
        "Appwrite handles sign-in and stores account details including your name and email. A session cookie keeps you signed in. WorthScroll stores your preferences, interests, saved and liked videos, followed creators and dismissed suggestions.",
        "Starting playback while signed in records the 50 most recently played distinct videos. This list does not track how far you watched. Turning off personalized recommendations does not stop history recording.",
      ],
      [
        "Recommendations and reports",
        "The curator can read the links, reasons and details you submit. Signed-in submissions and reports are linked to your account. Guest submissions have no account link. Please leave sensitive information out of these forms.",
      ],
      [
        "Services your browser contacts",
        "WorthScroll uses YouTube API Services for video and channel information. Loading thumbnails or embedded players can send requests to Google or YouTube before you press play. They may use cookies and receive your IP address and browser details. Google Fonts serves the site typeface.",
        "Public catalog data can be cached by the hosting service and Redis when enabled. Account libraries and private profile data are kept out of the shared public cache.",
      ],
      [
        "Your controls",
        "In My account, open Privacy to clear history, reset personalization or delete your account. Resetting keeps saved videos and display settings. Account deletion removes your profile, linked reports and submissions, history and Appwrite account. A video you recommended may remain in the public collection. Guest submissions aren’t tied to the account.",
        "Your YouTube activity is managed separately through Google. Please don’t post personal information in public issues.",
      ],
    ],
    ["Open account settings", "/account"],
  ],
  terms: [
    "Terms of use",
    "WorthScroll helps you discover videos hosted by YouTube. You can browse for free and choose whether to create an account.",
    [
      [
        "Using the service",
        "Use the site lawfully. Keep your sign-in details private. Don’t impersonate others, send spam, bypass access controls or interfere with the service. Access may be limited to protect users or respond to abuse.",
      ],
      [
        "Submissions and review",
        "Share public links and use your own words to explain your recommendation. By submitting, you allow WorthScroll to store and review the suggestion and list the linked work. A submission does not guarantee publication. I may decline, update or remove listings.",
      ],
      [
        "Creators and rights",
        "Creators and other rights holders retain their rights in videos, descriptions and artwork. A listing does not give you permission to copy or redistribute their work. The open-source license covers the project code. If you believe a listing infringes your rights, report it with a link to the original work.",
      ],
      [
        "YouTube and external links",
        "WorthScroll uses YouTube API Services. By using WorthScroll, you agree to be bound by the YouTube Terms of Service linked below. YouTube controls playback, ads and availability. Other sites linked in descriptions have their own policies.",
      ],
      [
        "Limits of review",
        "A recommendation reflects editorial judgment. Check important claims against original sources before relying on them. Videos, features and access can change. You can stop using the site or delete your account from My account at any time.",
      ],
    ],
    ["Read the privacy policy", "/privacy"],
  ],
} as const;
export function isInfoPage(page: string): page is keyof typeof pages {
  return Object.hasOwn(pages, page);
}
export function InfoPage({ page }: { page: keyof typeof pages }) {
  const [title, lead, sections, [label, href]] = pages[page];
  const email = process.env.SUPPORT_EMAIL;
  return (
    <article className="infoPage">
      <div className="infoEyebrow">WorthScroll</div>
      <h1>{title}</h1>
      <p className="intro">{lead}</p>
      {sections.map(([heading, ...paragraphs]) => (
        <section key={heading}>
          <h2>{heading}</h2>
          {paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </section>
      ))}
      {email && (
        <p>
          Contact the maintainer at <a href={"mailto:" + email}>{email}</a>.
        </p>
      )}
      <div className="row">
        <Link className="btn primary" href={href}>
          {label}
        </Link>
        {page === "support" && (
          <a href="https://github.com/anirudhxp/worthscroll/issues">
            GitHub issues ↗
          </a>
        )}
        {page === "about" && <Link href="/support">Support the project</Link>}
      </div>
      {(page === "privacy" || page === "terms") && (
        <p className="policyLinks">
          <a href="https://www.youtube.com/t/terms">YouTube Terms of Service</a>{" "}
          ·{" "}
          <a href="https://policies.google.com/privacy">
            Google Privacy Policy
          </a>{" "}
          · <a href="https://myactivity.google.com/">Google My Activity</a>
        </p>
      )}
    </article>
  );
}
