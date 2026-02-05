// Driver App Functions

// Global Variables
let driverStatus = false;
let currentRide = null;
let rideRequestsListener = null;
let currentRideListener = null;
let chatListener = null;
let map = null;
let driverMarker = null;
let driverLocation = null;

// Initialize Driver App
function initializeDriverApp() {
    console.log('Initializing driver app...');
    
    // Initialize UI elements
    updateDriverInfo();
    loadDriverStats();
    setupEventListeners();
    
    // Initialize map
    initMap();
    
    // Load current ride if any
    checkCurrentRide();
    
    // Start location tracking
    startLocationTracking();
    
    // Listen for ride requests
    listenForRideRequests();
}

// Update Driver Info
async function updateDriverInfo() {
    try {
        const userDoc = await db.collection('users').doc(auth.currentUser.uid).get();
        const driverDoc = await db.collection('drivers').doc(auth.currentUser.uid).get();
        
        if (userDoc.exists) {
            const userData = userDoc.data();
            const driverData = driverDoc.exists ? driverDoc.data() : {};
            
            // Update UI
            document.getElementById('userName').textContent = userData.name;
            document.getElementById('driverRating').textContent = driverData.rating?.toFixed(1) || '0.0';
            document.getElementById('totalEarnings').textContent = driverData.totalEarnings || '0';
            
            // Update avatar
            const userAvatar = document.getElementById('userAvatar');
            userAvatar.textContent = userData.name.charAt(0).toUpperCase();
            const colors = ['#00b894', '#0984e3', '#6c5ce7', '#e17055', '#fdcb6e'];
            const colorIndex = userData.name.length % colors.length;
            userAvatar.style.backgroundColor = colors[colorIndex];
            
            // Update vehicle info
            if (userData.vehicleDetails) {
                document.getElementById('vehicleType').textContent = userData.vehicleDetails.type || 'Car';
                document.getElementById('vehicleNumber').textContent = userData.vehicleDetails.number || 'NA';
            }
            
            // Update online status
            driverStatus = driverData.isOnline || false;
            document.getElementById('onlineToggle').checked = driverStatus;
            document.getElementById('statusText').textContent = driverStatus ? 'Online' : 'Offline';
            
        }
    } catch (error) {
        console.error('Error updating driver info:', error);
    }
}

// Load Driver Stats
async function loadDriverStats() {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const todayRides = await db.collection('rides')
            .where('driverId', '==', auth.currentUser.uid)
            .where('status', '==', 'completed')
            .where('createdAt', '>=', firebase.firestore.Timestamp.fromDate(today))
            .get();
        
        let todayEarnings = 0;
        todayRides.forEach(doc => {
            todayEarnings += doc.data().fare || 0;
        });
        
        document.getElementById('todayEarnings').textContent = `₹${todayEarnings}`;
        document.getElementById('totalRides').textContent = todayRides.size;
        
        // Load recent rides
        loadDriverRides();
        
    } catch (error) {
        console.error('Error loading driver stats:', error);
    }
}

// Setup Event Listeners
function setupEventListeners() {
    // Online/Offline toggle
    const onlineToggle = document.getElementById('onlineToggle');
    if (onlineToggle) {
        onlineToggle.addEventListener('change', toggleDriverStatus);
    }
    
    // Ride action buttons
    const startRideBtn = document.getElementById('startRideBtn');
    if (startRideBtn) {
        startRideBtn.addEventListener('click', startRide);
    }
    
    const completeRideBtn = document.getElementById('completeRideBtn');
    if (completeRideBtn) {
        completeRideBtn.addEventListener('click', completeRide);
    }
    
    const cancelRideBtn = document.getElementById('cancelRideBtn');
    if (cancelRideBtn) {
        cancelRideBtn.addEventListener('click', cancelRideAsDriver);
    }
    
    // Chat
    const sendMessageBtn = document.getElementById('driverSendMessageBtn');
    if (sendMessageBtn) {
        sendMessageBtn.addEventListener('click', sendDriverMessage);
    }
    
    const chatInput = document.getElementById('driverChatInput');
    if (chatInput) {
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                sendDriverMessage();
            }
        });
    }
    
    // Logout button is handled in auth.js
}

