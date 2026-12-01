import Link from "next/link";
import { notFound } from "next/navigation";
import Topbar from "../../topbar";
import { requireUser } from "@/lib/user";
import { isAdmin } from "@/lib/academy";
import { canPost, getChannel, getFeed, type Post } from "@/lib/community";
import { EMOJIS, initials, isUuid, postTime } from "@/lib/community-utils";
import { paragraphs, videoEmbedUrl } from "@/lib/lesson-utils";
import { addComment, deleteComment, deletePost, toggleReaction } from "../actions";
import Composer from "./composer";
import Refresher from "./refresher";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  await params;
  return { title: "Community · Mastertrainer Academy" };
}

export default async function ChannelPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ voor?: string }>;
}) {
  const { id } = await params;
  const { voor } = await searchParams;
  if (!isUuid(id)) notFound();
  const { supabase, email, userId } = await requireUser();
  const before = voor && !Number.isNaN(Date.parse(voor)) ? voor : undefined;
  const [channel, admin, mayPost] = await Promise.all([getChannel(supabase, id), isAdmin(supabase), canPost(supabase, id)]);
  if (!channel) notFound();
  const { posts, more } = await getFeed(supabase, id, userId, before);
  const now = new Date();
  const moodboard = channel.layout === "moodboard";

  return (
    <>
      <Topbar email={email} admin={admin} />
      <main>
        <p className="crumbs"><Link href="/kanalen">Community</Link></p>
        <h1>{channel.name}</h1>
        {channel.description && <p className="sub">{channel.description}</p>}
        {!before && <Refresher />}

        {!before && (mayPost ? (
          <Composer channelId={id} userId={userId} moodboard={moodboard}
            placeholder={moodboard ? "Korte omschrijving bij je foto of video…" : `Deel iets met ${channel.name}…`} />
        ) : (
          <p className="note">In dit kanaal plaatst de academy de berichten. Jij kunt reageren en een emoji geven.</p>
        ))}

        {posts.length === 0 ? (
          <div className="card"><p className="muted">{before ? "Geen oudere berichten." : "Nog geen berichten. Plaats het eerste!"}</p></div>
        ) : (
          <ul className={moodboard ? "moodboard" : "feed"}>
            {posts.map((p) => (moodboard
              ? <MoodTile key={p.id} post={p} channelId={id} userId={userId} admin={admin} now={now} />
              : <PostCard key={p.id} post={p} channelId={id} userId={userId} admin={admin} now={now} />))}
          </ul>
        )}

        {more && (
          <p className="more"><Link href={`/kanalen/${id}?voor=${encodeURIComponent(posts[posts.length - 1].created_at)}`} className="btn">Oudere berichten</Link></p>
        )}
        {before && <p className="more"><Link href={`/kanalen/${id}`}>Terug naar de nieuwste berichten</Link></p>}
      </main>
    </>
  );
}

function Author({ name, isAdmin }: { name: string; isAdmin: boolean }) {
  return (
    <span className="author">
      <strong>{name}</strong>
      {isAdmin && <span className="badge small">Academy</span>}
    </span>
  );
}

function Body({ text }: { text: string | null }) {
  return (
    <>
      {paragraphs(text).map((lines, i) => (
        <p key={i}>{lines.map((l, j) => (<span key={j}>{j > 0 && <br />}{l}</span>))}</p>
      ))}
    </>
  );
}

function PostCard({ post: p, channelId, userId, admin, now }: { post: Post; channelId: string; userId: string; admin: boolean; now: Date }) {
  const embed = p.video_url ? videoEmbedUrl(p.video_url, "") : null;
  const mayDelete = admin || p.author_user === userId;
  return (
    <li className="card post">
      <header className="post-head">
        <span className={p.author_admin ? "avatar academy" : "avatar"} aria-hidden="true">{initials(p.author_name)}</span>
        <div>
          <Author name={p.author_name} isAdmin={p.author_admin} />
          <time dateTime={p.created_at} className="muted small">{postTime(p.created_at, now)}</time>
        </div>
        {mayDelete && (
          <form action={deletePost} className="post-delete">
            <input type="hidden" name="channel_id" value={channelId} />
            <input type="hidden" name="post_id" value={p.id} />
            <button type="submit" className="link danger small">Verwijderen</button>
          </form>
        )}
      </header>

      {p.body && <div className="post-body"><Body text={p.body} /></div>}

      {p.media_url && p.media_kind === "afbeelding" && (
        // eslint-disable-next-line @next/next/no-img-element -- tijdelijke link uit Supabase Storage
        <img src={p.media_url} alt="" className="post-media" loading="lazy" />
      )}
      {p.media_url && p.media_kind === "video" && <video src={p.media_url} controls preload="metadata" className="post-media" />}
      {p.media_url && p.media_kind === "audio" && <audio src={p.media_url} controls preload="metadata" className="post-audio" />}
      {embed && (
        <div className="video post-media">
          <iframe src={embed} title="Video" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen loading="lazy" />
        </div>
      )}

      <Reactions post={p} channelId={channelId} />
      <Comments post={p} channelId={channelId} userId={userId} admin={admin} now={now} />
    </li>
  );
}

