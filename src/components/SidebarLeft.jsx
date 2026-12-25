import React, { useState, useEffect } from "react";
import "../styles/SidebarLeft.css";
import { supabase } from "../supabaseClient";
import useMediaSession from "../hooks/useMediaSession";
import MiniPlayer from "./MiniPlayer";
import chatIcon from "../assets/tabs/chat.png";
import chatIconSelected from "../assets/tabs/chat-selected.png";
import callsIcon from "../assets/tabs/calls.png";
import callsIconSelected from "../assets/tabs/calls-selected.png";
import { openOrCreateDm } from "./chat/chatRequests";
import {
  FLYR_USER_ID,
  isFlyrChat,
} from "../utils/flyr";
import requestsIcon from "../assets/tabs/requests.png";
import requestsIconSelected from "../assets/tabs/requests-selected.png";
import calendarIcon from "../assets/tabs/calendar.png";
import calendarIconSelected from "../assets/tabs/calendar-selected.png";
import keypadIcon from "../assets/tabs/keypad.png";





  async function updateStatus(newStatus) {
    await supabase
      .from("profiles")
      .update({ status: newStatus })
      .eq("id", me.id);

    onStatusChange && onStatusChange(newStatus);
  }



export default function SidebarLeft({
   me,
   profiles = [],  // ← ADD THIS LINE
   chats = [],
   calls = [],
   calendar = [],
   activeChatId,
   onSelectChat,
   onDirectChat,
   inboxReady,
   onOpenSettings,
   onStatusChange,
   onlineIds = new Set(),
   currentTab,
   setCurrentTab,
   onOpenDialPad,
}) {

  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [onlineMap, setStatusMap] = useState({});
const [searchText, setSearchText] = useState("");
const searchInput = React.useRef(null);
const [picking, setPicking] = useState(false);
const [opening, setOpening] = useState(null);
const [pickerError, setPickerError] = useState("");

function closePicker() {
  setPicking(false);
  setSearchText("");
  setPickerError("");
}

useEffect(() => {
  if (!picking) return;
  const mobile = window.matchMedia("(max-width: 760px)");
  if (!mobile.matches || currentTab !== "Chats") {
    closePicker();
    return;
  }
  mobile.addEventListener("change", closePicker);
  return () => mobile.removeEventListener("change", closePicker);
}, [picking, currentTab]);
const [users, setUsers] = useState([]);
const [searchResults, setSearchResults] = useState([]);



// Search reflects persisted direct chats, never shared groups.
const directByUser = new Map();
for (const c of chats) {
  if (c.is_group || !c.otherId) continue;
  const prior = directByUser.get(c.otherId);
  if (!prior || c.blocked_by || (!prior.blocked_by && c.chat_status === "accepted")) {
    directByUser.set(c.otherId, c);
  }
}

async function requestChat(user) {
  if (opening || !inboxReady || !me?.id || !user?.id || user.id === me.id) return;
  setOpening(user.id);
  setPickerError("");
  try {
    const result = await openOrCreateDm(me.id, user.id);
    if (result?.blocked || !result?.chatId) throw new Error("Unavailable");
    const { data: row, error } = await supabase.from("chats")
      .select("id, is_group, chat_status, initiator_id, blocked_by, created_at")
      .eq("id", result.chatId).single();
    if (error || !row || row.is_group || row.blocked_by) throw new Error("Unavailable");
    // Restore a previously archived DM only for the person choosing Add.
    const { error: restoreError } = await supabase.from("hidden_chats")
      .delete().eq("user_id", me.id).eq("chat_id", row.id);
    if (restoreError) console.warn("Could not restore archived chat", restoreError);
    onDirectChat({
      ...row, otherId: user.id, other: user, name: user.username, avatar: user.avatar,
      status: user.status, lastActivity: row.created_at, previewText: "",
      chat_status: user.id === FLYR_USER_ID ? "accepted" : row.chat_status,
    });
  } catch {
    setPickerError("Unable to add this person. Please try again.");
  } finally {
    setOpening(null);
  }
}

const safeLower = (v) =>
  typeof v === "string" ? v.toLowerCase() : "";

// Users that match search text
const filteredUsers = profiles
  .filter((u) => u.id !== me?.id)
  .filter((u) =>
    safeLower(u.username).includes(searchText.trim().toLowerCase()) ||
    String(u.rudal_number || "").includes(searchText.trim())
  );


useEffect(() => {
  if (!me?.id) return;

  // === PRESENCE (online/offline) ===
  const presence = supabase.channel("presence", {
    config: { presence: { key: me.id } },
  });

  presence
    .on("presence", { event: "sync" }, () => {
      const state = presence.presenceState();
      const online = {};
      for (const uid in state) online[uid] = true;
     setStatusMap(online);
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        presence.track({ status: me?.status ?? "online" });
      }
    });

  // === STATUS CHANGES (away/busy/online) ===
  const statusChannel = supabase
  .channel("profiles-status")
  .on(
    "postgres_changes",
    { event: "UPDATE", schema: "public", table: "profiles" },
    (payload) => {
      const u = payload.new;

      setSearchResults((prev) =>
        prev.map((p) => (p.id === u.id ? { ...p, status: u.status } : p))
      );
    }
  )
  .subscribe();


  return () => {
    supabase.removeChannel(presence);
    supabase.removeChannel(statusChannel);
  };
}, [me?.id, me?.status]);


  function mergedStatus(user) {
  const isOnline = onlineIds?.has(user.id);

  if (!isOnline) return "offline";

  return user.status || "online";
}

