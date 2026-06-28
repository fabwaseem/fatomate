import { buildRequestBody, executeGraphQLRequest } from "./fb-api";

const GRAPHQL_URL = "https://www.facebook.com/api/graphql/";

let callIdCounter = 0;

export async function handleFacebookAction(
  message: any,
  creds: Record<string, string>,
): Promise<any> {
  let body: string;
  let friendlyName: string;
  callIdCounter++;

  if (message.type === "UNLIKE_PAGE") {
    friendlyName = "usePageCometUnfollowMutation";
    const variables = JSON.stringify({
      input: {
        subscribe_location: "PAGE_FAN",
        unsubscribee_id: message.pageId,
        actor_id: creds.__user,
        client_mutation_id: String(callIdCounter),
      },
    });

    body = buildRequestBody(
      creds,
      {
        fb_api_caller_class: "RelayModern",
        fb_api_req_friendly_name: friendlyName,
        variables,
        doc_id: "23977842521823837",
        server_timestamps: "true",
      },
      "comet.fbweb.PageCometLaunchpointLikedPagesListRoute",
    );
  } else if (message.type === "FETCH_JOINED_GROUPS") {
    friendlyName = "GroupsCometAllJoinedGroupsSectionPaginationQuery";
    const variables = JSON.stringify({
      count: 20,
      cursor: message.cursor || null,
      ordering: ["integrity_signals"],
      scale: 1,
    });

    body = buildRequestBody(
      creds,
      {
        fb_api_caller_class: "RelayModern",
        fb_api_req_friendly_name: friendlyName,
        variables,
        doc_id: "9974006939348139",
        server_timestamps: "true",
      },
      "comet.fbweb.CometGroupsJoinsRoute",
    );
  } else if (message.type === "LEAVE_GROUP") {
    friendlyName = "GroupCometLeaveForumMutation";
    const attributionId = `GroupsCometJoinsRoot.react,comet.groups.joins,via_cold_start,${Date.now()},82052,,,`;
    const variables = JSON.stringify({
      input: {
        attribution_id_v2: attributionId,
        group_id: message.groupId,
        actor_id: creds.__user,
        client_mutation_id: String(callIdCounter),
      },
      inviteShortLinkKey: null,
      isChainingRecommendationUnit: false,
      ordering: ["viewer_added"],
      scale: 1,
      groupID: message.groupId,
      __relay_internal__pv__GroupsCometGroupChatLazyLoadLastMessageSnippetrelayprovider: false,
    });

    body = buildRequestBody(
      creds,
      {
        fb_api_caller_class: "RelayModern",
        fb_api_req_friendly_name: friendlyName,
        variables,
        doc_id: "25984007927952557",
        server_timestamps: "true",
      },
      "comet.fbweb.CometGroupsJoinsRoute",
    );
  } else if (message.type === "FETCH_FRIENDS") {
    friendlyName = "ProfileCometTopAppSectionQuery";
    const variables = JSON.stringify({
      collectionToken:
        "YXBwX2NvbGxlY3Rpb246cGZiaWQwN1NvV0tieEp0dnJ6SjdGNVo4OHlzRGRZbUFZZnl4b054VWVTTXdlWHBjaThITFI2cXg0S01nVlJWbldaNGl3TmhKNmNtVFgzWktuRXV4UXplcU50cXNpYzZ3eXJs",
      scale: 1,
      sectionToken: "YXBwX3NlY3Rpb246MTAwMDUwMzc3NTkyNTAzOjIzNTYzMTgzNDk=",
      useDefaultActor: false,
      userID: creds.__user,
      __relay_internal__pv__FBProfile_enable_perf_improv_gkrelayprovider: true,
      __relay_internal__pv__CometUFIReactionsEnableShortNamerelayprovider: false,
      __relay_internal__pv__FBReels_deprecate_short_form_video_context_gkrelayprovider: true,
      __relay_internal__pv__FBReels_enable_meta_ai_label_gkrelayprovider: true,
      __relay_internal__pv__FBReelsMediaFooter_comet_enable_reels_ads_gkrelayprovider: true,
      __relay_internal__pv__ShouldEnableBakedInTextUnifiedVideorelayprovider: false,
      __relay_internal__pv__FBUnifiedVideoMediaFooter_comet_enable_reels_ads_gkrelayprovider: true,
      __relay_internal__pv__FBUnifiedVideoMediaFooter_community_notes_reels_fb_web_unified_gkrelayprovider: true,
      __relay_internal__pv__FBUnifiedVideoMediaFooter_enable_meta_ai_pill_gkrelayprovider: true,
      __relay_internal__pv__FBUnifiedVideoMediaFooter_enable_group_character_ai_info_pill_gkrelayprovider: true,
      __relay_internal__pv__FBUnifiedVideoMediaFooter_enable_video_augment_pills_gkrelayprovider: false,
      __relay_internal__pv__FBReels_enable_view_dubbed_audio_type_gkrelayprovider: true,
    });

    body = buildRequestBody(
      creds,
      {
        fb_api_caller_class: "RelayModern",
        fb_api_req_friendly_name: friendlyName,
        variables,
        doc_id: "25679604881690294",
        server_timestamps: "true",
      },
      "comet.fbweb.CometProfileFriendsCurrentCityTabRoute",
    );
  } else if (message.type === "UNFRIEND") {
    friendlyName = "FriendingCometUnfriendMutation";
    const variables = JSON.stringify({
      input: {
        source: "bd_profile_button",
        unfriended_user_id: message.friendId,
        actor_id: creds.__user,
        client_mutation_id: String(callIdCounter),
      },
      scale: 1,
    });

    body = buildRequestBody(
      creds,
      {
        fb_api_caller_class: "RelayModern",
        fb_api_req_friendly_name: friendlyName,
        variables,
        doc_id: "24028849793460009",
        server_timestamps: "true",
      },
      "comet.fbweb.CometProfileFriendsAllTabRoute",
    );
  } else if (message.type === "FETCH_FOLLOWING") {
    friendlyName = "ProfileCometTopAppSectionQuery";
    const variables = JSON.stringify({
      collectionToken:
        "YXBwX2NvbGxlY3Rpb246cGZiaWQwTEFMaHJxTVgyYmVCTlg1MXNkcktodnZ3aTFlVFBmbktiYjJCWk1rN2VHQU0zWTFDd0xUQVR2a1Y4TEZvcnM2amNCOVpNaHdQVnZTRVhZZUFnZnF3Z3JFckR4aWg1bA==",
      scale: 1,
      sectionToken: "YXBwX3NlY3Rpb246MTAwMDUwMzc3NTkyNTAzOjIzNTYzMTgzNDk=",
      useDefaultActor: false,
      userID: creds.__user,
      __relay_internal__pv__FBProfile_enable_perf_improv_gkrelayprovider: true,
      __relay_internal__pv__CometUFIReactionsEnableShortNamerelayprovider: false,
      __relay_internal__pv__FBReels_deprecate_short_form_video_context_gkrelayprovider: true,
      __relay_internal__pv__FBReels_enable_meta_ai_label_gkrelayprovider: true,
      __relay_internal__pv__FBReelsMediaFooter_comet_enable_reels_ads_gkrelayprovider: true,
      __relay_internal__pv__ShouldEnableBakedInTextUnifiedVideorelayprovider: false,
      __relay_internal__pv__FBUnifiedVideoMediaFooter_comet_enable_reels_ads_gkrelayprovider: true,
      __relay_internal__pv__FBUnifiedVideoMediaFooter_community_notes_reels_fb_web_unified_gkrelayprovider: true,
      __relay_internal__pv__FBUnifiedVideoMediaFooter_enable_meta_ai_pill_gkrelayprovider: true,
      __relay_internal__pv__FBUnifiedVideoMediaFooter_enable_group_character_ai_info_pill_gkrelayprovider: true,
      __relay_internal__pv__FBUnifiedVideoMediaFooter_enable_video_augment_pills_gkrelayprovider: false,
      __relay_internal__pv__FBReels_enable_view_dubbed_audio_type_gkrelayprovider: true,
    });

    body = buildRequestBody(
      creds,
      {
        fb_api_caller_class: "RelayModern",
        fb_api_req_friendly_name: friendlyName,
        variables,
        doc_id: "25679604881690294",
        server_timestamps: "true",
      },
      "comet.fbweb.CometProfileFollowersTabRoute",
    );
  } else if (message.type === "UNFOLLOW") {
    friendlyName = "CometUserUnfollowMutation";
    const attributionId =
      `ProfileCometCollectionRoot.react,comet.profile.collection.following,unexpected,${Date.now()},969534,,,;` +
      `ProfileCometCollectionRoot.react,comet.profile.collection.followers,via_cold_start,${Date.now()},664306,,,`;
    const variables = JSON.stringify({
      action_render_location: "WWW_COMET_FRIEND_MENU",
      input: {
        attribution_id_v2: attributionId,
        is_tracking_encrypted: false,
        subscribe_location: "PROFILE",
        tracking: null,
        unsubscribee_id: message.targetId,
        actor_id: creds.__user,
        client_mutation_id: String(callIdCounter),
      },
      scale: 1,
    });

    body = buildRequestBody(
      creds,
      {
        fb_api_caller_class: "RelayModern",
        fb_api_req_friendly_name: friendlyName,
        variables,
        doc_id: "25497949639876988",
        server_timestamps: "true",
      },
      "comet.fbweb.CometProfileFollowingTabRoute",
    );
  } else if (message.type === "FETCH_FRIEND_REQUESTS") {
    friendlyName = "FriendingCometFriendRequestsGridPaginationQuery";
    const variables = JSON.stringify({
      count: 20,
      cursor: message.cursor || null,
      scale: 1,
    });

    body = buildRequestBody(
      creds,
      {
        fb_api_caller_class: "RelayModern",
        fb_api_req_friendly_name: friendlyName,
        variables,
        doc_id: "9883309615096206",
        server_timestamps: "true",
      },
      "comet.fbweb.CometFriendingRoute",
    );
  } else if (message.type === "ACCEPT_FRIEND_REQUEST") {
    friendlyName = "FriendingCometFriendRequestConfirmMutation";
    const attributionId =
      `FriendingCometRoot.react,comet.friending,unexpected,${Date.now()},426819,2356318349,,;` +
      `CometHomeRoot.react,comet.home,logo,${Date.now()},896864,4748854339,,`;
    const variables = JSON.stringify({
      input: {
        attribution_id_v2: attributionId,
        click_correlation_id: String(Date.now()),
        click_proof_validation_result: '{"validated":true}',
        friend_requester_id: message.requesterId,
        friending_channel: "FRIENDS_HOME_MAIN",
        warn_ack: false,
        actor_id: creds.__user,
        client_mutation_id: String(callIdCounter),
      },
      scale: 1,
      refresh_num: 0,
      should_fix_banner: true,
    });

    body = buildRequestBody(
      creds,
      {
        fb_api_caller_class: "RelayModern",
        fb_api_req_friendly_name: friendlyName,
        variables,
        doc_id: "24769943302682670",
        server_timestamps: "true",
      },
      "comet.fbweb.CometFriendingRoute",
    );
  } else if (message.type === "DELETE_FRIEND_REQUEST") {
    friendlyName = "FriendingCometFriendRequestDeleteMutation";
    const variables = JSON.stringify({
      input: {
        click_correlation_id: String(Date.now()),
        click_proof_validation_result: '{"validated":true}',
        friend_requester_id: message.requesterId,
        friending_channel: "FRIENDS_HOME_MAIN",
        actor_id: creds.__user,
        client_mutation_id: String(callIdCounter),
      },
      scale: 1,
      refresh_num: 0,
    });

    body = buildRequestBody(
      creds,
      {
        fb_api_caller_class: "RelayModern",
        fb_api_req_friendly_name: friendlyName,
        variables,
        doc_id: "25693816160239288",
        server_timestamps: "true",
      },
      "comet.fbweb.CometFriendingRoute",
    );
  } else if (message.type === "FETCH_LIKED_PAGES") {
    friendlyName = "PagesCometAllLikedPagesSectionPaginationQuery";
    const variables = JSON.stringify({
      count: 20,
      cursor: message.cursor || null,
      ranking_model: "INTEGRITY_SIGNALS",
      scale: 1,
      id: creds.__user,
      __relay_internal__pv__StoriesRingrelayprovider: false,
    });

    body = buildRequestBody(
      creds,
      {
        fb_api_caller_class: "RelayModern",
        fb_api_req_friendly_name: friendlyName,
        variables,
        doc_id: "29841836082128490",
        server_timestamps: "true",
      },
      "comet.fbweb.PageCometLaunchpointLikedPagesListRoute",
    );
  } else if (message.type === "FETCH_ACTIVITY") {
    friendlyName = "CometActivityLogStoriesListPaginationQuery";
    const variables = JSON.stringify({
      audience: null,
      category: message.categoryKey || "YOURACTIVITYPOSTSSCHEMA",
      category_key: message.categoryKey || "YOURACTIVITYPOSTSSCHEMA",
      count: 25,
      cursor: message.cursor || null,
      feedLocation: null,
      media_content_filters: [],
      month: null,
      person_id: null,
      privacy: "NONE",
      scale: 1,
      timeline_visibility: "ALL",
      year: null,
      id: creds.__user,
    });

    body = buildRequestBody(creds, {
      fb_api_caller_class: "RelayModern",
      fb_api_req_friendly_name: friendlyName,
      variables,
      doc_id: "26718518514414758",
      server_timestamps: "true",
    });
  } else if (message.type === "DELETE_ACTIVITY") {
    friendlyName = "CometActivityLogItemCurationMutation";
    const item = message.item;
    const variables = JSON.stringify({
      input: {
        action: item.action || "REMOVE_VIDEO_WATCH",
        category_key: item.categoryKey || "YOURACTIVITYPOSTSSCHEMA",
        deletion_request_id: null,
        post_id_str: item.postId,
        story_id: item.storyId,
        story_location: "ACTIVITY_LOG",
        structured_error_handling: true,
        actor_id: creds.__user,
        client_mutation_id: String(callIdCounter),
      },
    });

    body = buildRequestBody(creds, {
      fb_api_caller_class: "RelayModern",
      fb_api_req_friendly_name: friendlyName,
      variables,
      doc_id: "24868773672772335",
      server_timestamps: "true",
    });
  } else {
    throw new Error(`Unknown message type: ${message.type}`);
  }

  // Execute request
  return await executeGraphQLRequest(GRAPHQL_URL, body);
}
