const RatingSummary = require("../models/RatingSummary");
const Review = require("../models/Review");

const createReview = async (req, res) => {
  try {
    const userId = req.userId; // from JWT middleware
    const name = req.name;
    const { productId, rating, comment } = req.body;

    //  Basic validation
    if (!productId || !rating) {
      return res
        .status(400)
        .json({ msg: "Product ID and rating are required" });
    }

    if (rating < 1 || rating > 6) {
      return res.status(400).json({ msg: "Rating must be between 1 and 6" });
    }

    //  Check if the user already reviewed this product
    const existingReview = await Review.findOne({ productId, userId });
    if (existingReview) {
      return res.status(409).json({ msg: "You already reviewed this product" });
    }

    // Create new review
    const newReview = new Review({
      productId,
      userId,
      rating,
      comment,
      userName: req.user?.name || "Anonymous",
      verifiedPurchase: true, // optional, depends on your app logic
    });

    await newReview.save();

    //  Update or create rating summary
    let summary = await RatingSummary.findOne({ productId });

    if (!summary) {
      summary = new RatingSummary({ productId });
    }

    // Increment rating count
    summary.ratings[rating] += 1;
    summary.totalReviews += 1;

    // Recalculate average rating
    const totalWeighted = Object.entries(summary.ratings).reduce(
      (sum, [star, count]) => sum + Number(star) * count,
      0
    );
    summary.averageRating = (totalWeighted / summary.totalReviews).toFixed(1);

    await summary.save();

    res.status(201).json({
      msg: "Review added successfully",
      review: newReview,
      updatedSummary: summary,
    });
  } catch (error) {
    console.error(" Error creating review:", error);
    res.status(500).json({ msg: "Server error", error: error.message });
  }
};

const getReviewsByProductId = async (req, res) => {
  try {
    const { productId } = req.params;
    const { page = 1, limit = 5, sort = "recent" } = req.query; // Added sort param

    if (!productId) {
      return res.status(400).json({ msg: "Product ID is required" });
    }

    const skip = (page - 1) * limit;

    // Determine sorting logic
    let sortOption = { createdAt: -1 }; // default: recent
    if (sort === "high") sortOption = { rating: -1, createdAt: -1 };
    if (sort === "low") sortOption = { rating: 1, createdAt: -1 };

    //  Fetch reviews with sorting + pagination
    const reviews = await Review.find({ productId })
      .sort(sortOption)
      .skip(skip)
      .limit(Number(limit));

    const totalReviews = await Review.countDocuments({ productId });
    const totalPages = Math.ceil(totalReviews / limit);
    console.log(productId, sort, totalPages, totalReviews, reviews);
    res.status(200).json({
      msg: "Reviews fetched successfully",
      productId,
      sort,
      page: Number(page),
      totalPages,
      totalReviews,
      reviews,
    });
  } catch (error) {
    console.error(" Error fetching reviews:", error);
    res.status(500).json({ msg: "Server error", error: error.message });
  }
};

const getOneReviewByPoductId = async (req, res) => {
  try {
    const { productId } = req.params;
    const productI =JSON.stringify(typeof(productId))
    const userId = req.userId;
    console.log("product Id  :",productI );
    console.log("userId: ", userId);
    if (!productId || !userId)
      return res.status(400).json({ msg: "missing cridentials" });

    const review = await Review.findOne({ productId, userId });

    if (!review) return res.status(401).json({ msg: "review not fount" });
    console.log(review);
    res.status(201).json(review);
  } catch (error) {
    console.log("server side  error " ,error)
    res.status(502).json({msg:"server error"})
  }
};

const getRatingSummary = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!productId) {
      return res.status(400).json({ msg: "Product ID is required" });
    }

    // Find rating summary for the given product
    const summary = await RatingSummary.findOne({ productId });

    // If no summary exists yet (no reviews)
    if (!summary) {
      return res.status(200).json({
        msg: "No ratings found yet",
        productId,
        ratings: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
        averageRating: 0,
        totalReviews: 0,
        percentages: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
      });
    }

    // Calculate percentage breakdown
    const percentages = {};
    const total = summary.totalReviews || 1; // prevent divide by 0
    for (let i = 1; i <= 6; i++) {
      percentages[i] = ((summary.ratings[i] / total) * 100).toFixed(1);
    }

    res.status(200).json({
      msg: "Rating summary fetched successfully",
      productId,
      ratings: summary.ratings,
      averageRating: summary.averageRating,
      totalReviews: summary.totalReviews,
      percentages,
    });
  } catch (error) {
    console.error(" Error fetching rating summary:", error);
    res.status(500).json({ msg: "Server error", error: error.message });
  }
};

const updateReview = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;
    const { rating, comment } = req.body;

    const review = await Review.findOne({ _id: id, userId });
    if (!review) {
      return res
        .status(404)
        .json({ msg: "Review not found or not authorized" });
    }

    // adjust old rating in summary
    const oldRating = review.rating;
    const summary = await RatingSummary.findOne({
      productId: review.productId,
    });
    if (summary) {
      summary.ratings[oldRating] -= 1;
      summary.ratings[rating] += 1;
    }

    // update review
    review.rating = rating ?? review.rating;
    review.comment = comment ?? review.comment;
    await review.save();
    await summary.save();

    // recalc average
    const totalWeighted = Object.entries(summary.ratings).reduce(
      (sum, [star, count]) => sum + Number(star) * count,
      0
    );
    summary.averageRating = (totalWeighted / summary.totalReviews).toFixed(1);

    res
      .status(200)
      .json({ msg: "Review updated successfully", review, summary });
  } catch (err) {
    console.error("Error updating review:", err);
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

const deleteReview = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const review = await Review.findOne({ _id: id, userId });
    if (!review) {
      return res.status(404).json({ msg: "Review not found or unauthorized" });
    }

    // update summary
    const summary = await RatingSummary.findOne({
      productId: review.productId,
    });
    if (summary) {
      summary.ratings[review.rating] -= 1;
      summary.totalReviews -= 1;

      const totalWeighted = Object.entries(summary.ratings).reduce(
        (sum, [star, count]) => sum + Number(star) * count,
        0
      );
      summary.averageRating = summary.totalReviews
        ? (totalWeighted / summary.totalReviews).toFixed(1)
        : 0;

      await summary.save();
    }

    await Review.deleteOne({ _id: id });

    res.status(200).json({ msg: "Review deleted successfully" });
  } catch (err) {
    console.error("Error deleting review:", err);
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

const getUserReviews = async (req, res) => {
  try {
    const { userId } = req.params;

    const reviews = await Review.find({ userId }).sort({ createdAt: -1 });

    if (!reviews.length) {
      return res
        .status(200)
        .json({ msg: "No reviews found for this user", reviews: [] });
    }

    res.status(200).json({ msg: "User reviews fetched successfully", reviews });
  } catch (err) {
    console.error("Error fetching user reviews:", err);
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

module.exports = {
  createReview,
  getReviewsByProductId,
  getRatingSummary,
  getOneReviewByPoductId,
  updateReview,
  deleteReview,
  getUserReviews,
};
