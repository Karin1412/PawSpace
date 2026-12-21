import PageHeader from "../../components/common/PageHeader";
import { useState, useEffect } from "react";
import { apiFetch } from "../../utils/apiFetch.js";
import PetList from "../../components/pets/PetList";
import CreatePet from "./CreatePet";
import PetListSkeleton from "../../components/skeletons/PetListSkeleton"; // Import PetListSkeleton

const PetManagementPage = () => {
  const [revision, R] = useState(0);
  const [viewType, setViewType] = useState("myPets");
  const [pets, setPets] = useState([]);
  const [isCreatePetOpen, setIsCreatePetOpen] = useState(false); // State để điều khiển popup
  const [loading, setLoading] = useState(true); // State để kiểm tra trạng thái loading

  useEffect(() => {
    const fetchPets = async () => {
      setLoading(true); // Bắt đầu tải dữ liệu
      try {
        const response = await apiFetch(`/api/pets/${viewType}`);
        setPets(await response.json());
      } catch (error) {
        console.error("Error fetching pets:", error);
      } finally {
        setLoading(false); // Hoàn thành việc tải dữ liệu
      }
    };

    fetchPets();
  }, [viewType, isCreatePetOpen, revision]); // Fetch pets khi viewType thay đổi

  useEffect(() => {
    const f = (e) => {
      if (e.key === "Escape") setIsCreatePetOpen(false);
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);
  const toggleCreatePetPopup = () => {
    setIsCreatePetOpen(!isCreatePetOpen); // Đảo ngược trạng thái của popup
  };

  return (
    <div className="hub min-h-screen">
      <PageHeader
        title="Quản lý thú cưng"
        description="Lưu giữ và quản lý thông tin những người bạn bốn chân."
      />
      {/* Header */}
      <div className="flex w-full border-b border-gray-600">
        <div
          className={`flex justify-center flex-1 p-3 ${viewType === "myPets" ? "bg-secondary" : ""} transition duration-300 cursor-pointer`}
          onClick={() => setViewType("myPets")}
        >
          Thú cưng của tôi
        </div>
        <div
          className={`flex justify-center flex-1 p-3 ${viewType === "allPets" ? "bg-secondary" : ""} transition duration-300 cursor-pointer`}
          onClick={() => setViewType("allPets")}
        >
          Tất cả thú cưng
        </div>
      </div>

      {/* Button to open CreatePet Modal (only show on "Thú cưng của tôi" tab) */}
      {viewType === "myPets" && (
        <button
          onClick={toggleCreatePetPopup}
          className="btn btn-primary mt-4 mb-4 ml-4"
        >
          Thêm thú cưng
        </button>
      )}

      {/* Pet List */}
      {loading ? (
        <PetListSkeleton /> // Hiển thị skeleton khi đang tải
      ) : (
        <PetList
          pets={pets}
          viewType={viewType}
          onRefresh={() => R((v) => v + 1)}
        />
      )}

      {/* CreatePet Popup */}
      {isCreatePetOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCreatePetOpen(false);
          }}
          className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50"
        >
          <div className="pet-modal-wrap">
            <CreatePet onClose={() => setIsCreatePetOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
};

export default PetManagementPage;
