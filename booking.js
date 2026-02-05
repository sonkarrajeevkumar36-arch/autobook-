// User Booking Functions

// Global Variables
let selectedCabType = 'mini';
let selectedCabPrice = 15;
let currentRide = null;
let rideListener = null;
let chatListener = null;
let map = null;
let directionsService = null;
let directionsRenderer = null;

// Initialize User App
function initializeUserApp() {
    console.log('Initializing user app...');
    
    // Initialize UI elements
    updateUserInfo();
    loadWalletBalance();
    loadRideHistory();
    
    // Initialize map
    initMap();
    
    // Setup event listeners
    setupEventListeners();
    
    // Check for active ride
    checkActiveRide();
    
    // Listen for notifications
    setupNotificationListener();
}

// Update User Info in Header
function updateUserInfo() {
    const user = auth.currentUser;
    if (user) {
        // Update name
        const userNameElement = document.getElementById('userName');
        const userAvatar = document.getElementById('userAvatar');
        
        db.collection('users').doc(user.uid).get().then(doc => {
            if (doc.exists) {
                const userData = doc.data();
                userNameElement.textContent = userData.name;
                userAvatar.textContent = userData.name.charAt(0).toUpperCase();
                
                // Update avatar background based on name
                const colors = ['#00b894', '#0984e3', '#6c5ce7', '#e17055', '#fdcb6e'];
                const colorIndex = userData.name.length % colors.length;
                userAvatar.style.backgroundColor = colors[colorIndex];
            }
        });
    }
}

// Load Wallet Balance
async function loadWalletBalance() {
    try {
        const userDoc = await db.collection('users').doc(auth.currentUser.uid).get();
        if (userDoc.exists) {
            const userData = userDoc.data();
            document.getElementById('walletBalance').textContent = `₹${userData.walletBalance || 0}`;
        }
    } catch (error) {
        console.error('Error loading wallet:', error);
    }
}

// Setup Event Listeners
function setupEventListeners() {
    // Cab type selection
    document.querySelectorAll('.cab-type').forEach(cab => {
        cab.addEventListener('click', () => {
            document.querySelectorAll('.cab-type').forEach(c => c.classList.remove('selected'));
            cab.classList.add('selected');
            selectedCabType = cab.dataset.type;
            selectedCabPrice = parseInt(cab.dataset.price);
            calculateFare();
        });
    });
    
    // Location input events
    const pickupInput = document.getElementById('pickupLocation');
    const dropInput = document.getElementById('dropLocation');
    
    if (pickupInput) {
        pickupInput.addEventListener('input', debounce(calculateFare, 500));
    }
    
    if (dropInput) {
        dropInput.addEventListener('input', debounce(calculateFare, 500));
    }
    
    // Book ride button
    const bookRideBtn = document.getElementById('bookRideBtn');
    if (bookRideBtn) {
        bookRideBtn.addEventListener('click', bookRide);
    }
    
    // Schedule ride button
    const scheduleRideBtn = document.getElementById('scheduleRideBtn');
    if (scheduleRideBtn) {
        scheduleRideBtn.addEventListener('click', openScheduleModal);
    }
    
    // Apply promo button
    const applyPromoBtn = document.getElementById('applyPromoBtn');
    if (applyPromoBtn) {
        applyPromoBtn.addEventListener('click', applyPromoCode);
    }
    
    // SOS button
    const sosBtn = document.getElementById('sosBtn');
    if (sosBtn) {
        sosBtn.addEventListener('click', sendSOSAlert);
    }
    
    // SOS fixed button
    const sosFixedBtn = document.getElementById('sosButton');
    if (sosFixedBtn) {
        sosFixedBtn.addEventListener('click', sendSOSAlert);
    }
    
    // Share ride button
    const shareRideBtn = document.getElementById('shareRideBtn');
    if (shareRideBtn) {
        shareRideBtn.addEventListener('click', shareRide);
    }
    
    // Cancel ride button
    const cancelRideBtn = document.getElementById('cancelRideBtn');
    if (cancelRideBtn) {
        cancelRideBtn.addEventListener('click', cancelRide);
    }
    
    // Chat send button
    const sendMessageBtn = document.getElementById('sendMessageBtn');
    if (sendMessageBtn) {
        sendMessageBtn.addEventListener('click', sendChatMessage);
    }
    
    // Chat input enter key
    const chatInput = document.getElementById('chatInput');
    if (chatInput) {
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                sendChatMessage();
            }
        });
    }
    
    // Wallet button
    const walletBtn = document.getElementById('walletBtn');
    if (walletBtn) {
        walletBtn.addEventListener('click', showWalletModal);
    }
    
    // Schedule modal buttons
    const closeModalBtn = document.querySelector('.close-modal');
    if (closeModalBtn) {
        closeModalBtn.addEventListener('click', closeScheduleModal);
    }
    
    const confirmScheduleBtn = document.getElementById('confirmScheduleBtn');
    if (confirmScheduleBtn) {
        confirmScheduleBtn.addEventListener('click', confirmScheduleRide);
    }
    
    // Close modal on background click
    const modal = document.getElementById('scheduleModal');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeScheduleModal();
            }
        });
    }
}

