import React, { useEffect, useState } from "react";
import {
  Heart,
  MessageCircle,
  Send,
  Share2,
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { useTheme } from "../../context/ThemeContext";
import { normalizeHost } from "../../utils/normalizeHost";
import HostCard from "../HostCard";

function formatTime(date) {
  if (!date) return "";

  const diff = Date.now() - new Date(date).getTime();
  const minutes = Math.floor(diff / 60000);

  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;

  const hours = Math.floor(minutes / 60);

  if (hours < 24) return `${hours}h`;

  const days = Math.floor(hours / 24);

  return `${days}d`;
}

export default function LiveFeed({
  statuses = [],
  user,
  onOpenProfile,
  onAction,
  reloadStatuses,
}) {
  const { theme } = useTheme();
  const [liked, setLiked] = useState({});
  const [likeCounts, setLikeCounts] = useState({});
  const [comments, setComments] = useState({});
  const [commentCounts, setCommentCounts] = useState({});
  const [openComments, setOpenComments] = useState({});
  const [commentText, setCommentText] = useState({});
  const [postingComment, setPostingComment] = useState({});
  const [expandedProfile, setExpandedProfile] = useState(null);
  const [requestWorking, setRequestWorking] = useState({});
  const [interestsByRequest, setInterestsByRequest] = useState({});

  /*
   * Load comment counts whenever the status list changes.
   */
  useEffect(() => {
    if (!statuses.length) return;

    const loadCommentCounts = async () => {
      const statusIds = statuses
        .map((status) => status.id)
        .filter(Boolean);

      if (!statusIds.length) return;

      const { data, error } = await supabase
        .from("status_comments")
        .select("status_id")
        .in("status_id", statusIds);

      if (error) {
        console.error("COMMENT COUNT ERROR:", error);
        return;
      }

      const counts = {};

      (data || []).forEach((comment) => {
        counts[comment.status_id] =
          (counts[comment.status_id] || 0) + 1;
      });

      setCommentCounts(counts);
    };

    loadCommentCounts();
  }, [statuses]);

  /*
   * Load persistent like state and counts whenever
   * the status list or current user changes.
   */
  useEffect(() => {
    if (!statuses.length) return;

    const loadLikes = async () => {
      const statusIds = statuses
        .map((status) => status.id)
        .filter(Boolean);

      if (!statusIds.length) return;

      const { data, error } = await supabase
        .from("status_likes")
        .select("status_id, user_id")
        .in("status_id", statusIds);

      if (error) {
        console.error("LIKE LOAD ERROR:", error);
        return;
      }

      const counts = {};
      const userLikes = {};

      (data || []).forEach((like) => {
        counts[like.status_id] =
          (counts[like.status_id] || 0) + 1;

        if (like.user_id === user?.id) {
          userLikes[like.status_id] = true;
        }
      });

      setLikeCounts(counts);
      setLiked(userLikes);
    };

    loadLikes();
  }, [statuses, user?.id]);

  if (!statuses.length) {
    return (
      <div style={empty}>
        <div style={emptyTitle}>
          Nothing here yet
        </div>

        <div style={emptyText}>
          Be the first person to share something.
        </div>
      </div>
    );
  }

  const openProfile = (event, status) => {
    console.log("LIVEFEED PROFILE CLICK", status?.id, status?.user_id);
    event.stopPropagation();

    const profile = status?.profile || status?.profiles;

    if (profile) {
      const host = normalizeHost(profile);

      onAction?.("profile", {
        ...host,
        profile_id: profile.id,
      });
    }
  };

  const openExpandedProfile = (event, status) => {
    event.stopPropagation();
    const profile = status?.profile || status?.profiles;
    if (profile) setExpandedProfile({ profile, status });
  };

  const toggleLike = async (event, status) => {
    event.stopPropagation();

    if (!user?.id || !status?.id) {
      console.warn("LIKE: missing user or status", {
        userId: user?.id,
        statusId: status?.id,
      });
      return;
    }

    const statusId = status.id;
    const alreadyLiked = !!liked[statusId];

    console.log(
      "LIVEFEED LIKE CLICK",
      statusId,
      alreadyLiked ? "UNLIKE" : "LIKE"
    );

    if (alreadyLiked) {
      const { error } = await supabase
        .from("status_likes")
        .delete()
        .eq("status_id", statusId)
        .eq("user_id", user.id);

      if (error) {
        console.error("UNLIKE ERROR:", error);
        return;
      }

      setLiked((previous) => {
        const next = { ...previous };
        delete next[statusId];
        return next;
      });

      setLikeCounts((previous) => ({
        ...previous,
        [statusId]: Math.max(
          0,
          (previous[statusId] || 0) - 1
        ),
      }));

      return;
    }

    const { error } = await supabase
      .from("status_likes")
      .insert({
        status_id: statusId,
        user_id: user.id,
      });

    if (error) {
      console.error("LIKE INSERT ERROR:", error);
      return;
    }

    setLiked((previous) => ({
      ...previous,
      [statusId]: true,
    }));

    setLikeCounts((previous) => ({
      ...previous,
      [statusId]: (previous[statusId] || 0) + 1,
    }));

    /*
     * Notify the status owner only after
     * the like has successfully been stored.
     */
    if (
      status.user_id &&
      status.user_id !== user.id
    ) {
      onAction?.("statusLike", {
        ...status,
        liked_by: user.id,
      });
    }
  };

  const handleSubmitToCirqlX = async (event, status) => {
    event.stopPropagation();

    if (!user?.id || !status?.id) return;

    if (status.user_id !== user.id) {
      alert("You can only submit your own posts.");
      return;
    }

    const confirmed = window.confirm(
      "Submit this post to Cirql?\n\n" +
      "I give Cirql permission to feature this post on its official X account.\n\n" +
      "\u2022 My Cirql profile will be credited.\n" +
      "\u2022 My post may be shortened or reformatted without changing its meaning.\n" +
      "\u2022 Submission does not guarantee publication.\n" +
      "\u2022 Cirql will review and manually select submissions.\n\n" +
      "Do you agree and want to submit?"
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("pulse_x_submissions")
      .insert({ status_id: status.id, user_id: user.id });

    if (error) {
      if (error.code === "23505") {
        alert("This post has already been submitted to Cirql.");
        return;
      }
      console.error("CIRQL X SUBMISSION ERROR:", error);
      alert("We could not submit your post. Please try again.");
      return;
    }

    alert("Your post has been submitted for Cirql review!");
  };

  const handleConversationRequestAction = async (event, status) => {
    event.stopPropagation();
    const request = status?.conversation_request;

    if (!user?.id || !request?.id || request.status !== "open") return;
    if (request.requester_id === user.id) return;

    setRequestWorking((prev) => ({ ...prev, [request.id]: true }));

    const rpc = request.acceptance_mode === "instant"
      ? "accept_conversation_request"
      : "express_conversation_request_interest";

    const args = request.acceptance_mode === "instant"
      ? { p_request_id: request.id }
      : { p_request_id: request.id, p_introduction: null };

    const { error } = await supabase.rpc(rpc, args);

    setRequestWorking((prev) => ({ ...prev, [request.id]: false }));

    if (error) {
      console.error("CONVERSATION REQUEST ERROR:", error);
      alert(error.message || "Unable to submit your response.");
      return;
    }

    alert(request.acceptance_mode === "instant"
      ? "You accepted the conversation request."
      : "Your interest has been sent to the requester.");

    await reloadStatuses?.();
  };

  const loadRequestInterests = async (event, status) => {
    event.stopPropagation();
    const request = status?.conversation_request;

    if (!request?.id || request.requester_id !== user?.id) return;

    setRequestWorking((prev) => ({ ...prev, [request.id]: true }));

    const { data, error } = await supabase
      .from("conversation_request_interests")
      .select("id,interested_user_id,introduction,status,created_at")
      .eq("request_id", request.id)
      .eq("status", "interested")
      .order("created_at", { ascending: true });

    if (error) {
      console.error("LOAD INTERESTS ERROR:", error);
      alert("Unable to load interested people.");
      setRequestWorking((prev) => ({ ...prev, [request.id]: false }));
      return;
    }

    const ids = [...new Set((data || []).map(
      (item) => item.interested_user_id
    ))];

    let profiles = [];

    if (ids.length) {
      const result = await supabase
        .from("profiles")
        .select("user_id,alias,name,avatar_url")
        .in("user_id", ids);

      if (result.error) {
        console.error("LOAD INTEREST PROFILES ERROR:", result.error);
      } else {
        profiles = result.data || [];
      }
    }

    const profileMap = Object.fromEntries(
      profiles.map((profile) => [profile.user_id, profile])
    );

    setInterestsByRequest((prev) => ({
      ...prev,
      [request.id]: (data || []).map((item) => ({
        ...item,
        profile: profileMap[item.interested_user_id] || {},
      })),
    }));

    setRequestWorking((prev) => ({ ...prev, [request.id]: false }));
  };

  const handleSelectRequestInterest = async (event, status, interest) => {
    event.stopPropagation();
    const request = status?.conversation_request;

    if (
      !request?.id ||
      request.requester_id !== user?.id ||
      !interest?.id
    ) return;

    setRequestWorking((prev) => ({ ...prev, [request.id]: true }));

    const { error } = await supabase.rpc(
      "select_conversation_request_interest",
      {
        p_request_id: request.id,
        p_interest_id: interest.id,
      }
    );

    setRequestWorking((prev) => ({ ...prev, [request.id]: false }));

    if (error) {
      console.error("SELECT INTEREST ERROR:", error);
      alert(error.message || "Unable to select this person.");
      return;
    }

    alert("You selected this person for the conversation.");

    setInterestsByRequest((prev) => ({
      ...prev,
      [request.id]: undefined,
    }));

    await reloadStatuses?.();
  };
  const loadComments = async (statusId) => {
    if (!statusId) return;

    const { data, error } = await supabase
      .from("status_comments")
      .select("*")
      .eq("status_id", statusId)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("LOAD COMMENTS ERROR:", error);
      return;
    }

    setComments((previous) => ({
      ...previous,
      [statusId]: data || [],
    }));

    setCommentCounts((previous) => ({
      ...previous,
      [statusId]: (data || []).length,
    }));
  };

  const toggleComments = async (event, statusId) => {
    event.stopPropagation();

    const willOpen = !openComments[statusId];

    setOpenComments((previous) => ({
      ...previous,
      [statusId]: willOpen,
    }));

    if (willOpen && !comments[statusId]) {
      await loadComments(statusId);
    }
  };

  const handleCommentChange = (event, statusId) => {
    event.stopPropagation();

    setCommentText((previous) => ({
      ...previous,
      [statusId]: event.target.value,
    }));
  };

  const submitComment = async (event, status) => {
    event.preventDefault();
    event.stopPropagation();

    const text = commentText[status.id]?.trim();

    if (!text || postingComment[status.id]) {
      return;
    }

    setPostingComment((previous) => ({
      ...previous,
      [status.id]: true,
    }));

    try {
      const {
        data: authData,
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        console.error("AUTH ERROR:", authError);
        return;
      }

      const user = authData?.user;

      if (!user) {
        alert("Please login to comment.");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("name, alias, avatar_url")
        .eq("user_id", user.id)
        .maybeSingle();

      const commentName =
        profile?.name ||
        profile?.alias ||
        user.email?.split("@")[0] ||
        "Anonymous";

      const { data, error } = await supabase
        .from("status_comments")
        .insert({
          status_id: status.id,
          user_id: user.id,
          content: text,
          name: commentName,
          avatar_url: profile?.avatar_url || null,
        })
        .select()
        .single();

      if (error) {
        console.error("POST COMMENT ERROR:", error);
        alert("Could not post comment.");
        return;
      }

      setComments((previous) => ({
        ...previous,
        [status.id]: [
          ...(previous[status.id] || []),
          data,
        ],
      }));

      setCommentCounts((previous) => ({
        ...previous,
        [status.id]:
          (previous[status.id] || 0) + 1,
      }));

      setCommentText((previous) => ({
        ...previous,
        [status.id]: "",
      }));
    } finally {
      setPostingComment((previous) => ({
        ...previous,
        [status.id]: false,
      }));
    }
  };

  const handleShare = async (event, status) => {
    event.stopPropagation();

    console.log("CIRQL SHARE CHECK:", {
  statusId: status?.id,
  userId: user?.id,
});

if (!status?.id || !user?.id) {
  alert(`Share unavailable: ${!status?.id ? "Post ID missing" : "User ID missing"}`);
  return;
}
    const shareText = "Check out this post on Cirql:";

    try {
      const { data: existing, error: lookupError } = await supabase
        .from("share_links")
        .select("code")
        .eq("status_id", status.id)
        .maybeSingle();

      if (lookupError) throw lookupError;

      let code = existing?.code;

      if (!code) {
        const generatedCode = crypto.randomUUID().replace(/-/g, "").slice(0, 8);

        const { data: created, error: createError } = await supabase
          .from("share_links")
          .insert({
            code: generatedCode,
            status_id: status.id,
            created_by: user.id,
          })
          .select("code")
          .single();

        if (createError) throw createError;
        code = created.code;
      }

      const postUrl = `${window.location.origin}/go/${code}`;
      const xShareUrl = new URL("https://x.com/intent/post");
      xShareUrl.searchParams.set("text", shareText);
      xShareUrl.searchParams.set("url", postUrl);

      if (navigator.share) {
        await navigator.share({
          title: "Cirql",
          text: shareText,
          url: postUrl,
        });
      } else {
        window.open(xShareUrl.toString(), "_blank", "noopener,noreferrer");
      }
    } catch (error) {
      console.error("FEED SHARE ERROR:", error);
      alert("Unable to create share link. Please try again.");
    }
  };

  return (
    <div style={feed}>
      {statuses.map((status) => {
        const profile =
          status.profile ||
          status.profiles ||
          null;

        const avatar =
          profile?.avatar_url ||
          status.avatar_url ||
          "https://i.pravatar.cc/150";

        const name =
          profile?.name ||
          profile?.alias ||
          status.name ||
          "Anonymous";

        const alias =
          profile?.alias ||
          "";

        const isLiked =
          !!liked[status.id];
const isCommentsOpen =
          !!openComments[status.id];

        const statusComments =
          comments[status.id] || [];

        const count =
          commentCounts[status.id] || 0;

        return (
          <article
            key={status.id}
            style={{ ...post, background: theme.panel || theme.surface || theme.background, border: `1px solid ${theme.border}`, boxShadow: theme.mode === "dark" ? "0 12px 30px rgba(0,0,0,.16)" : "0 8px 24px rgba(15,23,42,.06)" }}
          >
            {/* AVATAR */}

            <div style={avatarColumn}>
              <button
                type="button" disabled={!user?.id}
                style={avatarButton}
                onClick={(event) =>
                  openProfile(
                    event,
                    status
                  )
                }
              >
                <img
                  src={avatar}
                  alt={name}
                  style={avatarStyle}
                />
              </button>
            </div>

            {/* POST BODY */}

            <div style={body}>

              {/* HEADER */}

              <div style={header}>
                <button
                  type="button" disabled={!user?.id}
                  style={{ ...nameButton, color: theme.text }}
                  onClick={(event) =>
                    openProfile(
                      event,
                      status
                    )
                  }
                >
                  {name}
                </button>

                {alias && (
                  <span style={aliasStyle}>
                    @{alias}
                  </span>
                )}

                <span style={separator}>
                  Â·
                </span>

                <span style={time}>
                  {formatTime(
                    status.created_at
                  )}
                </span>
              </div>

                            {status.post_type && status.post_type !== "moment" && (
  <div style={{ marginTop: 10, marginBottom: 10 }}>
    {status.post_type === "profile_share" ? (
  profile ? (
    <div style={{ position: "relative", width: "100%", height: 350, minHeight: 350, overflow: "hidden", borderRadius: 16 }}>
      <div style={{ position: "absolute", top: 0, left: 0, width: "200%", height: 700, transform: "scale(0.5)", transformOrigin: "top left" }}>
        <HostCard
          host={normalizeHost(profile)}
          variant="feed"
          onCardClick={(event) => openExpandedProfile(event, status)}
        />
      </div>
    </div>
  ) : (
    <div style={{ padding: 14, color: theme.text }}>
      Profile unavailable
    </div>
  )
) : status.conversation_request ? (
                    <>
                      <div style={{
                        display: "inline-block",
                        padding: "5px 10px",
                        borderRadius: 999,
                        background: "#dbeafe",
                        color: "#1d4ed8",
                        fontSize: 12,
                        fontWeight: 700,
                      }}>
                        Conversation Request
                      </div>

                      <div style={{
                        marginTop: 9,
                        fontSize: 16,
                        fontWeight: 700,
                        color: theme.text,
                      }}>
                        {status.conversation_request.topic}
                      </div>

                      {status.conversation_request.description && (
                        <div style={{
                          marginTop: 6,
                          fontSize: 14,
                          lineHeight: 1.5,
                          color: theme.text,
                          opacity: 0.85,
                          whiteSpace: "pre-wrap",
                        }}>
                          {status.conversation_request.description}
                        </div>
                      )}

                      <div style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 7,
                        marginTop: 12,
                      }}>
                        {Number(status.conversation_request.offer_message_rate) > 0 && (
                          <span style={requestRateChip}>
                            Messages: ${Number(status.conversation_request.offer_message_rate).toFixed(2)}
                          </span>
                        )}

                        {Number(status.conversation_request.offer_voice_rate) > 0 && (
                          <span style={requestRateChip}>
                            Voice: ${Number(status.conversation_request.offer_voice_rate).toFixed(2)}/min
                          </span>
                        )}

                        {Number(status.conversation_request.offer_video_rate) > 0 && (
                          <span style={requestRateChip}>
                            Video: ${Number(status.conversation_request.offer_video_rate).toFixed(2)}/min
                          </span>
                        )}
                      </div>

                      <div style={{
                        marginTop: 10,
                        padding: "10px 12px",
                        borderRadius: 10,
                        background: theme.mode === "dark"
                          ? "rgba(59,130,246,.10)"
                          : "rgba(59,130,246,.07)",
                        border: `1px solid ${theme.border}`,
                        fontSize: 13,
                        color: theme.text,
                      }}>
                        <div>
                          Total conversation budget: <strong>${Number(status.conversation_request.budget_total).toFixed(2)} USD</strong>
                        </div>
                        <div style={{ marginTop: 4, color: "#8b95a7" }}>
                          {status.conversation_request.acceptance_mode === "instant"
                            ? "First eligible person to respond gets the opportunity."
                            : "The requester will review interested people and choose one."}
                        </div>
                      </div>
                      {status.conversation_request.status === "open" &&
                        status.conversation_request.expires_at > new Date().toISOString() &&
                        status.conversation_request.requester_id !== user?.id && (
                          <button
                            type="button"
                            disabled={!!requestWorking[status.conversation_request.id]}
                            onClick={(event) => handleConversationRequestAction(event, status)}
                            style={{ padding: '10px 18px', border: '1px solid #3b82f6', borderRadius: 999, background: '#2563eb', color: '#ffffff', fontWeight: 700, cursor: 'pointer' }}
                          >
                            {requestWorking[status.conversation_request.id]
                              ? "Please wait..."
                              : status.conversation_request.acceptance_mode === "instant"
                                ? "Accept Request"
                                : "I'm Interested"}
                          </button>
                        )}

                      {status.conversation_request.status === "open" &&
                        status.conversation_request.acceptance_mode === "review" &&
                        status.conversation_request.requester_id === user?.id && (
                          <div style={{ marginTop: 12 }}>
                            <button
                              type="button"
                              onClick={(event) => loadRequestInterests(event, status)}
                              style={{ padding: '10px 18px', border: '1px solid #3b82f6', borderRadius: 999, background: '#2563eb', color: '#ffffff', fontWeight: 700, cursor: 'pointer' }}
                            >
                              View Interested People
                            </button>
                            {(interestsByRequest[status.conversation_request.id] || []).map((interest) => (
                              <div key={interest.id} style={{ marginTop: 8 }}>
                                {interest.profile?.alias || interest.profile?.name || "Cirql member"}
                                <button
                                  type="button"
                                  onClick={(event) => handleSelectRequestInterest(event, status, interest)}
                                  style={{ padding: '8px 16px', border: '1px solid #3b82f6', borderRadius: 999, background: '#2563eb', color: '#ffffff', fontWeight: 700, cursor: 'pointer' }}
                                >
                                  Select
                                </button>
                              </div>
                            ))}
                          </div>
                        )}                    </>
                  ) : (
                    <>
                      <span style={{
                        display: "inline-block",
                        padding: "4px 8px",
                        borderRadius: 999,
                        background: status.post_type === "call_request" ? "#ede9fe" : "#dbeafe",
                        color: status.post_type === "call_request" ? "#6d28d9" : "#1d4ed8",
                        fontSize: 12,
                        fontWeight: 600,
                      }}>
                        {status.post_type === "call_request" ? "Looking for a call" : "Looking to chat"}
                      </span>

                      {status.topic && (
                        <div style={{ marginTop: 6, fontSize: 14 }}>
                          Topic: {status.topic}
                        </div>
                      )}

                      {status.post_type === "call_request" && status.proposed_rate != null && (
                        <div style={{ marginTop: 4, fontSize: 13, color: "#8b95a7" }}>
                          Proposed budget: ${Number(status.proposed_rate).toFixed(2)}/min
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
              {/* CONTENT */}

              {status.post_type !== "profile_share" && !status.conversation_request && (
                <div style={{ ...content, color: theme.text }}>{status.content}</div>
              )}
              {status.image_url && (
                <img
                  src={status.image_url}
                  alt="Post attachment"
                  loading="lazy"
                  style={{
                    display: "block",
                    width: "100%",
                    maxHeight: 420,
                    objectFit: "cover",
                    borderRadius: 14,
                    marginTop: 12,
                    border: `1px solid ${theme.border}`,
                  }}
                />
              )}

              {/* ACTIONS */}

              <div style={actions}>

                {/* LIKE */}

                <button
                  type="button"
                  hidden={!user?.id}
                  style={{
                    ...actionButton,
                    color: isLiked
                      ? "#f91880"
                      : "#8b95a7",
                  }}
                  onClick={(event) =>
                    toggleLike(
                      event,
                      status
                    )
                  }
                  title="Like"
                >
                  <Heart
                    size={17}
                    strokeWidth={2}
                    fill={
                      isLiked
                        ? "currentColor"
                        : "none"
                    }
                  />

                  <span>
                    {likeCounts[status.id] || 0}
                  </span>
                </button>

                {/* COMMENTS */}

                <button
                  type="button"
                  style={{
                    ...actionButton,
                    color: isCommentsOpen
                      ? "#1d9bf0"
                      : "#8b95a7",
                  }}
                  onClick={(event) =>
                    toggleComments(
                      event,
                      status.id
                    )
                  }
                  title="Comments"
                >
                  <MessageCircle
                    size={17}
                    strokeWidth={2}
                  />

                  <span>
                    {count}
                  </span>
                </button>
                {/* SUBMIT TO CIRQL X */}
                <button
                  type="button"
                  hidden={!user?.id || status.user_id !== user.id}
                  style={actionButton}
                  onClick={(event) => handleSubmitToCirqlX(event, status)}
                  title="Submit to Cirql X"
                  aria-label="Submit to Cirql X"
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.64 7.584H.47l8.6-9.83L0 1.154h7.594l5.243 6.932zm-1.29 19.49h2.039L6.486 3.24H4.298z" /></svg>
                </button>

                {/* SHARE */}

                <button
                  type="button"
                  style={actionButton}
                  onClick={(event) =>
                    handleShare(event, status)
                  }
                  title="Share post"
                  aria-label="Share post"
                >
                  <Share2
                    size={17}
                    strokeWidth={2}
                  />
                </button>

              </div>

              {/* COMMENTS */}

              {isCommentsOpen && (
                <div style={commentsPanel}>

                  <div style={commentsTitle}>
                    Comments
                  </div>

                  {statusComments.length > 0 ? (
                    <div style={commentsList}>
                      {statusComments.map(
                        (comment) => (
                          <div
                            key={comment.id}
                            style={commentRow}
                          >
                            <img
                              src={
                                comment.avatar_url ||
                                "https://i.pravatar.cc/80"
                              }
                              alt=""
                              style={commentAvatar}
                            />

                            <div style={commentBody}>
                              <div style={commentHeader}>
                                <strong>
                                  {comment.name ||
                                    "Anonymous"}
                                </strong>

                                <span>
                                  {formatTime(
                                    comment.created_at
                                  )}
                                </span>
                              </div>

                              <div style={commentContent}>
                                {comment.content}
                              </div>
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  ) : (
                    <div style={noComments}>
                      No comments yet.
                    </div>
                  )}

                  <form
                    hidden={!user?.id}
                    style={commentForm}
                    onSubmit={(event) =>
                      submitComment(
                        event,
                        status
                      )
                    }
                  >
                    <input
                      value={
                        commentText[status.id] ||
                        ""
                      }
                      onChange={(event) =>
                        handleCommentChange(
                          event,
                          status.id
                        )
                      }
                      onClick={(event) =>
                        event.stopPropagation()
                      }
                      placeholder="Write a comment..."
                      style={commentInput}
                      maxLength={500}
                    />

                    <button
                      type="submit"
                      disabled={
                        !commentText[
                          status.id
                        ]?.trim() ||
                        postingComment[
                          status.id
                        ]
                      }
                      style={{
                        ...commentSend,
                        opacity:
                          !commentText[
                            status.id
                          ]?.trim() ||
                          postingComment[
                            status.id
                          ]
                            ? 0.45
                            : 1,
                      }}
                    >
                      {postingComment[
                        status.id
                      ]
                        ? "..."
                        : "Send"}
                    </button>
                  </form>

                </div>
              )}

            </div>
          </article>
        );
      })}
          {expandedProfile && (
        <div style={{ position: "fixed", inset: 0, zIndex: 99999, background: "#000" }}>
          <HostCard
            host={normalizeHost(expandedProfile.profile)}
            variant="expanded"
            onClose={() => setExpandedProfile(null)}
            onAction={onAction}
          />
        </div>
      )}
</div>
  );
}


/* =====================================================
   FEED
===================================================== */
const requestRateChip = {
  display: "inline-block",
  padding: "6px 9px",
  borderRadius: 8,
  background: "rgba(59,130,246,.10)",
  border: "1px solid rgba(59,130,246,.22)",
  color: "#60a5fa",
  fontSize: 12,
  fontWeight: 600,
};
const feed = {
  width: "100%",
  display: "flex",
  flexDirection: "column",
  gap: 12,
  padding: "12px 14px 26px",
  boxSizing: "border-box",
  background: "transparent",
};


/* =====================================================
   POST
===================================================== */

const post = {
  display: "flex",
  alignItems: "flex-start",
  width: "100%",
  minWidth: 0,
  boxSizing: "border-box",
  padding: "16px 16px 14px",
  borderRadius: 16,
  marginBottom: 0,
  overflow: "hidden",
  transition: "box-shadow .18s ease, background .18s ease",
};


/* =====================================================
   AVATAR
===================================================== */

const avatarColumn = {
  width: 46,
  marginRight: 12,
  flexShrink: 0,
};

const avatarButton = {
  width: 46,
  height: 46,
  padding: 0,
  margin: 0,
  border: "none",
  borderRadius: "50%",
  background: "transparent",
  cursor: "pointer",
  overflow: "hidden",
};

const avatarStyle = {
  width: "100%",
  height: "100%",
  borderRadius: "50%",
  objectFit: "cover",
  display: "block",
};


/* =====================================================
   BODY
===================================================== */

const body = {
  flex: 1,
  minWidth: 0,
};


/* =====================================================
   HEADER
===================================================== */

const header = {
  display: "flex",
  alignItems: "center",
  minHeight: 22,
  gap: 6,
  flexWrap: "wrap",
};

const nameButton = {
  padding: 0,
  border: "none",
  background: "transparent",
  color: "#ffffff",
  fontSize: 15,
  fontWeight: 700,
  cursor: "pointer",
};

const aliasStyle = {
  color: "#8b95a7",
  fontSize: 14,
  fontWeight: 400,
};

const separator = {
  color: "#687385",
  fontSize: 14,
};

const time = {
  color: "#8b95a7",
  fontSize: 14,
};


/* =====================================================
   CONTENT
===================================================== */

const content = {
  marginTop: 4,
  color: "#f3f4f6",
  fontSize: 15,
  lineHeight: 1.55,
  whiteSpace: "pre-wrap",
  overflowWrap: "anywhere",
};


/* =====================================================
   ACTIONS
===================================================== */

const actions = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  maxWidth: 470,
  marginTop: 12,
};

const actionButton = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 5,
  minWidth: 42,
  padding: "6px 8px",
  border: "none",
  background: "transparent",
  color: "#8b95a7",
  fontSize: 13,
  cursor: "pointer",
  borderRadius: 999,
  transition:
    "background .15s ease, color .15s ease",
};


/* =====================================================
   COMMENTS
===================================================== */

const commentsPanel = {
  marginTop: 10,
  paddingTop: 10,
  borderTop:
    "1px solid rgba(255,255,255,.07)",
};

const commentsTitle = {
  color: "#ffffff",
  fontSize: 14,
  fontWeight: 700,
  marginBottom: 10,
};

const commentsList = {
  display: "flex",
  flexDirection: "column",
  gap: 12,
};

const commentRow = {
  display: "flex",
  gap: 9,
};

const commentAvatar = {
  width: 30,
  height: 30,
  borderRadius: "50%",
  objectFit: "cover",
  flexShrink: 0,
};

const commentBody = {
  minWidth: 0,
  flex: 1,
};

const commentHeader = {
  display: "flex",
  alignItems: "center",
  gap: 7,
  fontSize: 13,
};

const commentHeaderTime = {
  color: "#8b95a7",
};

const commentContent = {
  marginTop: 2,
  color: "#d7dce5",
  fontSize: 14,
  lineHeight: 1.45,
  whiteSpace: "pre-wrap",
  overflowWrap: "anywhere",
};

const noComments = {
  color: "#7f8999",
  fontSize: 13,
  padding: "4px 0 10px",
};

const commentForm = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  marginTop: 12,
};

const commentInput = {
  flex: 1,
  minWidth: 0,
  height: 38,
  boxSizing: "border-box",
  padding: "0 12px",
  borderRadius: 999,
  border:
    "1px solid rgba(255,255,255,.1)",
  background:
    "rgba(255,255,255,.05)",
  color: "#ffffff",
  outline: "none",
  fontSize: 13,
};

const commentSend = {
  height: 38,
  padding: "0 15px",
  borderRadius: 999,
  border:
    "1px solid rgba(255,255,255,.1)",
  background:
    "rgba(255,255,255,.09)",
  color: "#ffffff",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
};


/* =====================================================
   EMPTY
===================================================== */

const empty = {
  padding: "80px 30px",
  textAlign: "center",
};

const emptyTitle = {
  color: "#ffffff",
  fontSize: 18,
  fontWeight: 700,
};

const emptyText = {
  marginTop: 7,
  color: "#8b95a7",
  fontSize: 14,
};
