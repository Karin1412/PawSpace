import { storeImage } from "../lib/utils/image.js";
import Pet from "../models/pet.js"; // Import mô hình Pet
import User from "../models/user.model.js"; // Import mô hình User nếu cần
import { v2 as cloudinary } from "cloudinary";

// Lấy tất cả thú cưng
export const getAllPets = async (req, res) => {
  try {
    const pets = await Pet.find()
      .populate("owner", "username") // Populate thông tin chủ thú cưng, chỉ lấy tên
      .exec();

    res.json(pets); // Trả về danh sách thú cưng đã có tên chủ
  } catch (err) {
    console.error("Error while fetching pets:", err);
    res.status(500).send("Server error");
  }
};

export const getPetsByUser = async (req, res) => {
  try {
    // Sử dụng thông tin người dùng từ token, không phải từ URL
    const user = req.user; // Đã có từ middleware `protectRoute`

    if (!user) {
      return res.status(404).json({ msg: "User not found" });
    }

    const pets = await Pet.find({ owner: user._id }); // Lấy thú cưng của người dùng này
    res.json(pets);
  } catch (err) {
    console.error(err);
    res.status(500).send("Server error");
  }
};

export const addPet = async (req, res) => {
  try {
    const { name, species, age, ageUnit = "year" } = req.body;
    let { img } = req.body;
    const userId = req.user._id.toString();

    // Kiểm tra các trường bắt buộc
    if (
      !["year", "month"].includes(ageUnit) ||
      !name ||
      !species ||
      age == null ||
      age === "" ||
      !Number.isFinite(Number(age)) ||
      Number(age) < 0
    ) {
      return res
        .status(400)
        .json({ error: "Pet must have a name, species, and age" });
    }

    let imgUrl = img; // Nếu không có ảnh thì imgUrl sẽ là null

    if (img) {
      imgUrl = await storeImage(img); // Lấy URL của ảnh đã được upload
    }

    // Tạo mới thú cưng và lưu vào DB
    const newPet = new Pet({
      name,
      species,
      age: Number(age),
      ageUnit, // Lưu trường age vào DB
      owner: userId,
      img: imgUrl,
    });

    await newPet.save(); // Lưu thú cưng vào cơ sở dữ liệu

    res.status(201).json(newPet); // Trả về đối tượng thú cưng vừa tạo
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const deletePet = async (req, res) => {
  try {
    const pet = await Pet.findById(req.params.petId); // Tìm thú cưng qua ID
    if (!pet) {
      return res.status(404).json({ msg: "Pet not found" });
    }

    // Kiểm tra quyền sở hữu thú cưng
    if (pet.owner.toString() !== req.user.id) {
      return res.status(401).json({ msg: "Not authorized" });
    }

    await pet.deleteOne(); // Xóa thú cưng khỏi DB
    res.json({ msg: "Pet removed" });
  } catch (err) {
    console.error("Error while deleting pet:", err); // Log chi tiết lỗi
    res.status(500).send("Server error");
  }
};

// Cập nhật thông tin thú cưng (nếu cần)
export const updatePet = async (req, res) => {
  try {
    const pet = await Pet.findById(req.params.petId); // Tìm thú cưng qua ID
    if (!pet) {
      return res.status(404).json({ msg: "Pet not found" });
    }

    if (pet.owner.toString() !== req.user.id) {
      // Kiểm tra quyền sở hữu
      return res.status(401).json({ msg: "Not authorized" });
    }

    pet.name = req.body.name || pet.name; // Cập nhật tên thú cưng (nếu có)
    pet.species = req.body.species || pet.species;
    if (req.body.age !== undefined) {
      if (
        req.body.age === null ||
        req.body.age === "" ||
        !Number.isFinite(Number(req.body.age)) ||
        Number(req.body.age) < 0
      )
        return res.status(400).json({ error: "Tuổi không hợp lệ" });
      pet.age = Number(req.body.age);
    } // Cập nhật loại thú cưng (nếu có)
    if (req.body.ageUnit !== undefined) {
      if (!["year", "month"].includes(req.body.ageUnit))
        return res.status(400).json({ error: "Đơn vị tuổi không hợp lệ" });
      pet.ageUnit = req.body.ageUnit;
    }
    if (req.body.img && req.body.img !== pet.img)
      pet.img = await storeImage(req.body.img); // Cập nhật ảnh (nếu có)

    await pet.save(); // Lưu lại sự thay đổi
    res.json(pet);
  } catch (err) {
    console.error(err);
    res.status(500).send("Server error");
  }
};
