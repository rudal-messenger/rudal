import { supabase } from "../../supabaseClient";
import {
  ensureFlyrChat,
  FLYR_USER_ID,
} from "../../utils/flyr";

export async function openOrCreateDm(meId, otherId) {
  if (!meId || !otherId || meId === otherId) return null;

  if (otherId === FLYR_USER_ID) {
    return {
      chatId: await ensureFlyrChat(),
      blocked: false,
    };
  }

  // Bestehenden gemeinsamen Chat suchen.
  const { data: memberships, error } = await supabase
    .from("chat_members")
    .select("chat_id,user_id")
    .in("user_id", [meId, otherId]);

  if (error) {
    console.error("membership lookup failed", error);
    return null;
  }

  const counts = {};

  (memberships || []).forEach((m) => {
    counts[m.chat_id] = (counts[m.chat_id] || 0) + 1;
  });

  // Shared groups are not direct conversations. Never reuse them for requests.
  const shared = Object.keys(counts).filter(id => counts[id] === 2);
  if (shared.length) {
    const { data: direct, error: lookupError } = await supabase
      .from("chats")
      .select("id, blocked_by, chat_status, initiator_id")
      .in("id", shared)
      .eq("is_group", false);
    if (lookupError) throw lookupError;
    if (direct.some(chat => chat.blocked_by)) return { blocked: true };
    const existing = direct.find(chat => chat.chat_status === "accepted") || direct[0];
    if (existing) return { chatId: existing.id };
  }

  // Neuen normalen Chat mit Nachrichtenanfrage erstellen.
  const { data: chat, error: chatError } = await supabase
    .from("chats")
    .insert({
      is_group: false,
      chat_status: "pending",
      initiator_id: meId,
      blocked_by: null,
    })
    .select()
    .single();

  if (chatError) {
    console.error("chat create failed", chatError);
    return null;
  }

  const chatId = chat.id;

  const { error: memberError } = await supabase
    .from("chat_members")
    .insert([
      { chat_id: chatId, user_id: meId },
      { chat_id: chatId, user_id: otherId },
    ]);

  if (memberError) {
    console.error("member insert failed", memberError);
    return null;
  }

  return { chatId };
}
