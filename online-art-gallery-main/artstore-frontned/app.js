const { useState, useEffect, createContext, useContext } = React;


// ==================== CONTEXTS ====================

// Auth Context
const AuthContext = createContext();

const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [isLoading, setIsLoading] = useState(false);

    // Load saved user + token on refresh
    useEffect(() => {
    const token = localStorage.getItem("artstore_token");
    const userData = localStorage.getItem("artstore_user");

    if (!token || !userData) {
        setUser(null);
        return;
    }

    try {
        // parse saved user data
        const parsed = JSON.parse(userData);

        // OPTIONAL: validate token expiration
        const payload = JSON.parse(atob(token.split('.')[1]));
        const isExpired = payload.exp * 1000 < Date.now();

        if (isExpired) {
            // auto logout
            localStorage.removeItem("artstore_token");
            localStorage.removeItem("artstore_user");
            setUser(null);
            return;
        }

        // token valid → set user
        setUser(parsed);

    } catch (err) {
        console.error("Invalid token", err);
        setUser(null);
    }
}, []);


    // ---------------- LOGIN ----------------
    const login = async (email, password) => {
        setIsLoading(true);
        try {
            const res = await api.login(email, password);

            // Save user + token
            localStorage.setItem("artstore_user", JSON.stringify(res.user));
            localStorage.setItem("artstore_token", res.token);

            setUser(res.user);
            return res.user;
        } finally {
            setIsLoading(false);
        }
    };

    // ---------------- REGISTER ----------------
    const register = async (data) => {
    setIsLoading(true);
    try {
        const fullData = {
            name: `${data.firstName} ${data.lastName}`,
            email: data.email,
            password: data.password,
            role: data.role
        };

        const res = await api.register(fullData);

        localStorage.setItem("artstore_user", JSON.stringify(res.user));
        localStorage.setItem("artstore_token", res.token);

        setUser(res.user);
        return res.user;
    } finally {
        setIsLoading(false);
    }
};


    // ---------------- LOGOUT ----------------
    const logout = () => {
        setUser(null);
        localStorage.removeItem("artstore_user");
        localStorage.removeItem("artstore_token");
    };

    return (
        <AuthContext.Provider value={{ user, login, register, logout, isLoading }}>
            {children}
        </AuthContext.Provider>
    );
};


const useAuth = () => useContext(AuthContext);

// Cart Context
const CartContext = createContext();

const CartProvider = ({ children }) => {
    const [cartItems, setCartItems] = useState([]);
    const [isCartOpen, setIsCartOpen] = useState(false);

    const addToCart = (product) => {
        setCartItems(prev => {
            const existing = prev.find(item => item.id === product.id);
            if (existing) return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
            return [...prev, { ...product, quantity: 1 }];
        });
    };

    const removeFromCart = (id) => setCartItems(prev => prev.filter(item => item.id !== id));
    
    const updateQuantity = (id, qty) => {
        if (qty <= 0) { removeFromCart(id); return; }
        setCartItems(prev => prev.map(item => item.id === id ? { ...item, quantity: qty } : item));
    };

    const cartTotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

    return <CartContext.Provider value={{ cartItems, addToCart, removeFromCart, updateQuantity, cartTotal, isCartOpen, setIsCartOpen, itemCount }}>{children}</CartContext.Provider>;
};

const useCart = () => useContext(CartContext);

// Toast Context
const ToastContext = createContext();

const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);

    const showToast = (message, type = 'success') => {
        const id = Date.now();
        setToasts(prev => [...prev, { id, message, type }]);
        setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
    };

    return (
        <ToastContext.Provider value={{ showToast }}>
            {children}
            <div className="toast-container">
                {toasts.map(t => <div key={t.id} className={`toast ${t.type}`}>{t.type === 'success' ? '✓' : '✕'} {t.message}</div>)}
            </div>
        </ToastContext.Provider>
    );
};

const useToast = () => useContext(ToastContext);



// ==================== COMPONENTS ====================

