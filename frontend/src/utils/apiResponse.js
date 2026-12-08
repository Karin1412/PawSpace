export async function readResponse(res) {
  const raw = await res.text();
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error(
      `Không nhận được phản hồi hợp lệ từ máy chủ (HTTP ${res.status}). Kiểm tra backend cổng 5000 và MongoDB.`,
    );
  }
  if (!res.ok)
    throw new Error(data?.error || `Yêu cầu thất bại (HTTP ${res.status})`);
  return data;
}
