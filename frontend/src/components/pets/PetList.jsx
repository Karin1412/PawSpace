import CreatePet from "../../pages/pet/CreatePet";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../utils/apiFetch";
import toast from "react-hot-toast";
export default function PetList({ pets, viewType, onRefresh }) {
  const [selected, S] = useState(null),
    [editing, E] = useState(false),
    [draft, D] = useState({}),
    [busy, B] = useState(false);
  const { data: me } = useQuery({ queryKey: ["authUser"] });
  const own =
    selected &&
    (viewType === "myPets" ||
      (selected.owner?._id || selected.owner) === me?._id);
  const age = (p) =>
    `${p.age} ${p.ageUnit === "month" ? "month" : "year"}${Number(p.age) === 1 ? "" : "s"} old`;
  async function change(method) {
    B(true);
    try {
      const r = await apiFetch("/api/pets/" + selected._id, {
        method,
        ...(method === "PUT"
          ? { body: JSON.stringify({ ...draft, age: Number(draft.age) }) }
          : {}),
      });
      if (!r.ok) throw Error("Không thể cập nhật thú cưng");
      S(null);
      onRefresh?.();
      toast.success("Đã cập nhật");
    } catch (e) {
      toast.error(e.message);
    } finally {
      B(false);
    }
  }
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
        {pets.map((p) => (
          <button
            type="button"
            key={p._id}
            className="pet-detail-card"
            onClick={() => {
              S(p);
              E(false);
              D({ name: p.name, species: p.species, age: p.age });
            }}
          >
            <img src={p.img || "/posts/cat1.webp"} alt={p.name} />
            <strong>{p.name}</strong>
            <span>{p.species}</span>
            <small>{age(p)}</small>
          </button>
        ))}
      </div>
      {selected && (
        <div
          className="pet-detail-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) S(null);
          }}
        >
          <section
            className={editing ? "pet-modal-wrap" : "pet-detail-modal"}
            role="dialog"
            aria-modal="true"
          >
            {!editing && (
              <button
                className="preview-remove"
                onClick={() => S(null)}
                aria-label="Đóng"
              >
                ×
              </button>
            )}
            {!editing && (
              <img
                src={selected.img || "/posts/cat1.webp"}
                alt={selected.name}
              />
            )}{" "}
            {editing ? (
              <CreatePet
                pet={selected}
                onClose={() => {
                  E(false);
                  S(null);
                }}
                onSaved={() => onRefresh?.()}
              />
            ) : (
              <>
                <h2>{selected.name}</h2>
                <p>
                  {selected.species} · {age(selected)}
                </p>
                {own && (
                  <div className="group-toolbar">
                    <button onClick={() => E(true)}>Chỉnh sửa</button>
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (confirm("Xóa thú cưng này?")) change("DELETE");
                      }}
                    >
                      Xóa
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