// Initialize Map for Driver
function initMap() {
    // Default location
    const defaultLocation = { lat: 28.6139, lng: 77.2090 };
    
    map = new google.maps.Map(document.getElementById('map'), {
        zoom: 13,
        center: defaultLocation,
        mapTypeControl: false,
        streetViewControl: false
    });
    
    // Create driver marker
    driverMarker = new google.maps.Marker({
        map: map,
        icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 10,
            fillColor: '#0984e3',
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 2
        }
    });
}

// Start Location Tracking
function startLocationTracking() {
    if (navigator.geolocation) {
        navigator.geolocation.watchPosition(
            (position) => {
                driverLocation = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude
                };
                
                // Update marker
                if (driverMarker) {
                    driverMarker.setPosition(driverLocation);
                    map.panTo(driverLocation);
                }
                
                // Update location in Firestore if online
                if (driverStatus) {
                    updateDriverLocation();
                }
            },
            (error) => {
                console.error('Error getting location:', error);
                showNotification('Error getting location', 'error');
            },
            {
                enableHighAccuracy: true,
                maximumAge: 10000,
                timeout: 5000
            }
        );
    }
}

// Update Driver Location in Firestore
async function updateDriverLocation() {
    if (!driverLocation) return;
    
    try {
        await db.collection('drivers').doc(auth.currentUser.uid).update({
            location: new firebase.firestore.GeoPoint(driverLocation.lat, driverLocation.lng),
            lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
        });
    } catch (error) {
        console.error('Error updating driver location:', error);
    }
}

