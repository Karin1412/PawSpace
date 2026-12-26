export const pair = (a, b) =>
  [String(a).toLowerCase(), String(b).toLowerCase()].sort().join(":");
export const validId = (value) =>
  typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);
export const visibleMessages = (owner, peer, preference) => ({
  pair: pair(owner, peer),
  hiddenFor: { $ne: owner },
  ...(preference?.clearedAt
    ? { createdAt: { $gt: preference.clearedAt } }
    : {}),
});
export const unreadMessages = (owner, peer, preference) => ({
  ...visibleMessages(owner, peer, preference),
  receiver: owner,
  read: { $ne: true },
  recalledAt: null,
});
export const canSend = (own, other) => !own?.blocked && !other?.blocked;
export function validateMessage(content, img) {
  if (
    typeof content !== "string" ||
    content.length > 2000 ||
    typeof img !== "string" ||
    (!content.trim() && !img)
  )
    return "Tin nhắn không hợp lệ";
  if (img.length > 2000000) return "Ảnh quá lớn";
  if (
    img &&
    !/^\/stickers\/pet(?:[0-9]|1[01])\.svg$/.test(img) &&
    !/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(img)
  )
    return "Ảnh không hợp lệ";
  return null;
}
export const validNickname = (value) =>
  typeof value === "string" && value.trim().length <= 60;
