import { Router } from "express";
import {
  register,
  verifyOtp,
  confirmPassword,
  login,
  logout,
  forgetPassword,
  verifyOtpForPassword,
  resetPassword,
  authCheck,
  changePassword,
} from "../../controllers/authController";
import { auth } from "../../middlewares/auth";

const router = Router();

router.post("/register", register);
router.post("/verify-otp", verifyOtp);
router.post("/confirm-password", confirmPassword);
router.post("/login", login);
router.post("/logout", logout);

router.post("/forget-password", forgetPassword);
router.post("/verify", verifyOtpForPassword);
router.post("/reset-password", resetPassword);
// router.post("/refresh-token", setRefreshToken);

router.get("/auth-check", auth, authCheck);
router.patch("/change-password", auth, changePassword);

router.get("/status", (_req, res) => {
  return res.status(200).json({ ok: true });
});

export default router;
