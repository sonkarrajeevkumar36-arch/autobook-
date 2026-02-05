// Authentication Functions

// DOM Elements
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const googleLoginBtn = document.getElementById('googleLoginBtn');
const logoutBtn = document.getElementById('logoutBtn');

// Initialize authentication
document.addEventListener('DOMContentLoaded', () => {
    // Login Form
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    // Register Form
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegister);
    }
    
    // Google Login
    if (googleLoginBtn) {
        googleLoginBtn.addEventListener('click', handleGoogleLogin);
    }
    
    // Logout Button
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
});

// Handle Email/Password Login
async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const loginBtn = document.getElementById('loginBtn');
    
    try {
        // Show loading state
        loginBtn.innerHTML = '<span class="spinner"></span> Logging in...';
        loginBtn.disabled = true;
        
        // Sign in with Firebase
        const userCredential = await auth.signInWithEmailAndPassword(email, password);
        const user = userCredential.user;
        
        // Get user role from Firestore
        const userDoc = await db.collection('users').doc(user.uid).get();
        
        if (userDoc.exists) {
            const userData = userDoc.data();
            showNotification(`Welcome back, ${userData.name}!`, 'success');
        } else {
            // If user document doesn't exist, create it
            await createUserDocument(user, 'user');
        }
        
    } catch (error) {
        console.error('Login error:', error);
        showNotification(getErrorMessage(error), 'error');
        
        // Reset button
        loginBtn.innerHTML = 'Login';
        loginBtn.disabled = false;
    }
}

// Handle User Registration
async function handleRegister(e) {
    e.preventDefault();
    
    const name = document.getElementById('name').value;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const role = document.getElementById('role').value;
    const registerBtn = document.getElementById('registerBtn');
    
    try {
        // Show loading state
        registerBtn.innerHTML = '<span class="spinner"></span> Creating account...';
        registerBtn.disabled = true;
        
        // Create user with Firebase Auth
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const user = userCredential.user;
        
        // Create user document in Firestore
        await createUserDocument(user, role, name);
        
        // Send email verification
        await user.sendEmailVerification();
        
        showNotification('Account created successfully! Please verify your email.', 'success');
        
    } catch (error) {
        console.error('Registration error:', error);
        showNotification(getErrorMessage(error), 'error');
        
        // Reset button
        registerBtn.innerHTML = 'Register';
        registerBtn.disabled = false;
    }
}

// Handle Google Sign-In
async function handleGoogleLogin() {
    try {
        const provider = new firebase.auth.GoogleAuthProvider();
        const result = await auth.signInWithPopup(provider);
        const user = result.user;
        
        // Check if user document exists
        const userDoc = await db.collection('users').doc(user.uid).get();
        
        if (!userDoc.exists) {
            // Create user document for first-time Google sign-in
            await createUserDocument(user, 'user', user.displayName);
        }
        
        showNotification('Signed in with Google successfully!', 'success');
        
    } catch (error) {
        console.error('Google sign-in error:', error);
        showNotification(getErrorMessage(error), 'error');
    }
}

// Create User Document in Firestore
async function createUserDocument(user, role, name = null) {
    const userData = {
        uid: user.uid,
        email: user.email,
        name: name || user.displayName || user.email.split('@')[0],
        role: role,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        phone: user.phoneNumber || '',
        photoURL: user.photoURL || '',
        walletBalance: 0,
        loyaltyPoints: 0
    };
    
    if (role === 'driver') {
        userData.isOnline = false;
        userData.totalEarnings = 0;
        userData.currentRide = null;
        userData.rating = 0;
        userData.totalRides = 0;
        userData.vehicleDetails = {
            type: '',
            number: '',
            color: ''
        };
    }
    
    await db.collection('users').doc(user.uid).set(userData, { merge: true });
    
    // Create driver document if role is driver
    if (role === 'driver') {
        const driverData = {
            isOnline: false,
            totalEarnings: 0,
            currentRide: null,
            location: null,
            rating: 0,
            totalRides: 0,
            lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
        };
        await db.collection('drivers').doc(user.uid).set(driverData);
    }
}

// Handle Logout
async function handleLogout() {
    try {
        // If user is driver, set offline
        if (userRole === 'driver') {
            await db.collection('drivers').doc(currentUser.uid).update({
                isOnline: false,
                lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
            });
        }
        
        await auth.signOut();
        showNotification('Logged out successfully', 'success');
        window.location.href = 'login.html';
    } catch (error) {
        console.error('Logout error:', error);
        showNotification(getErrorMessage(error), 'error');
    }
}

// Get human-readable error message
function getErrorMessage(error) {
    switch (error.code) {
        case 'auth/invalid-email':
            return 'Invalid email address';
        case 'auth/user-disabled':
            return 'This account has been disabled';
        case 'auth/user-not-found':
            return 'No account found with this email';
        case 'auth/wrong-password':
            return 'Incorrect password';
        case 'auth/email-already-in-use':
            return 'Email already in use';
        case 'auth/weak-password':
            return 'Password should be at least 6 characters';
        case 'auth/network-request-failed':
            return 'Network error. Please check your connection';
        default:
            return error.message || 'An error occurred';
    }
}