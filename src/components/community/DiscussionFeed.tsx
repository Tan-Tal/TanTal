import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowBigUp,
  LogIn,
  MessageSquare,
  Pin,
  PinOff,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { isStaffRole, useAuthUser, useMyRoles } from "@/hooks/use-auth";
import {
  useAddDiscussionComment,
  useAuthorProfiles,
  useCreateDiscussion,
  useDeleteDiscussion,
  useDiscussionCommentCounts,
  useDiscussionComments,
  useDiscussionLikes,
  useDiscussions,
  useToggleDiscussionLike,
  useTogglePinDiscussion,
} from "@/lib/dashboard";
import { formatKolkataDateTime } from "@/lib/datetime";
import { discussionSchema } from "@/lib/forms";
import type { AuthorBadge, DiscussionRow } from "@/lib/platform-types";
import { cn } from "@/lib/utils";

type ContextType = DiscussionRow["context_type"];
type CategoryFilter = "all" | ContextType;
type SortMode = "latest" | "top";

const CATEGORY_OPTIONS: readonly { value: CategoryFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "general", label: "General" },
  { value: "project", label: "Project" },
  { value: "domain", label: "Domain" },
  { value: "event", label: "Event" },
  { value: "learning_path", label: "Learning Path" },
];

const COMPOSER_CATEGORIES: readonly { value: ContextType; label: string }[] = [
  { value: "general", label: "General" },
  { value: "project", label: "Project" },
  { value: "domain", label: "Domain" },
  { value: "event", label: "Event" },
  { value: "learning_path", label: "Learning Path" },
];

const CATEGORY_LABEL: Record<ContextType, string> = {
  general: "General",
  project: "Project",
  domain: "Domain",
  event: "Event",
  learning_path: "Learning Path",
};

const ROLE_DISPLAY: Record<string, string> = {
  admin: "Admin",
  super_admin: "Admin",
  president: "Admin",
  core: "Core",
  core_team: "Core",
  domain_lead: "Domain Lead",
  team_lead: "Team Lead",
  mentor: "Mentor",
  member: "Member",
  alumni: "Alumni",
  applicant: "Newcomer",
  guest: "Newcomer",
};

function formatAuthorRole(topRole?: string | null): string {
  if (!topRole) return "Newcomer";
  const key = topRole.toLowerCase();
  return ROLE_DISPLAY[key] ?? "Member";
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  if (parts.length === 0) return "TC";
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "TC";
}

function AuthorIdentity({
  authorId,
  badge,
  compact = false,
}: {
  authorId: string;
  badge: AuthorBadge | undefined;
  compact?: boolean;
}) {
  const displayName = badge?.display_name?.trim() || "Club Member";
  const roleLabel = formatAuthorRole(badge?.top_role);

  return (
    <div className="flex items-center gap-2">
      <Avatar className={compact ? "h-6 w-6" : "h-8 w-8"}>
        {badge?.avatar_url && <AvatarImage src={badge.avatar_url} alt={displayName} />}
        <AvatarFallback className="font-mono text-[10px] font-semibold">
          {getInitials(displayName)}
        </AvatarFallback>
      </Avatar>
      <div className="flex flex-wrap items-center gap-1.5">
        <Link
          to="/portfolio/$id"
          params={{ id: authorId }}
          onClick={(e) => e.stopPropagation()}
          className="text-xs font-semibold text-foreground hover:text-primary hover:underline"
        >
          {displayName}
        </Link>
        <Badge
          variant={roleLabel === "Admin" || roleLabel === "Core" ? "default" : "outline"}
          className="px-1.5 py-0 font-mono text-[10px]"
        >
          {roleLabel}
        </Badge>
      </div>
    </div>
  );
}