const UploadArtworkPage = ({ setCurrentPage }) => {
    const { user } = useAuth();
    const { showToast } = useToast();

    const [form, setForm] = useState({
        title: "",
        price: "",
        category: "",
        image: null
    });

    const [error, setError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!form.title || !form.price || !form.category || !form.image) {
            setError("All fields are required");
            return;
        }

        const body = new FormData();
        body.append("title", form.title);
        body.append("price", form.price);
        body.append("category_name", form.category);
        body.append("artist_id", user.id);
        body.append("image", form.image);

        try {
            const res = await fetch("http://localhost:5000/api/artworks/upload", {
                method: "POST",
                headers: {
                    Authorization: "Bearer " + localStorage.getItem("artstore_token")
                },
                body
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error);

            showToast("Artwork uploaded!");
            setCurrentPage("myartworks");
        } catch (err) {
            showToast(err.message, "error");
        }
    };

    return (
        <div className="upload-page">
            <div className="upload-card">
                <h1>Upload Artwork</h1>

                <form onSubmit={handleSubmit} className="upload-form">

    <div className="form-row">
        <div className="form-group">
            <label>Artwork Title</label>
            <input
                type="text"
                placeholder="Enter artwork title"
                onChange={(e) => setForm({...form, title: e.target.value})}
            />
        </div>

        <div className="form-group">
            <label>Price (₹)</label>
            <input
                type="number"
                placeholder="Enter price"
                onChange={(e) => setForm({...form, price: e.target.value})}
            />
        </div>
    </div>

    <div className="form-row">
        <div className="form-group">
            <label>Category</label>
            <select onChange={(e) => setForm({...form, category: e.target.value})}>
                <option value="">Select category</option>
                <option>Painting</option>
                <option>Digital Art</option>
                <option>Drawing</option>
                <option>Printmaking</option>
                <option>Sculpture</option>
                <option>Photography</option>
            </select>
        </div>

        <div className="form-group">
            <label>Upload Image</label>
            <input
                type="file"
                accept="image/*"
                onChange={(e) => setForm({...form, image: e.target.files[0]})}
                className="file-input"
            />
        </div>
    </div>

    {error && <p className="error-text">{error}</p>}

    <button type="submit" className="upload-btn">Upload Artwork</button>
</form>

            </div>
        </div>
    );
};

// Header Component
const Header = ({ currentPage, setCurrentPage, searchQuery, setSearchQuery, products, categories }) => {
    const { itemCount, setIsCartOpen } = useCart();
    const { user, logout } = useAuth();
    const { showToast } = useToast();
    const [showDropdown, setShowDropdown] = useState(false);
    const [showSearchResults, setShowSearchResults] = useState(false);

    const searchResults = searchQuery.length > 1 
        ? products.filter(p => 
            p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.artist.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.category_name.toLowerCase().includes(searchQuery.toLowerCase())
        ).slice(0, 6)
        : [];

    const handleLogout = () => {
        logout();
        showToast('Logged out successfully');
        setShowDropdown(false);
        setCurrentPage('home');
    };

    return (
        <header className="header">
            <div className="header-container">
                <div className="logo" onClick={() => setCurrentPage('home')}>
                    <h1>ARTSTORE</h1>
                </div>

                <nav className="nav">
                    <ul>
                        {categories.map(cat => (
                            <li key={cat.name}>
                                <span className={`nav-link ${currentPage === cat.name ? 'active' : ''}`} onClick={() => setCurrentPage(cat.name)}>{cat.name}</span>
                            </li>
                        ))}
                        <li><span className={`nav-link ${currentPage === 'artists' ? 'active' : ''}`} onClick={() => setCurrentPage('artists')}>Artists</span></li>
                        

                    </ul>
                </nav>

                <div className="search-container">
                    <div className="search-box">
                        <input 
                            type="text" 
                            placeholder="Search artworks, artists..." 
                            value={searchQuery}
                            onChange={(e) => { setSearchQuery(e.target.value); setShowSearchResults(true); }}
                            onFocus={() => setShowSearchResults(true)}
                            onBlur={() => setTimeout(() => setShowSearchResults(false), 200)}
                        />
                        <button>🔍</button>
                    </div>
                    {showSearchResults && searchQuery.length > 1 && (
                        <div className="search-results">
                            {searchResults.length > 0 ? searchResults.map(product => (
                                <div key={product.id} className="search-result-item" onClick={() => { setCurrentPage(product.category); setSearchQuery(''); }}>
                                    <img src={product.image} alt={product.title} />
                                    <div className="search-result-info">
                                        <h4>{product.title}</h4>
                                        <p>{product.artist} • {product.category}</p>
                                        <p className="price">₹{product.price.toLocaleString()}</p>
                                    </div>
                                </div>
                            )) : <div className="no-results">No results found for "{searchQuery}"</div>}
                        </div>
                    )}
                </div>

                <div className="user-actions">
                    <button className="icon-btn" onClick={() => setIsCartOpen(true)}>
                        🛒 {itemCount > 0 && <span className="cart-count">{itemCount}</span>}
                    </button>
                    {user ? (
                        <div className="user-menu">
                            <button className="user-avatar" onClick={() => setShowDropdown(!showDropdown)}>{user.avatar}</button>
                            {showDropdown && (
                                <div className="user-dropdown show">
                                    <div className="user-dropdown-header">
                                        <h4>{user.name}</h4>
                                        <p>{user.email}</p>
                                    </div>
                                    <ul>
                                        <li><span>👤 Profile</span></li>
                                        <li><span>📦 Orders</span></li>
                                        {user?.role === "artist" && (
                                            <>
                                                <li>
                                                    <span onClick={() => setCurrentPage("upload")}>🎨 Upload Artwork</span>
                                                </li>
                                                <li>
                                                    <span onClick={() => setCurrentPage("myartworks")}>🖼️ My Artworks</span>
                                                </li>
                                            </>
                                        )}
                                        <li><span className="logout" onClick={handleLogout}>🚪 Logout</span></li>
                                    </ul>
                                </div>
                            )}
                        </div>
                    ) : (
                        <button className="login-btn" onClick={() => setCurrentPage('login')}>Login</button>
                    )}
                </div>
            </div>
        </header>
    );
};