const statusLabels = {
  online: "Available",
  away: "Away",
  busy: "Busy",
  offline: "Offline",
};

  const statusColors = {
    online: "#4caf50",
    away: "#ff9800",
    busy: "#f44336",
    offline: "#9e9e9e",
  };

  const displayName = (me?.username || "User").slice(0, 30);
  
const myId = me?.id;

// SidebarLeft.jsx
// Die vorhandenen incomingRequests- und normalChats-Blöcke ersetzen:

const incomingRequests = chats.filter(
  (c) =>
    !isFlyrChat(c) &&
    !c.is_group &&
    !c.blocked_by &&
    c.chat_status === "pending" &&
    c.initiator_id !== myId
);

const normalChats = chats.filter(
  (c) =>
    isFlyrChat(c) ||
    c.is_group ||
    c.chat_status === "accepted" ||
    (
      !c.blocked_by && c.chat_status === "pending" &&
      c.initiator_id === myId
    )
);

const filteredChats = normalChats.filter((c) =>
  (c.name || "").toLowerCase().includes((searchText || "").toLowerCase())
);

  return (
    <div className="sidebar-left">
          <style>{`
            .request-list .request-item { display: flex; align-items: center; gap: 12px; padding: 10px var(--mobile-gutter, 14px); cursor: pointer; }
            .request-list .request-item .chat-avatar { flex: none; width: 46px; height: 46px; margin: 0 !important; }
            .request-list .request-item .chat-info { min-width: 0; margin: 0; }
            .request-list .chat-preview { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
            .people-results { padding: 0 var(--mobile-gutter, 14px) 16px; }
            .people-results h2 { font-size: 12px; text-transform: uppercase; color: var(--muted); margin: 12px 0 4px; }
            .person-result { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; gap: 10px; align-items: center; padding: 10px 0; border-bottom: 1px solid var(--line, #dedee4); }
            .person-result > img, .person-result > span { width: 44px; height: 44px; border-radius: 50%; object-fit: cover; display: grid; place-items: center; color: #176895; background: #dceffa; font-weight: 600; }
            .person-result strong, .person-result small { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
            .person-result strong { color: #056aa2; font-size: 15px; }
            .person-result small { margin-top: 3px; color: #646474; font-size: 13px; }
            .person-result button { min-width: 64px; min-height: 36px; padding: 0 13px; border: none; border-radius: 22px; background: #262532; color: white; cursor: pointer; font-size: 13px; font-weight: 600; }
            .person-result button:disabled { cursor: default; background: #e6e7ed; color: #50505e; }
            body.dark-mode .person-result strong { color: var(--accent); }
            body.dark-mode .person-result small { color: var(--muted); }
            body.dark-mode .person-result button { background: #eeeef3; color: #22222a; }
            body.dark-mode .person-result button:disabled { background: var(--field); color: var(--muted); }
            .rudal-compose, .mobile-inbox-title { display: none; }
            @media (max-width: 760px) {
              .mobile-inbox-title {
                display: block;
                margin: 6px var(--mobile-gutter) 4px;
                font-size: 14px;
                font-weight: 600;
                color: inherit;
                opacity: .84;
              }
              .rudal-shell:not(.mobile-chat-open) .rudal-compose {
                position: fixed;
                right: max(18px, env(safe-area-inset-right, 0px));
                bottom: calc(var(--mobile-nav-height, 56px) + 18px);
                z-index: 20;
                display: grid;
                place-items: center;
                width: 56px;
                height: 56px;
                padding: 0;
                border: 0;
                border-radius: 50%;
                background: #0078d4;
                color: white;
                box-shadow: 0 3px 9px #0003;
                cursor: pointer;
              }
              .rudal-compose:active { transform: scale(.95); }
              .sidebar-left:has(.rudal-compose) .chat-list::after {
                content: "";
                display: block;
                min-height: 84px;
              }
              .rudal-picker-heading {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 0 var(--mobile-gutter);
              }
              .rudal-picker-heading button {
                background: transparent;
                color: #1689dc;
                border: 0;
                min-height: 44px;
                font-size: 16px;
              }
            }
          `}</style>
      {/* ===== UPDATED PROFILE HEADER ===== */}
<div className="profile-header">

  <button type="button" className="profile-avatar-wrapper" aria-label="Profile and settings"
    style={{ padding: 0, border: 0, background: "transparent", cursor: "pointer" }}
    onClick={onOpenSettings}>
  <img
    src={me?.avatar || "https://fvikcpdlrduilqwetkbd.supabase.co/storage/v1/object/public/avatars/user-avatars/rudal-default.jpg"}
    alt="Profile"
    className="profile-avatar"
    onError={(e) =>
      (e.currentTarget.src =
        "https://fvikcpdlrduilqwetkbd.supabase.co/storage/v1/object/public/avatars/user-avatars/rudal-default.jpg")
    }
  />

  <span className={`avatar-status ${me?.status || "online"}`}></span>
</button>

  <div className="profile-info">
    <div className="profile-top-row">
      <div className="profile-name" title={me?.username || ""}>
        {displayName}
      </div>

      <button aria-label="Settings" className="settings-btn" onClick={onOpenSettings}>
        ⋯
      </button>
    </div>

    <button
  type="button"
  className={`status-toggle ${showStatusMenu ? "open" : ""}`}
  onClick={() => setShowStatusMenu((v) => !v)}
>
  <span className="status-text">
    {statusLabels[me?.status] || "Available"}
  </span>

  <svg className="chevron" width="10" height="10" viewBox="0 0 24 24">
    <path d="M7 10l5 5 5-5" stroke="currentColor" strokeWidth="2" fill="none" />
  </svg>
</button>
  </div>

  {showStatusMenu && (
    <div
      className="status-dropdown"
      onMouseLeave={() => setShowStatusMenu(false)}
    >
      {["online", "away", "busy", "offline"].map((s) => (
  <div
    key={s}
    className="status-option"
    onClick={() => {
      onStatusChange && onStatusChange(s);
      setShowStatusMenu(false);
    }}
  >
    <span
      className="status-dot"
      style={{ backgroundColor: statusColors[s] }}
    ></span>
    {statusLabels[s]}
  </div>
))}
    </div>
  )}
</div>


      {currentTab === "Chats" && (
        <>

          {picking ? (
            <div className="rudal-picker-heading">
              <strong>New chat</strong>
              <button type="button" disabled={opening} onClick={closePicker}>Cancel</button>
            </div>
          ) : !searchText && (
            <button type="button" className="rudal-compose" aria-label="New chat"
              onClick={() => {
                setPicking(true);
                searchInput.current?.focus();
              }}>
              <svg width="25" height="25" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"
                strokeLinejoin="round" aria-hidden="true">
                <path d="M13 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-7" />
                <path d="m10 14 1-3 8-8a1.4 1.4 0 0 1 2 2l-8 8-3 1Z" />
              </svg>
            </button>
          )}
        </>
      )}
      {/* ===== GLOBAL SEARCH ===== */}
      <div className="global-search">
  <input
    type="text"
    ref={searchInput}
    placeholder={picking ? "Search people" : "Search Rudal"}
    onKeyDown={(e) => {
      if (picking && !opening && e.key === "Escape") closePicker();
    }}
    value={searchText}
    onChange={(e) => { setSearchText(e.target.value); setPickerError(""); }}
  />

  
<button
  className="dialpad-btn"
  onClick={onOpenDialPad}
  aria-label="Open dialpad"
>
  <img
    src={keypadIcon}
    alt=""
    className="dialpad-icon"
  />
</button>

</div>

      {/* ===== TABS ===== */}
<div className="sidebar-tabs">
  <button
    className={`tab-btn ${currentTab === "Chats" ? "active" : ""}`}
    onClick={() => setCurrentTab("Chats")}
  >
    <img
      className="tab-icon"
      src={currentTab === "Chats" ? chatIconSelected : chatIcon}
      alt="Chats"
    />
    <span className="tab-label">Chats</span>
  </button>

  <button
    className={`tab-btn ${currentTab === "Calls" ? "active" : ""}`}
    onClick={() => setCurrentTab("Calls")}
  >
    <img
      className="tab-icon"
      src={currentTab === "Calls" ? callsIconSelected : callsIcon}
      alt="Calls"
    />
    <span className="tab-label">Calls</span>
  </button>

  <button
  className={`tab-btn ${currentTab === "Requests" ? "active" : ""}`}
  onClick={() => setCurrentTab("Requests")}
>
 
<img
  className="tab-icon"
  src={currentTab === "Requests" ? requestsIconSelected : requestsIcon}
  alt="Requests"
/>

  <span className="tab-label">Requests</span>

  {incomingRequests.length > 0 && (
    <span className="tab-badge">{incomingRequests.length}</span>
  )}
</button>


  <button
  className={`tab-btn ${currentTab === "Calendar" ? "active" : ""}`}
  onClick={() => setCurrentTab("Calendar")}
>
  
<img
  className="tab-icon"
  src={currentTab === "Calendar" ? calendarIconSelected : calendarIcon}
  alt="Calendar"
/>

  <span className="tab-label">Calendar</span>
</button>

</div>





      {/* ===== CONTENT ===== */}
      <div className="sidebar-content">
        {currentTab === "Chats" && (
  <div className="chat-list">
    {!picking && !searchText && <h2 className="mobile-inbox-title">Chats</h2>}
    {picking || searchText.length > 0 ? (
      <section className="people-results" aria-label="People">
        <h2>More people</h2>
        {pickerError && <div role="alert">{pickerError}</div>}
        {!inboxReady ? <div role="status">Loading…</div> : !filteredUsers.length ? (
          <div className="empty-msg">No users found</div>
        ) : filteredUsers.map(user => {
          const dm = directByUser.get(user.id);
          const pending = dm?.chat_status === "pending";
          const outgoing = pending && dm.initiator_id === me.id;
          const label = dm?.blocked_by === me.id ? "Blocked" : dm?.blocked_by ? "Unavailable" : outgoing ? "Requested" :
            pending ? "Review" : dm ? "Chat" : opening === user.id ? "Adding…" : "Add";
          return (
            <div key={user.id} className="person-result">
              {user.avatar ? <img src={user.avatar} alt="" /> :
                <span aria-hidden="true">{user.username?.slice(0, 2)}</span>}
              <div>
                <strong>{user.username}</strong>
                <small>{user.rudal_number || statusLabels[mergedStatus(user)]}</small>
              </div>
              <button type="button" disabled={!!opening || (outgoing && !dm?.blocked_by) || (!!dm?.blocked_by && dm.blocked_by !== me.id)}
                onClick={() => {
                  if (!dm) return requestChat(user);
                  closePicker();
                  setCurrentTab(pending ? "Requests" : "Chats");
                  onSelectChat(dm);
                }}>{label}</button>
            </div>
          );
        })}
      </section>
    ) : (
      // ---- NORMAL CHAT LIST ----
      filteredChats.length === 0 ? (
        <div className="empty-msg">No Chats found</div>
      ) : (
        
        filteredChats.map((chat) => (
          
          <div
            key={chat.id}
            className={`chat-item ${
              activeChatId === chat.id ? "active" : ""
            }`}
            onClick={() => {
  const fixedChat = {
    ...chat,
    other: {
      id:
        chat.initiator_id === me.id
          ? chat.receiver_id
          : chat.initiator_id,
      username: chat.name,
      avatar: chat.avatar,
      status: "offline",
    },
  };

  onSelectChat && onSelectChat(fixedChat);
}}
          >
            <div className="chat-avatar-wrapper">
  <img
    src={chat.avatar || "https://fvikcpdlrduilqwetkbd.supabase.co/storage/v1/object/public/avatars/user-avatars/rudal-default.jpg"}
    className="chat-avatar"
  />

  {!chat.is_group && !isFlyrChat(chat) && (
  <span
    className={`avatar-status ${
      onlineIds.has(chat.otherId)
        ? chat.status || "online"
        : "offline"
    }`}
  />
)}
</div>

            <div className="chat-info">
  <div className="chat-name">{chat.name}</div>
  <div className="chat-preview">
  {chat.previewText
    ? chat.last_from === me?.id
      ? `You: ${chat.previewText}`
      : chat.is_group && chat.last_sender_name
        ? `${chat.last_sender_name}: ${chat.previewText}`
        : chat.previewText
    : chat.chat_status === "pending" ? "Request sent" : "No messages yet"}
</div>
</div>
          </div>
        ))
      )
    )}
  </div>
)}
{currentTab === "Requests" && (
  <div className="request-list">
    {incomingRequests.length === 0 ? (
      <div className="empty-msg">No requests</div>
    ) : (
      incomingRequests.map((chat) => (
       <div
  key={chat.id}
  className={`request-item ${
    activeChatId === chat.id ? "active" : ""
  }`}
 onClick={() => {

  onSelectChat && onSelectChat(chat);
}}
>
  
          <img
            src={chat.avatar || "https://i.pravatar.cc/100?img=5"}
            className="chat-avatar"
          />

          <div className="chat-info">
            <div className="chat-name">{chat.name}</div>
            <div className="chat-preview">{chat.previewText || "Message request"}</div>
          </div>

         
          
        </div>
      ))
    )}
  </div>
)}

        {currentTab === "Calls" && (
          <div className="call-list">
            {calls.length === 0 ? (
              <div className="empty-msg">No call history</div>
            ) : (
              calls.map((call) => (
                <div key={call.id} className="call-item">
                  <img
                    src={call.other?.avatar || "https://i.pravatar.cc/100?img=2"}
                    alt=""
                    className="call-avatar"
                    onError={(e) => (e.currentTarget.src = "https://i.pravatar.cc/100?img=2")}
                  />
                  <div className="call-info">
                    <div className="call-name">{call.other?.username || "Unknown"}</div>
                    <div className="call-details">
                      {call.status === "missed" ? "Missed" : "Answered"} •{" "}
                      {new Date(call.started_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        

        {currentTab === "Calendar" && (
          <div className="calendar-placeholder">
            <p>Open the calendar in the main window.</p>
          </div>
        )}
      </div>
    </div>
  );
}
