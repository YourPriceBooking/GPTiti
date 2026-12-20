import type { Chat } from '../../types/types';

// Promoting a local draft creates a server ID before OCR. Keep its editor mounted
// until admission; a different conversation still gets its own editor.
export function composerIdentity(chat: Pick<Chat, 'id' | 'composerKey'> | null | undefined): string {
  return chat?.composerKey ?? chat?.id ?? 'new';
}

export function isUnsentPromotedDraft(chat: Pick<Chat, 'composerKey' | 'messages'> | null | undefined): boolean {
  if (!chat?.composerKey) return false;
  const [user, assistant] = chat.messages;
  // The first optimistic pair can still be rejected before admission. Keep
  // the same editor (including its unuploaded files) until the server replies.
  return !user || (chat.messages.length === 2 && user.role === "user" &&
    user.deliveryStatus === "sending" && !!user.clientMessageId &&
    assistant.role === "assistant" && assistant.clientMessageId === user.clientMessageId &&
    !user.turnId && !assistant.turnId);
}
