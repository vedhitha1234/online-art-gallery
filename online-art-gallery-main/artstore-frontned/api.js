// artstore/api.js
const API_BASE = 'http://localhost:5000/api';

class ApiService {
    // --- UTILITY REQUEST FUNCTION (Handles JWT and Errors) ---
    async request(endpoint, options = {}) {
        const token = localStorage.getItem('artstore_user'); // Look for the token
        const config = {
            headers: { 'Content-Type': 'application/json' },
            ...options
        };

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        const response = await fetch(`${API_BASE}${endpoint}`, config);
        const data = await response.json();

        if (!response.ok) {
            // Throw an error if status code is 4xx or 5xx
            throw new Error(data.error || 'API request failed');
        }

        return data;
    }

    // --- PRODUCTS & DATA (Public) ---
    async getProducts(filters = {}) {
        const params = new URLSearchParams(filters);
        return this.request(`/products?${params}`);
    }

    async getArtists() {
        return this.request('/artists');
    }

    async getCategories() {
        return this.request('/categories');
    }

    // --- AUTHENTICATION ---
    async login(email, password) {
        return this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });
    }

    async register(data) {
        // data should contain { name, email, password }
        return this.request('/auth/register', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    // --- CART (Protected) ---
    async addToCart(userId, productId, quantity = 1) {
        return this.request('/cart', {
            method: 'POST',
            body: JSON.stringify({ user_id: userId, product_id: productId, quantity })
        });
    }

    async getCart(userId) {
        return this.request(`/cart/${userId}`);
    }
}

window.api = new ApiService();