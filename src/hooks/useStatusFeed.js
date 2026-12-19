
import { useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabaseClient";

export default function useStatusFeed() {
  const [statuses, setStatuses] = useState([]);

  const load = useCallback(async () => {
    const {
      data: statusData,
      error: statusError,
    } = await supabase
      .from("live_statuses")
      .select("*")
      .order("created_at", {
        ascending: false,
      })
      .limit(30);

    if (statusError) {
      console.error("STATUS ERROR:", statusError);
      return;
    }

    const {
      data: profileData,
      error: profileError,
    } = await supabase
      .from("profiles")
      .select(`
        id,
        user_id,
        alias,
        name,
        headline,
        avatar_url,
        banner_url,
        payment_methods,
        expression_badges,
        intent_tags,
        topics
      `);

    if (profileError) {
      console.error("PROFILE ERROR:", profileError);
      return;
    }

    // Only look up dedicated requests linked to chat_request posts.
    const requestStatusIds = statusData
      .filter((status) => status.post_type === "chat_request")
      .map((status) => status.id);

    let requestData = [];

    if (requestStatusIds.length > 0) {
      const {
        data,
        error: requestError,
      } = await supabase
        .from("conversation_requests")
        .select(`
          id,
          live_status_id,
          requester_id,
          accepted_by,
          topic,
          description,
          acceptance_mode,
          status,
          offer_message_rate,
          offer_voice_rate,
          offer_video_rate,
          budget_total,
          budget_spent,
          currency,
          expires_at
        `)
        .in("live_status_id", requestStatusIds);

      if (requestError) {
        console.error("CONVERSATION REQUEST LOAD ERROR:", requestError);
      } else {
        requestData = data || [];
      }
    }

    const merged = statusData.map((status) => {
      const profile = status.post_type === "profile_share"
        ? profileData.find((p) => p.id === status.topic)
        : profileData.find((p) => p.user_id === status.user_id);
      const conversationRequest = requestData.find(
        (request) => request.live_status_id === status.id
      );

      return {
        ...status,
        profile,
        conversation_request: conversationRequest || null,
      };
    });

    setStatuses(merged);
  }, []);

  useEffect(() => {
    load();

    const channel = supabase
      .channel("status-feed")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "live_statuses",
        },
        () => {
          load();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [load]);

  return {
    statuses,
    reload: load,
  };
}

