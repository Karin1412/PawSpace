import { apiFetch } from "../../utils/apiFetch.js";
import { CiImageOn } from "react-icons/ci";
import { useRef, useState } from "react";
import { IoCloseSharp } from "react-icons/io5";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";

const CreatePet = ({onClose}) => {
  const [name, setName] = useState("");
  const [species, setLoài] = useState("");
  const [age, setTuổi] = useState("");  // Thêm state cho age
  const [img, setImg] = useState(null);
  const imgRef = useRef(null);

  const { data: authUser } = useQuery({ queryKey: ["authUser"] });
  const queryClient = useQueryClient();

  const {
    mutate: createPet,
    isPending,
    isError,
    error,
  } = useMutation({
    mutationFn: async ({ name, species, age, img }) => {
      try {
        const res = await apiFetch("/api/pets", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ name, species, age, img }), // Thêm age vào payload
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Something went wrong");
        }
        return data;
      } catch (error) {
        throw new Error(error);
      }
    },

    onSuccess: () => {
      setName("");
      setLoài("");
      setTuổi("");  // Reset age
      setImg(null);
      toast.success("Đã thêm thú cưng"); onClose?.();
      queryClient.invalidateQueries({ queryKey: ["pets"] });
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if(!name.trim() || !species.trim() || age === "" || Number(age)<0)return;
    createPet({ name:name.trim(), species:species.trim(), age:Number(age), img });  // Gửi age khi tạo pet
  };

  const handleImgChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        setImg(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="max-w-lg mx-auto p-6 bg-white shadow-lg rounded-lg space-y-6">
      <header className="pet-modal-head"><h2 className="text-xl font-bold">Thêm thú cưng mới</h2><button type="button" aria-label="Đóng" onClick={onClose}>×</button></header><div className="flex justify-center">
        <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-gray-300">
          <img src={img || "/posts/cat1.webp"} alt="Avatar" className="object-cover w-full h-full" />
        </div>
      </div>

      <form className="space-y-4" onSubmit={handleSubmit}>
        {/* Input for Tên thú cưng */}
        <div className="flex flex-col">
          <label className="text-sm font-medium text-gray-700">Tên thú cưng</label>
          <input
            required type="text"
            className="mt-2 p-3 border border-gray-300 rounded-lg bg-gray-50 text-lg focus:ring-2 focus:ring-primary-500"
            placeholder="Nhập tên"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        {/* Input for Loài */}
        <div className="flex flex-col">
          <label className="text-sm font-medium text-gray-700">Loài</label>
          <input
            required type="text"
            className="mt-2 p-3 border border-gray-300 rounded-lg bg-gray-50 text-lg focus:ring-2 focus:ring-primary-500"
            placeholder="Nhập loài"
            value={species}
            onChange={(e) => setLoài(e.target.value)}
          />
        </div>

        {/* Input for Tuổi */}
        <div className="flex flex-col">
          <label className="text-sm font-medium text-gray-700">Tuổi</label>
          <input
            required min="0" type="number"
            className="mt-2 p-3 border border-gray-300 rounded-lg bg-gray-50 text-lg focus:ring-2 focus:ring-primary-500"
            placeholder="Nhập tuổi"
            value={age}
            onChange={(e) => setTuổi(e.target.value)}
          />
        </div>

        {/* Image Preview */}
        {img && (
          <div className="relative">
            <IoCloseSharp
              className="absolute top-0 right-0 text-white bg-gray-800 rounded-full w-6 h-6 cursor-pointer"
              onClick={() => {
                setImg(null);
                imgRef.current.value = null;
              }}
            />
            <img src={img} className="w-full mx-auto h-72 object-contain rounded-lg" alt="Pet Preview" />
          </div>
        )}

        <button className="outline-paw pet-upload" type="button" onClick={()=>imgRef.current.click()}><CiImageOn/> Tải ảnh lên</button>
        <input type="file" accept="image/*" hidden ref={imgRef} onChange={handleImgChange}/>
        <footer className="pet-modal-actions"><button className="outline-paw" type="button" onClick={onClose}>Hủy</button><button className="solid-paw" type="submit" disabled={isPending}>{isPending?'Đang tạo…':'Tạo thú cưng'}</button></footer>
        {/* Error Message */}
        {isError && <div className="text-red-500 text-sm">{error.message}</div>}
      </form>
    </div>
  );
};

export default CreatePet;