export function DiscussionFeed({
  authRedirectPath = "/community",
  contextLabel = "Club Discussions",
}: {
  authRedirectPath?: string;
  contextLabel?: string;
}) {
  const { user, ready } = useAuthUser();
  const rolesQuery = useMyRoles(user?.id);
  const roles = rolesQuery.data ?? [];
  const isStaff = isStaffRole(roles);

  const isSignedIn = Boolean(user);
  const discussionsQuery = useDiscussions("all", isSignedIn);
  const likesQuery = useDiscussionLikes(isSignedIn);
  const commentCountsQuery = useDiscussionCommentCounts(isSignedIn);

  const createDiscussion = useCreateDiscussion(user?.id);
  const deleteDiscussion = useDeleteDiscussion(user?.id);
  const togglePin = useTogglePinDiscussion();
  const toggleLike = useToggleDiscussionLike(user?.id);
  const addComment = useAddDiscussionComment(user?.id);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [sortBy, setSortBy] = useState<SortMode>("latest");
  const [composerOpen, setComposerOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [postCategory, setPostCategory] = useState<ContextType>("general");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");

  const discussions = useMemo(() => discussionsQuery.data ?? [], [discussionsQuery.data]);
  const likes = useMemo(() => likesQuery.data ?? [], [likesQuery.data]);
  const commentCounts = commentCountsQuery.data ?? {};

  const { likeCounts, likedByMe } = useMemo(() => {
    const counts: Record<string, number> = {};
    const mine = new Set<string>();
    for (const like of likes) {
      counts[like.discussion_id] = (counts[like.discussion_id] ?? 0) + 1;
      if (user && like.user_id === user.id) {
        mine.add(like.discussion_id);
      }
    }
    return { likeCounts: counts, likedByMe: mine };
  }, [likes, user]);

  const filteredDiscussions = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matched = discussions.filter((d) => {
      if (category !== "all" && d.context_type !== category) return false;
      if (!query) return true;
      return d.title.toLowerCase().includes(query) || d.body.toLowerCase().includes(query);
    });

    return [...matched].sort((a, b) => {
      if (sortBy === "top") {
        const diff = (likeCounts[b.id] ?? 0) - (likeCounts[a.id] ?? 0);
        if (diff !== 0) return diff;
      } else if (a.is_pinned !== b.is_pinned) {
        return a.is_pinned ? -1 : 1;
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [discussions, category, search, sortBy, likeCounts]);

  const selectedDiscussion = useMemo(() => {
    if (filteredDiscussions.length === 0) return null;
    return filteredDiscussions.find((d) => d.id === selectedId) ?? filteredDiscussions[0] ?? null;
  }, [filteredDiscussions, selectedId]);

  const commentsQuery = useDiscussionComments(selectedDiscussion?.id ?? null);
  const comments = useMemo(() => commentsQuery.data ?? [], [commentsQuery.data]);

  const authorIds = useMemo(() => {
    const ids = new Set<string>();
    for (const d of discussions) ids.add(d.author_id);
    for (const c of comments) ids.add(c.author_id);
    return Array.from(ids);
  }, [discussions, comments]);

  const authorsQuery = useAuthorProfiles(authorIds);
  const authorProfiles = authorsQuery.data ?? {};

  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    const parsed = discussionSchema.safeParse({
      title,
      body,
      context_type: postCategory,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please complete title and message.");
      return;
    }
    try {
      await createDiscussion.mutateAsync(parsed.data);
      setTitle("");
      setBody("");
      setPostCategory("general");
      setComposerOpen(false);
      toast.success("Discussion thread published");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not publish discussion");
    }
  }

  async function handleToggleLike(discussionId: string) {
    if (!user) {
      toast.error("Sign in to upvote discussions");
      return;
    }
    try {
      await toggleLike.mutateAsync({
        discussionId,
        liked: likedByMe.has(discussionId),
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update upvote");
    }
  }

  async function handleDeleteDiscussion(discussion: DiscussionRow) {
    try {
      await deleteDiscussion.mutateAsync(discussion.id);
      if (selectedId === discussion.id) {
        setSelectedId(null);
      }
      toast.success("Discussion removed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete discussion");
    }
  }

  async function handleTogglePin(discussion: DiscussionRow) {
    try {
      await togglePin.mutateAsync({
        discussionId: discussion.id,
        isPinned: discussion.is_pinned,
      });
      toast.success(discussion.is_pinned ? "Thread unpinned" : "Thread pinned");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update pin status");
    }
  }

  async function handlePostReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDiscussion) return;
    if (!replyBody.trim()) {
      toast.error("Write a reply before posting");
      return;
    }
    try {
      await addComment.mutateAsync({
        discussionId: selectedDiscussion.id,
        body: replyBody,
      });
      setReplyBody("");
      toast.success("Reply posted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not post reply");
    }
  }

  if (ready && !user) {
    return (
      <section className="rounded-md border border-primary/30 bg-card/80 p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <p className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              {contextLabel}
            </p>
            <h2 className="text-xl font-bold tracking-tight">
              Sign in to join Tantal Club discussions
            </h2>
            <p className="max-w-xl text-sm text-muted-foreground">
              Threads, upvotes, and peer replies are open to all signed-in accounts. Log in with
              Google in one click to start a conversation, upvote threads, and connect with
              builders.
            </p>
          </div>
          <Button asChild className="glow shrink-0">
            <Link to="/auth" search={{ next: authRedirectPath } as never}>
              <LogIn className="mr-2 h-4 w-4" />
              Sign in with Google
            </Link>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-5" aria-label={contextLabel}>
      {/* Top Bar: Search, Categories, Sort, New Post */}
      <div className="space-y-3 rounded-md border border-border bg-card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search discussions by title or topic..."
              aria-label="Search discussions"
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Sort discussions"
              className="inline-flex rounded-md border border-border bg-background p-0.5"
            >
              <button
                type="button"
                onClick={() => setSortBy("latest")}
                aria-pressed={sortBy === "latest"}
                className={cn(
                  "rounded-sm px-2.5 py-1 font-mono text-xs transition-colors",
                  sortBy === "latest"
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Latest
              </button>
              <button
                type="button"
                onClick={() => setSortBy("top")}
                aria-pressed={sortBy === "top"}
                className={cn(
                  "rounded-sm px-2.5 py-1 font-mono text-xs transition-colors",
                  sortBy === "top"
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Most Upvoted
              </button>
            </div>

            <Button
              type="button"
              size="sm"
              onClick={() => setComposerOpen((prev) => !prev)}
              aria-expanded={composerOpen}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              New Post
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
          {CATEGORY_OPTIONS.map((opt) => {
            const active = category === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setCategory(opt.value)}
                aria-pressed={active}
                className={cn(
                  "rounded-full border px-3 py-1 font-mono text-xs transition-colors",
                  active
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border text-muted-foreground hover:border-border/80 hover:text-foreground",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {composerOpen && (
          <form
            onSubmit={handleCreatePost}
            className="space-y-3 rounded-md border border-border/80 bg-background/60 p-4"
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="discussion-title"
                  className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted-foreground"
                >
                  Thread Title
                </label>
                <Input
                  id="discussion-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Share an idea, question, or project update..."
                  maxLength={180}
                />
              </div>
              <div>
                <label
                  htmlFor="discussion-category"
                  className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted-foreground"
                >
                  Category
                </label>
                <select
                  id="discussion-category"
                  value={postCategory}
                  onChange={(e) => setPostCategory(e.target.value as ContextType)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {COMPOSER_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="discussion-body"
                className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted-foreground"
              >
                Details
              </label>
              <Textarea
                id="discussion-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={4}
                placeholder="Write context, links, or what feedback you're looking for..."
                maxLength={5000}
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setComposerOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={createDiscussion.isPending}>
                <Send className="mr-1.5 h-3.5 w-3.5" />
                {createDiscussion.isPending ? "Publishing..." : "Publish Post"}
              </Button>
            </div>
          </form>
        )}
      </div>

      {/* Feed + Detail Split */}
      {discussionsQuery.isLoading ? (
        <div className="rounded-md border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Loading club discussions...
        </div>
      ) : filteredDiscussions.length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-card/50 p-10 text-center">
          <p className="font-mono text-xs uppercase tracking-wider text-primary">// no threads</p>
          <p className="mt-2 font-semibold">No matching discussions yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {search.trim() || category !== "all"
              ? "Try clearing your search or switching category filters."
              : "Kick things off with the first question, project pitch, or resource."}
          </p>
          {!composerOpen && (
            <Button type="button" size="sm" className="mt-4" onClick={() => setComposerOpen(true)}>
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Start a Thread
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Thread Cards Column */}
          <div className="space-y-3 lg:col-span-5" role="list" aria-label="Discussion threads">
            {filteredDiscussions.map((d) => {
              const selected = selectedDiscussion?.id === d.id;
              const author = authorProfiles[d.author_id];
              const likesForThread = likeCounts[d.id] ?? 0;
              const isLiked = likedByMe.has(d.id);
              const replyTotal =
                selected && commentsQuery.isSuccess ? comments.length : (commentCounts[d.id] ?? 0);
              const canDelete = isStaff || (Boolean(user) && d.author_id === user?.id);

              return (
                <article
                  key={d.id}
                  role="listitem"
                  className={cn(
                    "surface-card cursor-pointer space-y-3 p-4 transition-colors",
                    selected && "border-primary bg-primary/5",
                  )}
                  onClick={() => setSelectedId(d.id)}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {d.is_pinned && (
                        <Badge
                          variant="default"
                          className="gap-1 px-1.5 py-0 font-mono text-[10px]"
                        >
                          <Pin className="h-3 w-3" />
                          Pinned
                        </Badge>
                      )}
                      <Badge variant="outline" className="font-mono text-[10px] uppercase">
                        {CATEGORY_LABEL[d.context_type]}
                      </Badge>
                    </div>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {formatKolkataDateTime(d.created_at)}
                    </span>
                  </div>

                  <AuthorIdentity authorId={d.author_id} badge={author} compact />

                  <div>
                    <h3 className="text-sm font-semibold leading-snug text-foreground">
                      {d.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{d.body}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={isLiked ? "default" : "outline"}
                        aria-pressed={isLiked}
                        aria-label={`Upvote ${d.title}`}
                        disabled={toggleLike.isPending}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleToggleLike(d.id);
                        }}
                        className="h-7 gap-1 px-2 font-mono text-xs"
                      >
                        <ArrowBigUp className={cn("h-3.5 w-3.5", isLiked && "fill-current")} />
                        <span>{likesForThread}</span>
                      </Button>

                      <span className="inline-flex items-center gap-1 rounded-sm border border-border/70 px-2 py-1 font-mono text-[11px] text-muted-foreground">
                        <MessageSquare className="h-3 w-3" />
                        <span>{replyTotal}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      {isStaff && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={d.is_pinned ? `Unpin ${d.title}` : `Pin ${d.title}`}
                          disabled={togglePin.isPending}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleTogglePin(d);
                          }}
                          className="h-7 w-7 text-muted-foreground hover:text-primary"
                        >
                          {d.is_pinned ? (
                            <PinOff className="h-3.5 w-3.5" />
                          ) : (
                            <Pin className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={`Delete ${d.title}`}
                          disabled={deleteDiscussion.isPending}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDeleteDiscussion(d);
                          }}
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Detail & Replies Column */}
          {selectedDiscussion && (
            <div className="space-y-4 rounded-md border border-border bg-card p-5 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/80 pb-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedDiscussion.is_pinned && (
                      <Badge variant="default" className="gap-1 font-mono text-[10px]">
                        <Pin className="h-3 w-3" />
                        Pinned
                      </Badge>
                    )}
                    <Badge variant="outline" className="font-mono text-[10px] uppercase">
                      {CATEGORY_LABEL[selectedDiscussion.context_type]}
                    </Badge>
                    <span className="font-mono text-xs text-muted-foreground">
                      {formatKolkataDateTime(selectedDiscussion.created_at)}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold tracking-tight">{selectedDiscussion.title}</h2>
                  <AuthorIdentity
                    authorId={selectedDiscussion.author_id}
                    badge={authorProfiles[selectedDiscussion.author_id]}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={likedByMe.has(selectedDiscussion.id) ? "default" : "outline"}
                    aria-pressed={likedByMe.has(selectedDiscussion.id)}
                    aria-label={`Upvote thread ${selectedDiscussion.title}`}
                    disabled={toggleLike.isPending}
                    onClick={() => void handleToggleLike(selectedDiscussion.id)}
                    className="gap-1.5 font-mono text-xs"
                  >
                    <ArrowBigUp
                      className={cn(
                        "h-4 w-4",
                        likedByMe.has(selectedDiscussion.id) && "fill-current",
                      )}
                    />
                    <span>{likeCounts[selectedDiscussion.id] ?? 0}</span>
                  </Button>

                  {isStaff && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleTogglePin(selectedDiscussion)}
                      disabled={togglePin.isPending}
                    >
                      {selectedDiscussion.is_pinned ? (
                        <>
                          <PinOff className="mr-1.5 h-3.5 w-3.5" />
                          Unpin
                        </>
                      ) : (
                        <>
                          <Pin className="mr-1.5 h-3.5 w-3.5" />
                          Pin
                        </>
                      )}
                    </Button>
                  )}

                  {(isStaff || (Boolean(user) && selectedDiscussion.author_id === user?.id)) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleDeleteDiscussion(selectedDiscussion)}
                      disabled={deleteDiscussion.isPending}
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                      Delete
                    </Button>
                  )}
                </div>
              </div>

              <div className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                {selectedDiscussion.body}
              </div>

              <div className="space-y-4 border-t border-border/80 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
                    <MessageSquare className="h-3.5 w-3.5" />
                    Replies (
                    {commentsQuery.isSuccess
                      ? comments.length
                      : (commentCounts[selectedDiscussion.id] ?? 0)}
                    )
                  </h3>
                </div>

                {commentsQuery.isLoading ? (
                  <p className="text-xs text-muted-foreground">Loading replies...</p>
                ) : comments.length === 0 ? (
                  <p className="rounded-sm border border-dashed border-border/80 p-4 text-xs text-muted-foreground">
                    No replies yet. Add your perspective below.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {comments.map((c) => (
                      <li
                        key={c.id}
                        className="space-y-2 rounded-sm border border-border/70 bg-background/50 p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <AuthorIdentity
                            authorId={c.author_id}
                            badge={authorProfiles[c.author_id]}
                            compact
                          />
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {formatKolkataDateTime(c.created_at)}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap text-sm text-foreground/90">{c.body}</p>
                      </li>
                    ))}
                  </ul>
                )}

                <form onSubmit={handlePostReply} className="space-y-2.5 pt-1">
                  <Textarea
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    rows={3}
                    placeholder="Write a helpful reply..."
                    aria-label="Reply body"
                    maxLength={2000}
                  />
                  <div className="flex justify-end">
                    <Button type="submit" size="sm" disabled={addComment.isPending}>
                      <Send className="mr-1.5 h-3.5 w-3.5" />
                      {addComment.isPending ? "Posting..." : "Post Reply"}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
