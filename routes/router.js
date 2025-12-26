const express = require("express");
const {
  createReview,
  getReviewsByProductId,
  getRatingSummary,
  updateReview,
  deleteReview,
  getUserReviews,
  getOneReviewByPoductId,
} = require("../controller/reviewController");
const userAuth = require("../middleware/userAuth");

const router = express.Router();

router.post("/", userAuth, createReview);
router.get("/:productId", getReviewsByProductId);
router.get("/getOneReview/:productId",userAuth,getOneReviewByPoductId)
router.get("/rating/:productId", getRatingSummary);
router.put("/:id", userAuth, updateReview);
router.delete("/:id", userAuth, deleteReview);
router.get("/user/:userId", getUserReviews);

module.exports = router;
