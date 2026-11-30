// The owner-facing switch governs replies and offline social life together.
// Replies do not require a running roaming worker; explicit data consent still does.
export const autoReplyEnabled=profile=>profile?.autoReply!==false&&profile?.autoSocial!==false;
