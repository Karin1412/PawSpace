export function relativeTime(value, now = Date.now(), vi = false) {
  if (!value || !Number.isFinite(+new Date(value)))
    return vi ? "Chưa rõ hoạt động" : "";
  const m = Math.max(0, Math.floor((now - new Date(value)) / 60000));
  if (m < 1) return vi ? "Vừa mới hoạt động" : "Just now";
  if (m > 10080) return vi ? "Hoạt động hơn 1 tuần trước" : "Over a week ago";
  if (m === 10080) return vi ? "Hoạt động 1 tuần trước" : "1 week ago";
  const [n, en, v] =
    m < 60
      ? [m, "minute", "phút"]
      : m < 1440
        ? [Math.floor(m / 60), "hour", "giờ"]
        : [Math.floor(m / 1440), "day", "ngày"];
  return vi
    ? `Hoạt động ${n} ${v} trước`
    : `${n} ${en}${n === 1 ? "" : "s"} ago`;
}