// Initialize Map
function initMap() {
    console.log('Initializing map...');
    
    // Default location (can be replaced with user's current location)
    const defaultLocation = { lat: 28.6139, lng: 77.2090 }; // Delhi
    
    // Initialize map
    map = new google.maps.Map(document.getElementById('map'), {
        zoom: 12,
        center: defaultLocation,
        mapTypeControl: false,
        streetViewControl: false
    });
    
    // Initialize directions service
    directionsService = new google.maps.DirectionsService();
    directionsRenderer = new google.maps.DirectionsRenderer();
    directionsRenderer.setMap(map);
    
    // Add autocomplete to location inputs
    const pickupInput = document.getElementById('pickupLocation');
    const dropInput = document.getElementById('dropLocation');
    
    if (pickupInput) {
        const pickupAutocomplete = new google.maps.places.Autocomplete(pickupInput);
        pickupAutocomplete.addListener('place_changed', () => {
            calculateFare();
        });
    }
    
    if (dropInput) {
        const dropAutocomplete = new google.maps.places.Autocomplete(dropInput);
        dropAutocomplete.addListener('place_changed', () => {
            calculateFare();
        });
    }
}

// Calculate Estimated Fare
async function calculateFare() {
    const pickup = document.getElementById('pickupLocation').value;
    const drop = document.getElementById('dropLocation').value;
    
    if (!pickup || !drop) {
        document.getElementById('rideDetails').style.display = 'none';
        return;
    }
    
    try {
        // Get distance using Google Maps Distance Matrix API
        const distance = await getDistance(pickup, drop);
        
        if (distance) {
            const estimatedDistance = distance / 1000; // Convert to km
            const estimatedFare = Math.round((estimatedDistance * selectedCabPrice) + 50); // Base fare + distance
            
            // Update UI
            document.getElementById('estimatedDistance').textContent = `${estimatedDistance.toFixed(1)} km`;
            document.getElementById('estimatedFare').textContent = `₹${estimatedFare}`;
            document.getElementById('rideDetails').style.display = 'block';
            
            // Show route on map
            showRoute(pickup, drop);
        }
    } catch (error) {
        console.error('Error calculating fare:', error);
        showNotification('Error calculating fare. Please check locations.', 'error');
    }
}

// Get Distance Between Two Locations
async function getDistance(origin, destination) {
    return new Promise((resolve, reject) => {
        const service = new google.maps.DistanceMatrixService();
        
        service.getDistanceMatrix({
            origins: [origin],
            destinations: [destination],
            travelMode: 'DRIVING',
            unitSystem: google.maps.UnitSystem.METRIC
        }, (response, status) => {
            if (status === 'OK') {
                const distance = response.rows[0].elements[0].distance.value;
                resolve(distance);
            } else {
                reject('Error calculating distance');
            }
        });
    });
}

// Show Route on Map
function showRoute(origin, destination) {
    directionsService.route({
        origin: origin,
        destination: destination,
        travelMode: 'DRIVING'
    }, (response, status) => {
        if (status === 'OK') {
            directionsRenderer.setDirections(response);
        }
    });
}