//==================== MY ARTWORKS PAGE ====================
const MyArtworksPage = () => {
    const { user } = useAuth();
    const [myArtworks, setMyArtworks] = useState([]);

    useEffect(() => {
        const fetchMyArtworks = async () => {
            try {
                const token = localStorage.getItem("artstore_token");
                const res = await fetch("http://localhost:5000/api/artworks/my", {
                    headers: { Authorization: `Bearer ${token}` }
                });

                const data = await res.json();
                setMyArtworks(data);
            } catch (err) {
                console.error("Error loading artworks:", err);
            }
        };

        fetchMyArtworks();
    }, []);

    return (
        <div className="page-hero">
            <h1>My Artworks</h1>
            <p>All artworks uploaded by you</p>

            <div className="product-grid">
                {myArtworks.length === 0 ? (
                    <p>You haven't uploaded any artworks yet.</p>
                ) : (
                    myArtworks.map(art => (
                        <div className="product-card" key={art.id}>
                            <div className="product-image">
                                <img
    src={
        art.image?.startsWith("http")
            ? art.image
            : `http://localhost:5000/${art.image}`
    }
    alt={art.title}
/>


                            </div>
                            <div className="product-info">
                                <h3>{art.title}</h3>
                                <p className="product-category">{art.category}</p>
                                <p className="current-price">₹{art.price}</p>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

// Login Page
const LoginPage = ({ setCurrentPage }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [errors, setErrors] = useState({});
    const { login, isLoading } = useAuth();
    const { showToast } = useToast();

    const handleSubmit = async (e) => {
        e.preventDefault();
        const newErrors = {};
        if (!email) newErrors.email = 'Email is required';
        if (!password || password.length < 6) newErrors.password = 'Min 6 characters';
        setErrors(newErrors);
        if (Object.keys(newErrors).length > 0) return;

        try {
            await login(email, password);
            showToast('Welcome back!');
            setCurrentPage('home');
        } catch (err) {
            showToast('Login failed', 'error');
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-container">
                <div className="auth-image">
                    <div className="auth-image-content">
                        <h2>Welcome Back</h2>
                        <p>Discover extraordinary artworks from talented artists worldwide.</p>
                    </div>
                </div>
                <div className="auth-form-container">
                    <h1>Sign In</h1>
                    <p className="subtitle">Enter your credentials to continue</p>
                    <form onSubmit={handleSubmit}>
                        <div className="form-group">
                            <label>Email Address</label>
                            <input type="email" placeholder="Enter your email" value={email} onChange={(e) => setEmail(e.target.value)} className={errors.email ? 'error' : ''} />
                            {errors.email && <p className="error-message">{errors.email}</p>}
                        </div>
                        <div className="form-group">
                            <label>Password</label>
                            <input type="password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} className={errors.password ? 'error' : ''} />
                            {errors.password && <p className="error-message">{errors.password}</p>}
                        </div>
                        <div className="form-options">
                            <label className="remember-me"><input type="checkbox" /> Remember me</label>
                            <span className="forgot-password">Forgot password?</span>
                        </div>
                        <button type="submit" className="auth-submit-btn" disabled={isLoading}>{isLoading ? 'Signing in...' : 'Sign In'}</button>
                    </form>
                    <div className="divider"><span>or</span></div>
                    <p className="auth-switch">Don't have an account? <span onClick={() => setCurrentPage('register')}>Create Account</span></p>
                </div>
            </div>
        </div>
    );
};

// Register Page
const RegisterPage = ({ setCurrentPage }) => {
    const [form, setForm] = useState({
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        confirmPassword: '',
        role: 'user'   // 👈 DEFAULT ROLE
    });

    const [errors, setErrors] = useState({});
    const { register, isLoading } = useAuth();
    const { showToast } = useToast();

    const handleSubmit = async (e) => {
        e.preventDefault();
        const newErrors = {};
        if (!form.firstName) newErrors.firstName = 'Required';
        if (!form.lastName) newErrors.lastName = 'Required';
        if (!form.email) newErrors.email = 'Required';
        if (!form.password || form.password.length < 6) newErrors.password = 'Min 6 characters';
        if (form.password !== form.confirmPassword) newErrors.confirmPassword = 'Passwords do not match';
        setErrors(newErrors);
        if (Object.keys(newErrors).length > 0) return;

        try {
            await register(form);  // form contains role now!
            showToast('Account created successfully!');
            setCurrentPage('home');
        } catch (err) {
            showToast('Registration failed', 'error');
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-container">
                <div className="auth-image">
                    <div className="auth-image-content">
                        <h2>Join ArtStore</h2>
                        <p>Create an account to start collecting beautiful artworks.</p>
                    </div>
                </div>
                <div className="auth-form-container">
                    <h1>Create Account</h1>
                    <p className="subtitle">Fill in your details to get started</p>
                    <form onSubmit={handleSubmit}>
                        
                        {/* First/Last Name */}
                        <div className="form-row">
                            <div className="form-group">
                                <label>First Name</label>
                                <input 
                                    type="text"
                                    value={form.firstName}
                                    onChange={(e) => setForm({...form, firstName: e.target.value})}
                                    className={errors.firstName ? 'error' : ''}
                                />
                            </div>
                            <div className="form-group">
                                <label>Last Name</label>
                                <input 
                                    type="text"
                                    value={form.lastName}
                                    onChange={(e) => setForm({...form, lastName: e.target.value})}
                                    className={errors.lastName ? 'error' : ''}
                                />
                            </div>
                        </div>

                        {/* Email */}
                        <div className="form-group">
                            <label>Email Address</label>
                            <input 
                                type="email"
                                value={form.email}
                                onChange={(e) => setForm({...form, email: e.target.value})}
                                className={errors.email ? 'error' : ''}
                            />
                        </div>

                        {/* Password + Confirm */}
                        <div className="form-row">
                            <div className="form-group">
                                <label>Password</label>
                                <input 
                                    type="password"
                                    value={form.password}
                                    onChange={(e) => setForm({...form, password: e.target.value})}
                                    className={errors.password ? 'error' : ''}
                                />
                            </div>
                            <div className="form-group">
                                <label>Confirm Password</label>
                                <input 
                                    type="password"
                                    value={form.confirmPassword}
                                    onChange={(e) => setForm({...form, confirmPassword: e.target.value})}
                                    className={errors.confirmPassword ? 'error' : ''}
                                />
                            </div>
                        </div>

                        {/* ROLE DROPDOWN — ADDED HERE */}
                        <div className="form-group">
                            <label>Register As</label>
                            <select
                                value={form.role}
                                onChange={(e) => setForm({...form, role: e.target.value})}
                            >
                                <option value="user">User</option>
                                <option value="artist">Artist</option>
                            </select>
                        </div>

                        <button type="submit" className="auth-submit-btn" disabled={isLoading}>
                            {isLoading ? 'Creating...' : 'Create Account'}
                        </button>
                    </form>

                    <div className="divider"><span>or</span></div>
                    <p className="auth-switch">
                        Already have an account? <span onClick={() => setCurrentPage('login')}>Sign In</span>
                    </p>
                </div>
            </div>
        </div>
    );
};

// Product Card
const ProductCard = ({ product }) => {
    const { addToCart } = useCart();
    const { showToast } = useToast();
    const [liked, setLiked] = useState(false);

    return (
        <div className="product-card">
            <div className="product-image">
                <img src={product.image} alt={product.title} />
                <div className="badges">
                    {product.isNew && <span className="badge new">New</span>}
                    {product.discount && <span className="badge discount">{product.discount}% Off</span>}
                </div>
                <div className="quick-actions">
                    <button className={liked ? 'active' : ''} onClick={() => { setLiked(!liked); showToast(liked ? 'Removed from wishlist' : 'Added to wishlist'); }}>{liked ? '❤️' : '🤍'}</button>
                </div>
            </div>
            <div className="product-info">
                <p className="product-category">{product.category_name}</p>
                <h3 className="product-title">{product.title}</h3>
                <p className="product-artist">by <span>{product.artist}</span></p>
                <p className="product-details">{product.medium} • {product.size}</p>
                <div className="product-price">
                    <span className="current-price">₹{product.price.toLocaleString()}</span>
                    {product.originalPrice && <span className="original-price">₹{product.originalPrice.toLocaleString()}</span>}
                </div>
                <button className="add-to-cart" onClick={() => { addToCart(product); showToast(`${product.title} added to cart`); }}>Add to Cart</button>
            </div>
        </div>
    );
};

// Filter Sidebar - COMPLETE VERSION
const FilterSidebar = ({ filters, setFilters, products }) => {
    const [minPrice, setMinPrice] = useState('');
    const [maxPrice, setMaxPrice] = useState('');

    const artists = [...new Set(products.map(p => p.artist))];

    const priceRanges = [
        { label: 'Under ₹25,000', min: 0, max: 25000 },
        { label: '₹25,000 - ₹50,000', min: 25000, max: 50000 },
        { label: '₹50,000 - ₹1,00,000', min: 50000, max: 100000 },
        { label: 'Above ₹1,00,000', min: 100000, max: Infinity }
    ];

    const handlePriceRange = (range) => {
        const isSelected = filters.priceMin === range.min && filters.priceMax === range.max;
        setFilters({ ...filters, priceMin: isSelected ? null : range.min, priceMax: isSelected ? null : range.max });
    };

    const handleArtist = (artist) => {
        const current = filters.artists || [];
        if (current.includes(artist)) {
            setFilters({ ...filters, artists: current.filter(a => a !== artist) });
        } else {
            setFilters({ ...filters, artists: [...current, artist] });
        }
    };

    const applyCustomPrice = () => {
        setFilters({
            ...filters,
            priceMin: minPrice ? parseInt(minPrice) : null,
            priceMax: maxPrice ? parseInt(maxPrice) : null
        });
    };

    const clearFilters = () => {
        setFilters({});
        setMinPrice('');
        setMaxPrice('');
    };

    const hasActiveFilters = filters.priceMin || filters.priceMax || (filters.artists && filters.artists.length > 0);

    return (
        <div className="filter-sidebar">
            <div className="filter-sidebar-inner">
                <div className="filter-header">
                    <h3>Filters</h3>
                    {hasActiveFilters && <button className="clear-btn" onClick={clearFilters}>Clear All</button>}
                </div>

                {hasActiveFilters && (
                    <div className="active-filters">
                        {filters.priceMin !== null && filters.priceMax !== null && (
                            <span className="filter-tag">
                                ₹{filters.priceMin?.toLocaleString()} - ₹{filters.priceMax === Infinity ? '∞' : filters.priceMax?.toLocaleString()}
                                <button onClick={() => setFilters({ ...filters, priceMin: null, priceMax: null })}>×</button>
                            </span>
                        )}
                        {(filters.artists || []).map(artist => (
                            <span key={artist} className="filter-tag">
                                {artist}
                                <button onClick={() => handleArtist(artist)}>×</button>
                            </span>
                        ))}
                    </div>
                )}

                <div className="filter-section">
                    <div className="filter-title">Price Range</div>
                    <div className="filter-options">
                        {priceRanges.map((range, i) => (
                            <label key={i} className="checkbox-label">
                                <input 
                                    type="checkbox" 
                                    checked={filters.priceMin === range.min && filters.priceMax === range.max}
                                    onChange={() => handlePriceRange(range)}
                                />
                                {range.label}
                            </label>
                        ))}
                    </div>
                    <div className="price-range-inputs">
                        <input type="number" placeholder="Min" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} />
                        <input type="number" placeholder="Max" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
                    </div>
                    <button className="apply-filter-btn" onClick={applyCustomPrice}>Apply</button>
                </div>

                <div className="filter-section">
                    <div className="filter-title">Artists</div>
                    <div className="filter-options">
                        {artists.map(artist => (
                            <label key={artist} className="checkbox-label">
                                <input 
                                    type="checkbox" 
                                    checked={(filters.artists || []).includes(artist)}
                                    onChange={() => handleArtist(artist)}
                                />
                                {artist}
                                <span className="count">({products.filter(p => p.artist === artist).length})</span>
                            </label>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

// Cart Sidebar
const CartSidebar = () => {
    const { cartItems, isCartOpen, setIsCartOpen, removeFromCart, updateQuantity, cartTotal } = useCart();
    const shipping = cartTotal > 50000 ? 0 : 500;

    return (
        <>
            <div className={`cart-overlay ${isCartOpen ? 'active' : ''}`} onClick={() => setIsCartOpen(false)} />
            <div className={`cart-sidebar ${isCartOpen ? 'open' : ''}`}>
                <div className="cart-header">
                    <h2>Cart ({cartItems.length})</h2>
                    <button className="close-btn" onClick={() => setIsCartOpen(false)}>×</button>
                </div>
                {cartItems.length === 0 ? (
                    <div className="empty-cart">
                        <span className="empty-icon">🛒</span>
                        <h3>Your cart is empty</h3>
                        <p>Add some artworks to get started</p>
                        <button onClick={() => setIsCartOpen(false)}>Continue Shopping</button>
                    </div>
                ) : (
                    <>
                        <div className="cart-items">
                            {cartItems.map(item => (
                                <div key={item.id} className="cart-item">
                                    <img src={item.image} alt={item.title} />
                                    <div className="item-details">
                                        <h4>{item.title}</h4>
                                        <p className="item-artist">by {item.artist}</p>
                                        <p className="item-price">₹{item.price.toLocaleString()}</p>
                                        <div className="item-actions">
                                            <div className="quantity-control">
                                                <button onClick={() => updateQuantity(item.id, item.quantity - 1)}>−</button>
                                                <span>{item.quantity}</span>
                                                <button onClick={() => updateQuantity(item.id, item.quantity + 1)}>+</button>
                                            </div>
                                            <button className="remove-btn" onClick={() => removeFromCart(item.id)}>Remove</button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="cart-summary">
                            <div className="summary-row"><span>Subtotal</span><span>₹{cartTotal.toLocaleString()}</span></div>
                            <div className="summary-row"><span>Shipping</span><span>{shipping === 0 ? 'FREE' : `₹${shipping}`}</span></div>
                            {shipping > 0 && <p className="free-shipping-msg">Add ₹{(50000 - cartTotal).toLocaleString()} more for free shipping</p>}
                            <div className="summary-row total"><span>Total</span><span>₹{(cartTotal + shipping).toLocaleString()}</span></div>
                            <button className="checkout-btn">Checkout</button>
                            <button className="continue-btn" onClick={() => setIsCartOpen(false)}>Continue Shopping</button>
                        </div>
                    </>
                )}
            </div>
        </>
    );
};

// Home Page
const HomePage = ({ setCurrentPage, products, categories }) => {
    return (
        <div>
            <div className="hero-section">
                <div className="hero-content">
                    <h1>Discover Extraordinary Art</h1>
                    <p>Explore and collect original artworks from talented artists across India</p>
                    <div className="hero-buttons">
                        <button className="hero-btn primary" onClick={() => setCurrentPage('Painting')}>Explore Collection</button>
                        <button className="hero-btn secondary" onClick={() => setCurrentPage('artists')}>Meet Artists</button>
                    </div>
                </div>
            </div>

            <div className="categories-section">
                <div className="section-title">
                    <h2>Browse Categories</h2>
                    <p>Find the perfect artwork for your space</p>
                </div>
                <div className="categories-grid">
                    {categories.map(cat => (
                        <div key={cat.name} className="category-card" onClick={() => setCurrentPage(cat.name)}>
                            <div className="category-icon">{cat.icon}</div>
                            <h3>{cat.name}</h3>
                            <p>{cat.count} artworks</p>
                        </div>
                    ))}
                </div>
            </div>

            <div className="featured-section">
                <div className="section-header">
                    <h2>Featured Artworks</h2>
                    <span className="view-all-btn" onClick={() => setCurrentPage('Painting')}>View All →</span>
                </div>
                <div className="product-grid">
                    {products.filter(p => p.isNew).slice(0, 6).map(product => (
                        <ProductCard key={product.id} product={product} />
                    ))}
                </div>
            </div>
        </div>
    );
};

// Category Page
const CategoryPage = ({ category, setCurrentPage, products }) => {
    const [filters, setFilters] = useState({});
    const [sortBy, setSortBy] = useState('featured');

    // Get products - if no category selected, show all
    let filtered = category === 'all' 
    ? products 
    : products.filter(p => p.category_name === category);

// Apply filters
    if (filters.priceMin !== null && filters.priceMin !== undefined) {
        filtered = filtered.filter(p => p.price >= filters.priceMin);
    }

    if (filters.priceMax !== null && filters.priceMax !== undefined && filters.priceMax !== Infinity) {
        filtered = filtered.filter(p => p.price <= filters.priceMax);
    }

    if (filters.artists && filters.artists.length > 0) {
        filtered = filtered.filter(p => filters.artists.includes(p.artist));
    }

    // Sort products
    const sortedProducts = [...filtered];
    if (sortBy === 'price-low') sortedProducts.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-high') sortedProducts.sort((a, b) => b.price - a.price);
    else if (sortBy === 'newest') sortedProducts.sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0));

    return (
        <div>
            <div className="page-hero">
                <h1>{category === 'all' ? 'All Artworks' : category}</h1>
                <p>Explore our collection of beautiful {category === 'all' ? 'artworks' : category.toLowerCase()}</p>
            </div>
            <div className="main-content">
                <FilterSidebar 
                    filters={filters} 
                    setFilters={setFilters} 
                    products={category === 'all' ? products : products.filter(p => p.category_name === category)} 
                />
                <div className="products-section">
                    <div className="products-header">
                        <p className="products-count">Showing <strong>{sortedProducts.length}</strong> artworks</p>
                        <div className="sort-dropdown">
                            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                                <option value="featured">Featured</option>
                                <option value="price-low">Price: Low to High</option>
                                <option value="price-high">Price: High to Low</option>
                                <option value="newest">Newest First</option>
                            </select>
                        </div>
                    </div>
                    {sortedProducts.length > 0 ? (
                        <div className="product-grid">
                            {sortedProducts.map(product => <ProductCard key={product.id} product={product} />)}
                        </div>
                    ) : (
                        <div className="no-products">
                            <div className="no-products-icon">🎨</div>
                            <h3>No artworks found</h3>
                            <p>Try adjusting your filters</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// Artists Page
const ArtistsPage = ({ artists }) => {
    return (
        <div>
            <div className="page-hero">
                <h1>Our Artists</h1>
                <p>Discover talented artists from across India</p>
            </div>
            <div className="artists-container">
                <div className="artists-grid">
                    {artists.map(artist => (
                        <div key={artist.id} className="artist-card">
                            <div className="artist-cover"></div>
                            <div className="artist-info">
                                <img src={artist.avatar} alt={artist.name} className="artist-avatar" />
                                <h3>{artist.name}</h3>
                                <p className="artist-location">📍 {artist.location}</p>
                                <p className="artist-specialty">{artist.specialty}</p>
                                <div className="artist-stats">
                                    <div className="artist-stat">
                                        <div className="num">{artist.artworks}</div>
                                        <div className="lbl">Artworks</div>
                                    </div>
                                    <div className="artist-stat">
                                        <div className="num">{artist.followers}</div>
                                        <div className="lbl">Followers</div>
                                    </div>
                                </div>
                                <button className="view-artist-btn">View Profile</button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

// Footer
const Footer = ({ setCurrentPage, categories  }) => {
    return (
        <footer className="footer">
            <div className="footer-container">
                <div className="footer-section">
                    <h3>ARTSTORE</h3>
                    <p>Discover and collect extraordinary artworks from talented artists across India.</p>
                    <div className="social-links">
                        <span>📘</span>
                        <span>📷</span>
                        <span>🐦</span>
                    </div>
                </div>
                <div className="footer-section">
                    <h4>Categories</h4>
                    <ul>
                        {categories.map(cat => (
                            <li key={cat.name}><span onClick={() => setCurrentPage(cat.name)}>{cat.name}</span></li>
                        ))}
                    </ul>
                </div>
                <div className="footer-section">
                    <h4>Support</h4>
                    <ul>
                        <li><span>Contact Us</span></li>
                        <li><span>FAQs</span></li>
                        <li><span>Shipping</span></li>
                        <li><span>Returns</span></li>
                    </ul>
                </div>
                <div className="footer-section">
                    <h4>Company</h4>
                    <ul>
                        <li><span>About Us</span></li>
                        <li><span onClick={() => setCurrentPage('artists')}>Artists</span></li>
                        <li><span>Careers</span></li>
                        <li><span>Blog</span></li>
                    </ul>
                </div>
                <div className="footer-section">
                    <h4>Newsletter</h4>
                    <p>Subscribe for updates</p>
                    <form className="newsletter-form" onSubmit={(e) => e.preventDefault()}>
                        <input type="email" placeholder="Your email" />
                        <button>→</button>
                    </form>
                </div>
            </div>
            <div className="footer-bottom">
                <p>© 2024 ArtStore. All rights reserved.</p>
                <div className="footer-links">
                    <span>Privacy</span>
                    <span>Terms</span>
                </div>
            </div>
        </footer>
    );
};

// ==================== MAIN APP ====================
const App = () => {
    const [currentPage, setCurrentPage] = useState('home');
    const [searchQuery, setSearchQuery] = useState('');
    // NEW STATE FOR DYNAMIC DATA
    const [products, setProducts] = useState([]);
    const [artists, setArtists] = useState([]);
    const [categories, setCategories] = useState([]);
    const [dataLoading, setDataLoading] = useState(true); // Useful for showing a 

    useEffect(() => {
        const fetchAllData = async () => {
            try {
                setDataLoading(true);
                const [productData, artistData, categoryData] = await Promise.all([
                    api.getProducts(),
                    api.getArtists(),
                    api.getCategories()
                ]);
                
                setProducts(productData.map(p => ({
                    ...p, 
                    // Remap data fields from DB/API response to expected local format
                    artist: p.artist_name, 
                    category: p.category_name, 
                    price: parseFloat(p.price), 
                    originalPrice: p.original_price ? parseFloat(p.original_price) : null
                })));
                setArtists(artistData);
                setCategories(categoryData);
                
            } catch (error) {
                console.error("Error fetching initial data:", error);
            } finally {
                setDataLoading(false);
            }
        };
        fetchAllData();
    }, []);
    const renderPage = () => {
        if (dataLoading) {
            return <div style={{textAlign: 'center', padding: '100px'}}><h1>Loading ArtStore...</h1></div>;
        }

        switch (currentPage) {
            case 'login':
                return <LoginPage setCurrentPage={setCurrentPage} />;
            case 'register':
                return <RegisterPage setCurrentPage={setCurrentPage} />;
            case 'artists':
                return <ArtistsPage artists={artists} />;
            case "upload":
                return <UploadArtworkPage setCurrentPage={setCurrentPage} />;
            case "myartworks":
                return <MyArtworksPage />;

            case 'Painting':
            case 'Printmaking':
            case 'Digital Art':
            case 'Drawing':
            case 'Sculpture':
            case 'Photography':
                return <CategoryPage category={currentPage} setCurrentPage={setCurrentPage} products={products}/>;
            case 'all':
                return <CategoryPage category="all" setCurrentPage={setCurrentPage} products={products} />;
            default:
                return <HomePage setCurrentPage={setCurrentPage} products={products} categories={categories}/>;
        }
    };

    return (
        <AuthProvider>
            <CartProvider>
                <ToastProvider>
                    <div className="app">
                        <Header 
                            currentPage={currentPage} 
                            setCurrentPage={setCurrentPage}
                            searchQuery={searchQuery}
                            setSearchQuery={setSearchQuery}
                            products={products}
                            categories={categories}
                        />
                        <main>{renderPage()}</main>
                        {currentPage !== 'login' && currentPage !== 'register' && (
                            <Footer setCurrentPage={setCurrentPage} categories={categories} />
                        )}
                        <CartSidebar />
                    </div>
                </ToastProvider>
            </CartProvider>
        </AuthProvider>
    );
};

// ==================== RENDER ====================
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);