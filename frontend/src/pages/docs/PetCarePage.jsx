import PageHeader from "../../components/common/PageHeader";
import { useState } from "react";
const articles = [
  [
    "Dinh dưỡng",
    "Chế độ dinh dưỡng phù hợp cho chó và mèo",
    "Chọn thức ăn theo loài và độ tuổi, luôn cung cấp nước sạch.",
    "/posts/dog1.jpg",
    [
      "Lựa chọn thức ăn|Chọn thức ăn hoàn chỉnh phù hợp với loài, tuổi và tình trạng sức khỏe. Chó và mèo có nhu cầu dinh dưỡng khác nhau.",
      "Thói quen ăn uống|Duy trì giờ ăn ổn định và rửa bát ăn thường xuyên. Thay nước sạch mỗi ngày.",
      "Theo dõi sức khỏe|Nếu thú cưng thay đổi khẩu vị kéo dài, hãy trao đổi với bác sĩ thú y.",
    ],
  ],
  [
    "Sức khỏe",
    "Những điều cần biết về tiêm phòng",
    "Tìm hiểu cách chuẩn bị cho buổi khám và tiêm phòng.",
    "/posts/cat1.webp",
    [
      "Chuẩn bị|Mang theo hồ sơ sức khỏe và lịch tiêm trước đây nếu có.",
      "Lịch tiêm|Bác sĩ thú y sẽ tư vấn lịch phù hợp với độ tuổi, sức khỏe và môi trường sống.",
      "Theo dõi|Hỏi bác sĩ về cách theo dõi thú cưng sau buổi tiêm.",
    ],
  ],
  [
    "Vệ sinh",
    "Chăm sóc không gian sống của thú cưng",
    "Tạo thói quen vệ sinh giúp thú cưng thoải mái.",
    "/posts/dog1.jpg",
    [
      "Nơi ở|Giặt đệm và vệ sinh khu vực nghỉ ngơi thường xuyên.",
      "Bát ăn|Rửa sạch bát thức ăn và nước uống.",
      "Chăm sóc lông|Chải lông nhẹ nhàng, lựa chọn dụng cụ phù hợp với thú cưng.",
    ],
  ],
];
export default function PetCarePage() {
  const [a, setA] = useState(null);
  return (
    <main className="hub">
      <PageHeader
        title="Kiến thức chăm sóc"
        description="Thông tin nhập môn, không thay thế tư vấn thú y."
      />
      {a ? (
        <article className="paw-card knowledge-detail">
          <button onClick={() => setA(null)}>← Quay lại</button>
          <small>{a[0]}</small>
          <h1>{a[1]}</h1>
          <img src={a[3]} />
          <p>{a[2]}</p>
          {a[4].map((t) => {
            const [h, b] = t.split("|");
            return (
              <section key={h}>
                <h2>{h}</h2>
                <p>{b}</p>
              </section>
            );
          })}
        </article>
      ) : (
        articles.map((x) => (
          <button
            className="paw-card knowledge-card"
            key={x[1]}
            onClick={() => setA(x)}
          >
            <img src={x[3]} />
            <div>
              <small>{x[0]} · 2 phút đọc</small>
              <h2>{x[1]}</h2>
              <p>{x[2]}</p>
              <strong>Đọc bài viết →</strong>
            </div>
          </button>
        ))
      )}
    </main>
  );
}
