import { v2 as cloudinary } from "cloudinary";
export async function storeImage(img) {
  if (
    typeof img !== "string" ||
    img.length > 2000000 ||
    !/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(img)
  )
    throw Object.assign(Error("Invalid image or image too large"), {
      status: 400,
    });
  if (
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  )
    return (await cloudinary.uploader.upload(img)).secure_url;
  return img;
}
