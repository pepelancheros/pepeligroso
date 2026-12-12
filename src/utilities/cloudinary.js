export const CLOUDINARY_CLOUD_NAME = "dsiqjkgaw";

// No version or extension needed: Cloudinary serves the latest version, and
// f_auto picks a format the browser accepts.
export function cloudinaryImageUrl(publicId, transform) {
  return `https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/image/upload/${transform}/${publicId}`;
}
