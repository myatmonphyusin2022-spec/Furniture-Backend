import express from "express";
import {
  changeLanguage,
  uploadProfile,
  testPermission,
  getMyPhoto,
  uploadProfileMultiple,
  uploadProfileOptimize,
} from "../../controllers/api/profileController"; // Folder တစ်ဆင့်ပဲ တက်ရန်
import { auth } from "../../middlewares/auth"; // Folder တစ်ဆင့်ပဲ တက်ရန်
import upload, { uploadMemory } from "../../middlewares/uploadFiles"; // Folder တစ်ဆင့်ပဲ တက်ရန်
import {
  getPost,
  getPostsByPagination,
  getInfinitePostsByPagination,
} from "../../controllers/api/postController";
import {
  getProduct,
  getProductsByPagination,
  getCategoryType,
  toggleFavourite,
} from "../../controllers/api/productController";
import { changePassword } from "../../controllers/authController";

const router = express.Router();

router.post("/change-language", changeLanguage);
router.patch("/change-password", auth, changePassword);
router.get("/test-permission", auth, testPermission);
router.get("/profile/my-photo", auth, getMyPhoto);

router.patch("/profile/upload", auth, upload.single("avatar"), uploadProfile);
router.patch(
  "/profile/upload/multiple",
  auth,
  upload.array("avatar"),
  uploadProfileMultiple,
);
router.patch(
  "/profile/upload/optimize",
  auth,
  uploadMemory.single("avatar"),
  uploadProfileOptimize,
);

router.get("/posts", getPostsByPagination); // Offset Pagination
router.get("/posts/infinite", getInfinitePostsByPagination); // Cursor based Pagination
router.get("/posts/:id", auth, getPost);

router.get("/products", getProductsByPagination);
router.get("/products/infinite", getProductsByPagination);
router.get("/products/:id", auth, getProduct);
router.get("/filter-type", auth, getCategoryType);
router.patch("/products/toggle-favourite", auth, toggleFavourite);

export default router;
