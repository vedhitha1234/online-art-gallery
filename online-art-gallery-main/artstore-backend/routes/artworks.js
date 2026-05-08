const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const pool = require("../db");  
const authenticateToken = require("../middleware/auth");

// Multer storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, "uploads/artworks");
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});

const upload = multer({ storage });


// ---------------- UPLOAD ARTWORK ----------------
router.post("/upload", authenticateToken, upload.single("image"), async (req, res) => {
    try {
        const { title, price, category_name } = req.body; // category_name is sent from frontend

        const artist_id = req.user.id; 

        if (!req.file) {
            return res.status(400).json({ error: "Image is required" });
        }

        // --- STEP 1: Find the Category ID ---
        const categoryResult = await pool.query(
            "SELECT id FROM categories WHERE name = $1", 
            [category_name]
        );

        if (categoryResult.rows.length === 0) {
            return res.status(400).json({ error: "Invalid category name" });
        }
        
        const category_id = categoryResult.rows[0].id;
        // ------------------------------------

        const imagePath = "uploads/artworks/" + req.file.filename;

        // --- STEP 2: Insert using category_id ---
        const result = await pool.query(
            // NOTE: Make sure your `artworks` table has a column for `category_id` (integer/serial)
            `INSERT INTO artworks (title, price, category_id, image, artist_id) 
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [title, price, category_id, imagePath, artist_id] // Use category_id here
        );

        res.json({ success: true, artwork: result.rows[0] });

    } catch (error) {
        console.error("UPLOAD ERROR:", error);
        res.status(500).json({ error: "Upload failed" });
    }
});


// ---------------- GET MY ARTWORKS ----------------
router.get("/my", authenticateToken, async (req, res) => {
    try {
        const artist_id = req.user.id;

        const result = await pool.query(
            `SELECT a.*, c.name as category_name
             FROM artworks a
             JOIN categories c ON a.category_id = c.id
             WHERE a.artist_id = $1 
             ORDER BY a.created_at DESC`,
            [artist_id]
        );

        res.json(result.rows);

    } catch (err) {
        console.error("MY ARTWORKS ERROR:", err);
        res.status(500).json({ error: "Could not load artworks" });
    }
});

module.exports = router;