// Toggle Driver Status
async function toggleDriverStatus() {
    const toggle = document.getElementById('onlineToggle');
    driverStatus = toggle.checked;
    
    try {
        await db.collection('drivers').doc(auth.currentUser.uid).update({
            isOnline: driverStatus,
            lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        document.getElementById('statusText').textContent = driverStatus ? 'Online' : 'Offline';
        
        if (driverStatus) {
            showNotification('You are now online', 'success');
            listenForRideRequests();
        } else {
            showNotification('You are now offline', 'info');
            if (rideRequestsListener) {
                rideRequestsListener();
                rideRequestsListener = null;
            }
        }
        
    } catch (error) {
        console.error('Error updating driver status:', error);
        toggle.checked = !driverStatus; // Revert toggle
        showNotification('Error updating status', 'error');
    }
}

// Listen for Ride Requests
function listenForRideRequests() {
    if (!driverStatus) return;
    
    // Clear previous listener
    if (rideRequestsListener) {
        rideRequestsListener();
    }
    
    const rideRequestsSection = document.getElementById('rideRequestsSection');
    rideRequestsSection.style.display = 'block';
    
    // Listen for nearby ride requests
    rideRequestsListener = db.collection('rides')
        .where('status', '==', 'requested')
        .where('driverId', '==', null)
        .orderBy('createdAt', 'desc')
        .limit(5)
        .onSnapshot((snapshot) => {
            const rideRequestsList = document.getElementById('rideRequestsList');
            rideRequestsList.innerHTML = '';
            
            if (snapshot.empty) {
                rideRequestsList.innerHTML = '<p>No ride requests available.</p>';
                return;
            }
            
            snapshot.forEach((doc) => {
                const ride = { id: doc.id, ...doc.data() };
                const rideCard = createRideRequestCard(ride);
                rideRequestsList.appendChild(rideCard);
            });
        });
}

// Create Ride Request Card
function createRideRequestCard(ride) {
    const card = document.createElement('div');
    card.className = 'ride-request-card';
    card.dataset.rideId = ride.id;
    
    card.innerHTML = `
        <div class="ride-header">
            <div>
                <h4>${ride.cabType?.toUpperCase()} • ${ride.distance} km</h4>
                <p><strong>From:</strong> ${ride.pickup}</p>
                <p><strong>To:</strong> ${ride.drop}</p>
                <p><strong>Fare:</strong> ₹${ride.fare}</p>
            </div>
        </div>
        <div class="request-actions">
            <button class="btn accept-ride" data-ride-id="${ride.id}">
                <i class="fas fa-check"></i> Accept
            </button>
            <button class="btn btn-danger reject-ride" data-ride-id="${ride.id}">
                <i class="fas fa-times"></i> Reject
            </button>
        </div>
    `;
    
    // Add event listeners to buttons
    card.querySelector('.accept-ride').addEventListener('click', () => acceptRide(ride.id));
    card.querySelector('.reject-ride').addEventListener('click', () => rejectRide(ride.id));
    
    return card;
}

// Accept a Ride
async function acceptRide(rideId) {
    try {
        // Get ride details
        const rideDoc = await db.collection('rides').doc(rideId).get();
        if (!rideDoc.exists) {
            showNotification('Ride no longer available', 'error');
            return;
        }
        
        const rideData = rideDoc.data();
        
        // Update ride with driver info
        await db.collection('rides').doc(rideId).update({
            driverId: auth.currentUser.uid,
            status: 'accepted',
            acceptedAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        // Update driver's current ride
        await db.collection('drivers').doc(auth.currentUser.uid).update({
            currentRide: rideId
        });
        
        // Show success message
        showNotification('Ride accepted successfully!', 'success');
        
        // Stop listening for new requests
        if (rideRequestsListener) {
            rideRequestsListener();
            rideRequestsListener = null;
        }
        
        // Start listening to current ride
        listenToCurrentRide(rideId);
        
    } catch (error) {
        console.error('Error accepting ride:', error);
        
        if (error.code === 'permission-denied') {
            showNotification('Permission denied. Ride may have been accepted by another driver.', 'error');
        } else {
            showNotification('Error accepting ride', 'error');
        }
    }
}

// Reject a Ride
async function rejectRide(rideId) {
    try {
        // Remove the ride request card
        const card = document.querySelector(`[data-ride-id="${rideId}"]`);
        if (card) {
            card.remove();
        }
        
        showNotification('Ride rejected', 'info');
        
    } catch (error) {
        console.error('Error rejecting ride:', error);
    }
}

// Check Current Ride
async function checkCurrentRide() {
    try {
        const driverDoc = await db.collection('drivers').doc(auth.currentUser.uid).get();
        const currentRideId = driverDoc.data().currentRide;
        
        if (currentRideId) {
            const rideDoc = await db.collection('rides').doc(currentRideId).get();
            if (rideDoc.exists && rideDoc.data().status !== 'completed' && rideDoc.data().status !== 'cancelled') {
                listenToCurrentRide(currentRideId);
            } else {
                // Clear current ride if completed or cancelled
                await db.collection('drivers').doc(auth.currentUser.uid).update({
                    currentRide: null
                });
            }
        }
    } catch (error) {
        console.error('Error checking current ride:', error);
    }
}

// Listen to Current Ride
function listenToCurrentRide(rideId) {
    // Clear previous listener
    if (currentRideListener) {
        currentRideListener();
    }
    
    if (chatListener) {
        chatListener();
    }
    
    currentRideListener = db.collection('rides').doc(rideId)
        .onSnapshot(async (doc) => {
            if (doc.exists) {
                currentRide = { id: doc.id, ...doc.data() };
                updateCurrentRideUI(currentRide);
                
                // Listen to chat
                listenToDriverChat(rideId);
            }
        }, (error) => {
            console.error('Error listening to current ride:', error);
        });
}

// Update Current Ride UI
function updateCurrentRideUI(ride) {
    const currentRideSection = document.getElementById('currentRideSection');
    currentRideSection.style.display = 'block';
    
    // Update ride info
    document.getElementById('ridePickup').textContent = ride.pickup;
    document.getElementById('rideDrop').textContent = ride.drop;
    document.getElementById('rideDistance').textContent = `${ride.distance} km`;
    document.getElementById('rideFare').textContent = `₹${ride.fare}`;
    
    // Load passenger info
    loadPassengerInfo(ride.userId);
    
    // Update action buttons
    const startBtn = document.getElementById('startRideBtn');
    const completeBtn = document.getElementById('completeRideBtn');
    
    switch (ride.status) {
        case 'accepted':
            startBtn.style.display = 'block';
            completeBtn.style.display = 'none';
            startBtn.disabled = false;
            break;
        case 'started':
            startBtn.style.display = 'none';
            completeBtn.style.display = 'block';
            completeBtn.disabled = false;
            break;
        default:
            startBtn.style.display = 'none';
            completeBtn.style.display = 'none';
    }
}

// Load Passenger Info
async function loadPassengerInfo(userId) {
    try {
        const userDoc = await db.collection('users').doc(userId).get();
        if (userDoc.exists) {
            const userData = userDoc.data();
            document.getElementById('passengerName').textContent = userData.name;
            document.getElementById('passengerPhone').textContent = userData.phone || 'Not provided';
        }
    } catch (error) {
        console.error('Error loading passenger info:', error);
    }
}

// Start Ride
async function startRide() {
    if (!currentRide) return;
    
    try {
        await db.collection('rides').doc(currentRide.id).update({
            status: 'started',
            startedAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        showNotification('Ride started!', 'success');
        
    } catch (error) {
        console.error('Error starting ride:', error);
        showNotification('Error starting ride', 'error');
    }
}

// Complete Ride
async function completeRide() {
    if (!currentRide) return;
    
    try {
        // Update ride status
        await db.collection('rides').doc(currentRide.id).update({
            status: 'completed',
            completedAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            paymentStatus: 'completed'
        });
        
        // Update driver earnings
        const driverRef = db.collection('drivers').doc(auth.currentUser.uid);
        const driverDoc = await driverRef.get();
        const currentEarnings = driverDoc.data().totalEarnings || 0;
        const totalRides = driverDoc.data().totalRides || 0;
        
        await driverRef.update({
            totalEarnings: currentEarnings + currentRide.fare,
            totalRides: totalRides + 1,
            currentRide: null,
            lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        // Update user's current ride
        await db.collection('users').doc(currentRide.userId).update({
            currentRide: null
        });
        
        // Update driver rating (simulated - would be based on user feedback)
        const newRating = calculateNewRating();
        await db.collection('users').doc(auth.currentUser.uid).update({
            rating: newRating
        });
        
        showNotification(`Ride completed! Earnings: ₹${currentRide.fare}`, 'success');
        
        // Clear current ride
        currentRide = null;
        document.getElementById('currentRideSection').style.display = 'none';
        
        // Clear listeners
        if (currentRideListener) currentRideListener();
        if (chatListener) chatListener();
        
        // Start listening for new requests if online
        if (driverStatus) {
            listenForRideRequests();
        }
        
        // Update stats
        loadDriverStats();
        updateDriverInfo();
        
    } catch (error) {
        console.error('Error completing ride:', error);
        showNotification('Error completing ride', 'error');
    }
}

// Cancel Ride as Driver
async function cancelRideAsDriver() {
    if (!currentRide) return;
    
    if (!confirm('Are you sure you want to cancel this ride?')) {
        return;
    }
    
    try {
        await db.collection('rides').doc(currentRide.id).update({
            status: 'cancelled',
            cancelledAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        await db.collection('drivers').doc(auth.currentUser.uid).update({
            currentRide: null
        });
        
        await db.collection('users').doc(currentRide.userId).update({
            currentRide: null
        });
        
        showNotification('Ride cancelled', 'info');
        
        // Clear current ride
        currentRide = null;
        document.getElementById('currentRideSection').style.display = 'none';
        
        // Clear listeners
        if (currentRideListener) currentRideListener();
        if (chatListener) chatListener();
        
        // Start listening for new requests if online
        if (driverStatus) {
            listenForRideRequests();
        }
        
    } catch (error) {
        console.error('Error cancelling ride:', error);
        showNotification('Error cancelling ride', 'error');
    }
}

// Listen to Driver Chat
function listenToDriverChat(rideId) {
    chatListener = db.collection('rides').doc(rideId)
        .collection('messages')
        .orderBy('timestamp', 'asc')
        .onSnapshot((snapshot) => {
            const chatMessages = document.getElementById('driverChatMessages');
            chatMessages.innerHTML = '';
            
            snapshot.forEach((doc) => {
                const message = doc.data();
                addMessageToDriverChat(message);
            });
            
            // Scroll to bottom
            chatMessages.scrollTop = chatMessages.scrollHeight;
        });
}

// Add Message to Driver Chat
function addMessageToDriverChat(message) {
    const chatMessages = document.getElementById('driverChatMessages');
    const isSent = message.senderId === auth.currentUser.uid;
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isSent ? 'sent' : 'received'}`;
    
    const time = new Date(message.timestamp?.toDate()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    messageDiv.innerHTML = `
        <div class="message-content">
            <div>${message.text}</div>
            <small style="opacity: 0.7; font-size: 11px;">${time}</small>
        </div>
    `;
    
    chatMessages.appendChild(messageDiv);
}

// Send Driver Message
async function sendDriverMessage() {
    const chatInput = document.getElementById('driverChatInput');
    const message = chatInput.value.trim();
    
    if (!message || !currentRide) return;
    
    try {
        await db.collection('rides').doc(currentRide.id)
            .collection('messages')
            .add({
                text: message,
                senderId: auth.currentUser.uid,
                senderName: auth.currentUser.displayName || 'Driver',
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
        
        chatInput.value = '';
        
    } catch (error) {
        console.error('Error sending message:', error);
        showNotification('Error sending message', 'error');
    }
}

// Load Driver Rides
async function loadDriverRides() {
    try {
        const ridesRef = db.collection('rides')
            .where('driverId', '==', auth.currentUser.uid)
            .orderBy('createdAt', 'desc')
            .limit(10);
        
        const snapshot = await ridesRef.get();
        const ridesList = document.getElementById('driverRidesList');
        ridesList.innerHTML = '';
        
        if (snapshot.empty) {
            ridesList.innerHTML = '<p>No rides completed yet.</p>';
            return;
        }
        
        snapshot.forEach((doc) => {
            const ride = { id: doc.id, ...doc.data() };
            const rideCard = createDriverRideCard(ride);
            ridesList.appendChild(rideCard);
        });
        
    } catch (error) {
        console.error('Error loading driver rides:', error);
    }
}

// Create Driver Ride Card
function createDriverRideCard(ride) {
    const card = document.createElement('div');
    card.className = 'ride-card';
    
    const date = ride.createdAt?.toDate().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
    }) || 'Date not available';
    
    card.innerHTML = `
        <div class="ride-header">
            <div>
                <h4>${ride.cabType?.toUpperCase()} • ${ride.distance} km</h4>
                <p>${date}</p>
                <p><strong>From:</strong> ${ride.pickup}</p>
                <p><strong>To:</strong> ${ride.drop}</p>
            </div>
            <div>
                <span class="ride-status-badge ${ride.status}">${ride.status}</span>
                <h3 style="margin-top: 10px;">₹${ride.fare}</h3>
            </div>
        </div>
    `;
    
    return card;
}

// Calculate New Rating (Simulated)
function calculateNewRating() {
    // In real app, this would be based on user feedback
    const currentRating = parseFloat(document.getElementById('driverRating').textContent) || 0;
    const randomChange = (Math.random() * 0.5) - 0.25; // Random change between -0.25 and +0.25
    const newRating = Math.max(0, Math.min(5, currentRating + randomChange));
    return parseFloat(newRating.toFixed(1));
}

// Initialize when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        if (currentUser && userRole === 'driver') {
            initializeDriverApp();
        }
    });
} else {
    if (currentUser && userRole === 'driver') {
        initializeDriverApp();
    }
}