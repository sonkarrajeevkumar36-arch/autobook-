// Firebase Configuration and Initialization
const firebaseConfig = {
    apiKey: "AIzaSyAI8eGY0Moe5QvygAZqa2YrfQl1o8ri_Yo",
  authDomain: "studio-8476491672-35ae3.firebaseapp.com",
  projectId: "studio-8476491672-35ae3",
  storageBucket: "studio-8476491672-35ae3.firebasestorage.app",
  messagingSenderId: "446680715260",
  appId: "1:446680715260:web:50a5ce1fa7623c9880ac79"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Firebase Services
const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();
const messaging = firebase.messaging();

// Firestore settings
db.settings({
    timestampsInSnapshots: true,
    merge: true
});

// Global Variables
let currentUser = null;
let userRole = null;

// Check authentication state
auth.onAuthStateChanged(async (user) => {
    if (user) {
        currentUser = user;
        
        try {
            // Get user data from Firestore
            const userDoc = await db.collection('users').doc(user.uid).get();
            
            if (userDoc.exists) {
                userRole = userDoc.data().role;
                
                // Redirect based on role
                const currentPage = window.location.pathname.split('/').pop();
                
                switch (userRole) {
                    case 'user':
                        if (currentPage !== 'index.html' && currentPage !== '') {
                            window.location.href = 'index.html';
                        }
                        break;
                    case 'driver':
                        if (currentPage !== 'driver.html') {
                            window.location.href = 'driver.html';
                        }
                        break;
                    case 'admin':
                        if (currentPage !== 'admin.html') {
                            window.location.href = 'admin.html';
                        }
                        break;
                }
                
                // Initialize app based on role
                initializeApp();
            } else {
                // User document doesn't exist, redirect to login
                auth.signOut();
                window.location.href = 'login.html';
            }
        } catch (error) {
            console.error('Error fetching user data:', error);
            showNotification('Error loading user data', 'error');
        }
    } else {
        // User not logged in, redirect to login page
        const currentPage = window.location.pathname.split('/').pop();
        if (currentPage !== 'login.html' && currentPage !== 'register.html') {
            window.location.href = 'login.html';
        }
    }
});

// Initialize app based on user role
function initializeApp() {
    if (userRole === 'user') {
        initializeUserApp();
    } else if (userRole === 'driver') {
        initializeDriverApp();
    } else if (userRole === 'admin') {
        initializeAdminApp();
    }
}

// Initialize notification permission
function initializeNotifications() {
    if ('Notification' in window) {
        Notification.requestPermission().then((permission) => {
            if (permission === 'granted') {
                console.log('Notification permission granted.');
            }
        });
    }
}

// Call this on page load for logged in users
initializeNotifications();