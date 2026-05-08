const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

app.use("/uploads", express.static("uploads"));
app.use("/images", express.static("images"));

const artworksRoutes = require("./routes/artworks");
app.use("/api/artworks", artworksRoutes);

// PostgreSQL Connection
const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: 5432,
});

// Middleware to verify JWT
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'Invalid token' });
        req.user = user;
        next();
    });
};

// AUTH ROUTES
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        const result = await pool.query(
            'SELECT * FROM users WHERE email = $1',
            [email]
        );

        const user = result.rows[0];

        if (!user || !bcrypt.compareSync(password, user.password)) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // Include role in JWT
        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        // Return role in response
        res.json({
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                avatar: user.avatar,
                role: user.role
            }
        });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


app.post('/api/auth/register', async (req, res) => {
    try {
        const { name, email, password, role } = req.body;

        if (!role) {
            return res.status(400).json({ error: "Role is required" });
        }

        const hashedPassword = bcrypt.hashSync(password, 10);

        const result = await pool.query(
            `INSERT INTO users (name, email, password, role, avatar)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, name, email, role, avatar`,
            [name, email, hashedPassword, role, name.charAt(0).toUpperCase()]
        );

        const token = jwt.sign(
            { id: result.rows[0].id, email, role },   // TOKEN NOW INCLUDES ROLE
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.status(201).json({ token, user: result.rows[0] });

    } catch (err) {
        if (err.code === '23505') { // Unique violation
            return res.status(400).json({ error: 'Email already exists' });
        }
        res.status(500).json({ error: err.message });
    }
});



app.get('/api/products', async (req, res) => {
    try {
        const { category, search, min_price, max_price, artist } = req.query;

        let query = `SELECT * FROM marketplace_items`;
        let params = [];
        let conditions = [];

        if (category) {
            conditions.push(`category_name = $${params.length + 1}`);
            params.push(category);
        }

        if (search) {
            conditions.push(`(title ILIKE $${params.length + 1} OR artist_name ILIKE $${params.length + 1})`);
            params.push(`%${search}%`);
        }

        if (min_price) {
            conditions.push(`price >= $${params.length + 1}`);
            params.push(min_price);
        }

        if (max_price) {
            conditions.push(`price <= $${params.length + 1}`);
            params.push(max_price);
        }

        if (artist) {
            conditions.push(`artist_name = $${params.length + 1}`);
            params.push(artist);
        }

        if (conditions.length > 0) {
            query += " WHERE " + conditions.join(" AND ");
        }

        query += " ORDER BY created_at DESC";

        const result = await pool.query(query, params);

        // Fix image URLs
        
const items = result.rows.map(item => {
    return {
        ...item,
        image: item.image.startsWith("http")
            ? item.image
            : `http://localhost:5000/${item.image}`
    };
});

        res.json(items);

    } catch (err) {
        console.error("PRODUCTS ERROR:", err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/products/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query(`
            SELECT p.*, a.name as artist_name, a.location, c.name as category_name
            FROM products p
            JOIN artists a ON p.artist_id = a.id
            JOIN categories c ON p.category_id = c.id
            WHERE p.id = $1
        `, [id]);
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ARTISTS ROUTES
app.get('/api/artists', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM artists ORDER BY followers_count DESC');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// CATEGORIES ROUTES
app.get('/api/categories', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT c.*, COUNT(p.id) as count
            FROM categories c
            LEFT JOIN products p ON c.id = p.category_id
            GROUP BY c.id
            ORDER BY c.name
        `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// CART ROUTES
app.get('/api/cart/:userId', authenticateToken, async (req, res) => {
    try {
        const { userId } = req.params;
        if (req.user.id !== userId) {
            return res.status(403).json({ error: 'Unauthorized' });
        }
        
        const result = await pool.query(`
            SELECT ci.*, p.title, p.price, p.image, a.name as artist_name, c.name as category_name
            FROM cart_items ci
            JOIN products p ON ci.product_id = p.id
            JOIN artists a ON p.artist_id = a.id
            JOIN categories c ON p.category_id = c.id
            WHERE ci.user_id = $1
        `, [userId]);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/cart', authenticateToken, async (req, res) => {
    try {
        const { user_id, product_id, quantity } = req.body;
        
        if (req.user.id !== user_id) {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        const result = await pool.query(`
            INSERT INTO cart_items (user_id, product_id, quantity)
            VALUES ($1, $2, $3)
            ON CONFLICT (user_id, product_id)
            DO UPDATE SET quantity = cart_items.quantity + $3
            RETURNING *
        `, [user_id, product_id, quantity || 1]);

        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/cart/:userId/:productId', authenticateToken, async (req, res) => {
    try {
        const { userId, productId } = req.params;
        if (req.user.id !== userId) {
            return res.status(403).json({ error: 'Unauthorized' });
        }
        
        await pool.query('DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2', [userId, productId]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});