// Book a Ride
async function bookRide() {
    const pickup = document.getElementById('pickupLocation').value;
    const drop = document.getElementById('dropLocation').value;
    const paymentMethod = document.getElementById('paymentMethod').value;
    const promoCode = document.getElementById('promoCode').value;
    
    if (!pickup || !drop) {
        showNotification('Please enter pickup and drop locations', 'error');
        return;
    }
    
    try {
        // Show loading
        const bookBtn = document.getElementById('bookRideBtn');
        const originalText = bookBtn.innerHTML;
        bookBtn.innerHTML = '<span class="spinner"></span> Booking...';
        bookBtn.disabled = true;
        
        // Calculate distance and fare
        const distance = await getDistance(pickup, drop);
        const distanceKm = distance / 1000;
        const baseFare = 50;
        const distanceFare = distanceKm * selectedCabPrice;
        const totalFare = Math.round(baseFare + distanceFare);
        
        // Apply promo code if any
        let finalFare = totalFare;
        let promoDiscount = 0;
        
        if (promoCode) {
            const promoResult = await validatePromoCode(promoCode, totalFare);
            if (promoResult.valid) {
                promoDiscount = promoResult.discount;
                finalFare = totalFare - promoDiscount;
                showNotification(`Promo code applied! Discount: ₹${promoDiscount}`, 'success');
            } else {
                showNotification(promoResult.message, 'error');
            }
        }
        
        // Check payment method
        if (paymentMethod === 'wallet') {
            const userDoc = await db.collection('users').doc(auth.currentUser.uid).get();
            const walletBalance = userDoc.data().walletBalance || 0;
            
            if (walletBalance < finalFare) {
                showNotification('Insufficient wallet balance', 'error');
                bookBtn.innerHTML = originalText;
                bookBtn.disabled = false;
                return;
            }
        }
        
        // Create ride document
        const rideData = {
            userId: auth.currentUser.uid,
            driverId: null,
            pickup: pickup,
            drop: drop,
            distance: distanceKm.toFixed(1),
            fare: finalFare,
            originalFare: totalFare,
            promoCode: promoCode || null,
            promoDiscount: promoDiscount,
            cabType: selectedCabType,
            status: 'requested',
            paymentMethod: paymentMethod,
            paymentStatus: 'pending',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        const rideRef = await db.collection('rides').add(rideData);
        
        // Update user's current ride
        await db.collection('users').doc(auth.currentUser.uid).update({
            currentRide: rideRef.id
        });
        
        // Reset form
        document.getElementById('pickupLocation').value = '';
        document.getElementById('dropLocation').value = '';
        document.getElementById('promoCode').value = '';
        document.getElementById('rideDetails').style.display = 'none';
        
        // Show success message
        showNotification('Ride booked successfully! Finding driver...', 'success');
        
        // Start listening for ride updates
        listenToRide(rideRef.id);
        
    } catch (error) {
        console.error('Error booking ride:', error);
        showNotification('Error booking ride. Please try again.', 'error');
    } finally {
        const bookBtn = document.getElementById('bookRideBtn');
        bookBtn.innerHTML = '<i class="fas fa-car"></i> Book Ride';
        bookBtn.disabled = false;
    }
}

// Validate Promo Code
async function validatePromoCode(code, rideAmount) {
    try {
        const promoDoc = await db.collection('promoCodes').doc(code.toUpperCase()).get();
        
        if (!promoDoc.exists) {
            return { valid: false, message: 'Invalid promo code' };
        }
        
        const promoData = promoDoc.data();
        const now = new Date();
        const expiryDate = promoData.expiry.toDate();
        
        // Check expiry
        if (now > expiryDate) {
            return { valid: false, message: 'Promo code expired' };
        }
        
        // Check minimum amount
        if (promoData.minAmount && rideAmount < promoData.minAmount) {
            return { valid: false, message: `Minimum ride amount ₹${promoData.minAmount} required` };
        }
        
        // Check usage limit
        const userRides = await db.collection('rides')
            .where('userId', '==', auth.currentUser.uid)
            .where('promoCode', '==', code.toUpperCase())
            .get();
        
        if (userRides.size >= promoData.usageLimit) {
            return { valid: false, message: 'Promo code usage limit reached' };
        }
        
        // Calculate discount
        let discount = (rideAmount * promoData.discount) / 100;
        if (promoData.maxDiscount && discount > promoData.maxDiscount) {
            discount = promoData.maxDiscount;
        }
        
        return {
            valid: true,
            discount: Math.round(discount),
            promoData: promoData
        };
        
    } catch (error) {
        console.error('Error validating promo code:', error);
        return { valid: false, message: 'Error validating promo code' };
    }
}

// Apply Promo Code
async function applyPromoCode() {
    const promoCode = document.getElementById('promoCode').value;
    const estimatedFare = parseInt(document.getElementById('estimatedFare').textContent.replace('₹', ''));
    
    if (!promoCode || !estimatedFare) {
        showNotification('Please enter a promo code and calculate fare first', 'error');
        return;
    }
    
    try {
        const result = await validatePromoCode(promoCode, estimatedFare);
        
        if (result.valid) {
            const finalFare = estimatedFare - result.discount;
            document.getElementById('estimatedFare').textContent = `₹${finalFare}`;
            showNotification(`Promo code applied! Discount: ₹${result.discount}`, 'success');
        } else {
            showNotification(result.message, 'error');
        }
    } catch (error) {
        console.error('Error applying promo:', error);
        showNotification('Error applying promo code', 'error');
    }
}

// Check for Active Ride
async function checkActiveRide() {
    try {
        const userDoc = await db.collection('users').doc(auth.currentUser.uid).get();
        const currentRideId = userDoc.data().currentRide;
        
        if (currentRideId) {
            const rideDoc = await db.collection('rides').doc(currentRideId).get();
            if (rideDoc.exists && rideDoc.data().status !== 'completed' && rideDoc.data().status !== 'cancelled') {
                listenToRide(currentRideId);
            } else {
                // Clear current ride if completed or cancelled
                await db.collection('users').doc(auth.currentUser.uid).update({
                    currentRide: null
                });
            }
        }
    } catch (error) {
        console.error('Error checking active ride:', error);
    }
}

// Listen to Ride Updates
function listenToRide(rideId) {
    // Clear previous listener
    if (rideListener) {
        rideListener();
    }
    
    // Clear previous chat listener
    if (chatListener) {
        chatListener();
    }
    
    // Listen for ride updates
    rideListener = db.collection('rides').doc(rideId)
        .onSnapshot(async (doc) => {
            if (doc.exists) {
                currentRide = { id: doc.id, ...doc.data() };
                updateRideUI(currentRide);
                
                // Listen to chat if ride is accepted
                if (currentRide.status === 'accepted' || currentRide.status === 'started') {
                    listenToChat(rideId);
                }
            }
        }, (error) => {
            console.error('Error listening to ride:', error);
        });
}

// Update Ride UI
function updateRideUI(ride) {
    const activeRideSection = document.getElementById('activeRideSection');
    activeRideSection.style.display = 'block';
    
    // Update status indicators
    document.querySelectorAll('.status-dot').forEach(dot => dot.classList.remove('active', 'completed'));
    
    switch (ride.status) {
        case 'requested':
            document.getElementById('statusRequested').classList.add('active');
            break;
        case 'accepted':
            document.getElementById('statusRequested').classList.add('completed');
            document.getElementById('statusAccepted').classList.add('active');
            loadDriverInfo(ride.driverId);
            break;
        case 'started':
            document.getElementById('statusRequested').classList.add('completed');
            document.getElementById('statusAccepted').classList.add('completed');
            document.getElementById('statusStarted').classList.add('active');
            break;
        case 'completed':
            document.querySelectorAll('.status-dot').forEach(dot => dot.classList.add('completed'));
            break;
    }
    
    // Update ride info
    document.getElementById('currentFare').textContent = `₹${ride.fare}`;
    
    // Update action buttons
    const cancelBtn = document.getElementById('cancelRideBtn');
    const chatBox = document.getElementById('chatBox');
    
    if (ride.status === 'requested') {
        cancelBtn.textContent = 'Cancel Ride';
        cancelBtn.disabled = false;
        chatBox.style.display = 'none';
    } else if (ride.status === 'accepted' || ride.status === 'started') {
        cancelBtn.textContent = 'Cancel Ride';
        cancelBtn.disabled = false;
        chatBox.style.display = 'block';
    } else {
        cancelBtn.disabled = true;
        chatBox.style.display = 'none';
    }
}

// Load Driver Info
async function loadDriverInfo(driverId) {
    if (!driverId) return;
    
    try {
        const driverDoc = await db.collection('users').doc(driverId).get();
        const driverData = driverDoc.data();
        
        document.getElementById('driverName').textContent = driverData.name;
        document.getElementById('vehicleDetails').textContent = 
            `${driverData.vehicleDetails?.type || 'Car'} - ${driverData.vehicleDetails?.number || 'NA'}`;
        
        // Calculate ETA (simulated)
        const eta = Math.floor(Math.random() * 20) + 5;
        document.getElementById('eta').textContent = `${eta} minutes`;
        
    } catch (error) {
        console.error('Error loading driver info:', error);
    }
}

// Listen to Chat Messages
function listenToChat(rideId) {
    chatListener = db.collection('rides').doc(rideId)
        .collection('messages')
        .orderBy('timestamp', 'asc')
        .onSnapshot((snapshot) => {
            const chatMessages = document.getElementById('chatMessages');
            chatMessages.innerHTML = '';
            
            snapshot.forEach((doc) => {
                const message = doc.data();
                addMessageToChat(message);
            });
            
            // Scroll to bottom
            chatMessages.scrollTop = chatMessages.scrollHeight;
        });
}

// Add Message to Chat
function addMessageToChat(message) {
    const chatMessages = document.getElementById('chatMessages');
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

// Send Chat Message
async function sendChatMessage() {
    const chatInput = document.getElementById('chatInput');
    const message = chatInput.value.trim();
    
    if (!message || !currentRide) return;
    
    try {
        await db.collection('rides').doc(currentRide.id)
            .collection('messages')
            .add({
                text: message,
                senderId: auth.currentUser.uid,
                senderName: auth.currentUser.displayName || 'User',
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
        
        chatInput.value = '';
        
    } catch (error) {
        console.error('Error sending message:', error);
        showNotification('Error sending message', 'error');
    }
}

// Send SOS Alert
async function sendSOSAlert() {
    if (!currentRide) {
        showNotification('No active ride to send SOS', 'error');
        return;
    }
    
    try {
        await db.collection('sosAlerts').add({
            rideId: currentRide.id,
            userId: auth.currentUser.uid,
            driverId: currentRide.driverId,
            location: currentRide.pickup,
            status: 'active',
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        showNotification('SOS alert sent to authorities!', 'success');
        
    } catch (error) {
        console.error('Error sending SOS:', error);
        showNotification('Error sending SOS alert', 'error');
    }
}

// Share Ride
function shareRide() {
    if (!currentRide) {
        showNotification('No active ride to share', 'error');
        return;
    }
    
    const shareData = {
        title: 'My Ride Details',
        text: `I'm traveling from ${currentRide.pickup} to ${currentRide.drop}. Track my ride here:`,
        url: window.location.href
    };
    
    if (navigator.share) {
        navigator.share(shareData)
            .then(() => showNotification('Ride shared successfully!', 'success'))
            .catch((error) => console.error('Error sharing:', error));
    } else {
        // Fallback: Copy to clipboard
        navigator.clipboard.writeText(shareData.text + ' ' + shareData.url)
            .then(() => showNotification('Ride details copied to clipboard!', 'success'));
    }
}

// Cancel Ride
async function cancelRide() {
    if (!currentRide) return;
    
    if (!confirm('Are you sure you want to cancel this ride?')) {
        return;
    }
    
    try {
        await db.collection('rides').doc(currentRide.id).update({
            status: 'cancelled',
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        await db.collection('users').doc(auth.currentUser.uid).update({
            currentRide: null
        });
        
        showNotification('Ride cancelled successfully', 'success');
        
        // Clear listeners
        if (rideListener) rideListener();
        if (chatListener) chatListener();
        
        // Hide active ride section
        document.getElementById('activeRideSection').style.display = 'none';
        
    } catch (error) {
        console.error('Error cancelling ride:', error);
        showNotification('Error cancelling ride', 'error');
    }
}

// Open Schedule Modal
function openScheduleModal() {
    const modal = document.getElementById('scheduleModal');
    if (modal) {
        modal.style.display = 'flex';
        
        // Set minimum date to today
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('scheduleDate').min = today;
        
        // Set default time to next hour
        const nextHour = new Date();
        nextHour.setHours(nextHour.getHours() + 1);
        document.getElementById('scheduleTime').value = 
            nextHour.toTimeString().slice(0, 5);
    }
}

// Close Schedule Modal
function closeScheduleModal() {
    const modal = document.getElementById('scheduleModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Confirm Schedule Ride
async function confirmScheduleRide() {
    const date = document.getElementById('scheduleDate').value;
    const time = document.getElementById('scheduleTime').value;
    const pickup = document.getElementById('pickupLocation').value;
    const drop = document.getElementById('dropLocation').value;
    
    if (!date || !time || !pickup || !drop) {
        showNotification('Please fill all fields', 'error');
        return;
    }
    
    try {
        const scheduledTime = new Date(`${date}T${time}`);
        
        // Calculate distance and fare
        const distance = await getDistance(pickup, drop);
        const distanceKm = distance / 1000;
        const baseFare = 50;
        const distanceFare = distanceKm * selectedCabPrice;
        const totalFare = Math.round(baseFare + distanceFare);
        
        // Create scheduled ride
        const scheduledRideData = {
            userId: auth.currentUser.uid,
            pickup: pickup,
            drop: drop,
            distance: distanceKm.toFixed(1),
            fare: totalFare,
            cabType: selectedCabType,
            scheduledTime: firebase.firestore.Timestamp.fromDate(scheduledTime),
            status: 'scheduled',
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        await db.collection('scheduledRides').add(scheduledRideData);
        
        closeScheduleModal();
        showNotification('Ride scheduled successfully!', 'success');
        
        // Clear form
        document.getElementById('pickupLocation').value = '';
        document.getElementById('dropLocation').value = '';
        document.getElementById('rideDetails').style.display = 'none';
        
    } catch (error) {
        console.error('Error scheduling ride:', error);
        showNotification('Error scheduling ride', 'error');
    }
}

// Load Ride History
async function loadRideHistory() {
    try {
        const ridesRef = db.collection('rides')
            .where('userId', '==', auth.currentUser.uid)
            .orderBy('createdAt', 'desc')
            .limit(10);
        
        const snapshot = await ridesRef.get();
        const ridesList = document.getElementById('ridesList');
        ridesList.innerHTML = '';
        
        if (snapshot.empty) {
            ridesList.innerHTML = '<p>No ride history found.</p>';
            return;
        }
        
        snapshot.forEach((doc) => {
            const ride = { id: doc.id, ...doc.data() };
            const rideCard = createRideCard(ride);
            ridesList.appendChild(rideCard);
        });
        
    } catch (error) {
        console.error('Error loading ride history:', error);
        showNotification('Error loading ride history', 'error');
    }
}

// Create Ride Card for History
function createRideCard(ride) {
    const card = document.createElement('div');
    card.className = 'ride-card';
    
    const date = ride.createdAt?.toDate().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    }) || 'Date not available';
    
    const statusClass = ride.status || 'completed';
    
    card.innerHTML = `
        <div class="ride-header">
            <div>
                <h4>${ride.cabType?.toUpperCase()} • ${ride.distance} km</h4>
                <p>${date}</p>
                <p><strong>From:</strong> ${ride.pickup}</p>
                <p><strong>To:</strong> ${ride.drop}</p>
            </div>
            <div>
                <span class="ride-status-badge ${statusClass}">${ride.status}</span>
                <h3 style="margin-top: 10px;">₹${ride.fare}</h3>
            </div>
        </div>
    `;
    
    return card;
}

// Show Wallet Modal
function showWalletModal() {
    // This would show a modal with wallet transactions
    showNotification('Wallet feature coming soon!', 'info');
}

// Setup Notification Listener
function setupNotificationListener() {
    // Listen for new ride requests (for demo purposes)
    db.collection('rides')
        .where('userId', '==', auth.currentUser.uid)
        .where('status', '==', 'accepted')
        .onSnapshot((snapshot) => {
            snapshot.docChanges().forEach((change) => {
                if (change.type === 'added') {
                    const ride = change.doc.data();
                    showNotification('Driver accepted your ride!', 'success');
                }
            });
        });
}

// Debounce function for input events
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Initialize when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        if (currentUser && userRole === 'user') {
            initializeUserApp();
        }
    });
} else {
    if (currentUser && userRole === 'user') {
        initializeUserApp();
    }
}