function Reactions({ post: p, channelId, compact = false }: { post: Post; channelId: string; compact?: boolean }) {
  const used = new Set(p.reactions.map((r) => r.emoji));
  return (
      <div className={compact ? "reactions compact" : "reactions"}>
        {p.reactions.map((r) => (
          <form key={r.emoji} action={toggleReaction}>
            <input type="hidden" name="channel_id" value={channelId} />
            <input type="hidden" name="post_id" value={p.id} />
            <input type="hidden" name="emoji" value={r.emoji} />
            <button type="submit" className={r.mine ? "chip mine" : "chip"} aria-pressed={r.mine}
              title={r.mine ? "Jouw emoji weghalen" : "Ook geven"}>
              {r.emoji} <span>{r.count}</span>
            </button>
          </form>
        ))}
        <details className="emoji-picker">
          <summary className="chip" title="Emoji geven" aria-label="Emoji geven">☺︎+</summary>
          <div className="emoji-menu">
            {EMOJIS.filter((e) => !used.has(e)).map((e) => (
              <form key={e} action={toggleReaction}>
                <input type="hidden" name="channel_id" value={channelId} />
                <input type="hidden" name="post_id" value={p.id} />
                <input type="hidden" name="emoji" value={e} />
                <button type="submit" className="emoji">{e}</button>
              </form>
            ))}
          </div>
        </details>
        {!compact && p.comments.length > 0 && (
          <span className="muted small comment-count">
            {p.comments.length === 1 ? "1 reactie" : `${p.comments.length} reacties`}
          </span>
        )}
      </div>
  );
}

function Comments({ post: p, channelId, userId, admin, now }: { post: Post; channelId: string; userId: string; admin: boolean; now: Date }) {
  return (
    <>

      {p.comments.length > 0 && (
        <ul className="comments">
          {p.comments.map((c) => (
            <li key={c.id}>
              <span className={c.author_admin ? "avatar small academy" : "avatar small"} aria-hidden="true">{initials(c.author_name)}</span>
              <div className="bubble">
                <div className="bubble-head">
                  <Author name={c.author_name} isAdmin={c.author_admin} />
                  <time dateTime={c.created_at} className="muted small">{postTime(c.created_at, now)}</time>
                  {(admin || c.author_user === userId) && (
                    <form action={deleteComment}>
                      <input type="hidden" name="channel_id" value={channelId} />
                      <input type="hidden" name="comment_id" value={c.id} />
                      <button type="submit" className="link danger small">Verwijderen</button>
                    </form>
                  )}
                </div>
                <Body text={c.body} />
              </div>
            </li>
          ))}
        </ul>
      )}

      <form action={addComment} className="comment-form">
        <input type="hidden" name="channel_id" value={channelId} />
        <input type="hidden" name="post_id" value={p.id} />
        <input name="body" required maxLength={2000} placeholder="Schrijf een reactie…" aria-label="Reactie" autoComplete="off" />
        <button type="submit" className="secondary">Reageer</button>
      </form>
    </>
  );
}

// Moodboard: foto of video groot, daaronder de korte omschrijving, emoji's en (ingeklapt) de reacties.
function MoodTile({ post: p, channelId, userId, admin, now }: { post: Post; channelId: string; userId: string; admin: boolean; now: Date }) {
  const embed = p.video_url ? videoEmbedUrl(p.video_url, "") : null;
  const mayDelete = admin || p.author_user === userId;
  return (
    <li className="card mood">
      {p.media_url && p.media_kind === "afbeelding" && (
        // eslint-disable-next-line @next/next/no-img-element -- tijdelijke link uit Supabase Storage
        <img src={p.media_url} alt={p.body ?? ""} loading="lazy" className="mood-media" />
      )}
      {p.media_url && p.media_kind === "video" && <video src={p.media_url} controls preload="metadata" playsInline className="mood-media" />}
      {embed && (
        <div className="video mood-media">
          <iframe src={embed} title="Video" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen loading="lazy" />
        </div>
      )}
      <div className="mood-body">
        {p.body && <p className="mood-caption">{p.body}</p>}
        <p className="mood-meta">
          <span className={p.author_admin ? "avatar small academy" : "avatar small"} aria-hidden="true">{initials(p.author_name)}</span>
          <span><strong>{p.author_name}</strong> · {postTime(p.created_at, now)}</span>
          {mayDelete && (
            <form action={deletePost}>
              <input type="hidden" name="channel_id" value={channelId} />
              <input type="hidden" name="post_id" value={p.id} />
              <button type="submit" className="link danger small" aria-label="Verwijderen" title="Verwijderen">✕</button>
            </form>
          )}
        </p>
        <Reactions post={p} channelId={channelId} compact />
        <details className="mood-comments">
          <summary>{p.comments.length === 0 ? "Reageer" : p.comments.length === 1 ? "1 reactie" : `${p.comments.length} reacties`}</summary>
          <Comments post={p} channelId={channelId} userId={userId} admin={admin} now={now} />
        </details>
      </div>
    </li>
  );
}
