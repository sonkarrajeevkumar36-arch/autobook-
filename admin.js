// Admin Panel Functions

// Global Variables
let usersListener = null;
let ridesListener = null;
let sosListener = null;
let promosListener = null;

// Initialize Admin App
function initializeAdminApp() {
    console.log('Initializing admin app...');
    
    // Initialize UI elements
    updateAdminInfo();
    loadAdminStats();
    setupEventListeners();
    
    // Load data
    loadUsers();
    loadActiveRides();
    loadSOSAlerts();
    loadPromoCodes();
    
    // Setup real-time listeners
    setupRealtimeListeners();
}

// Update Admin Info
function updateAdminInfo() {
    const user = auth.currentUser;
    if (user) {
        const userNameElement = document.getElementById('userName');
        const userAvatar = document.getElementById('userAvatar');
        
        db.collection('users').doc(user.uid).get().then(doc => {
            if (doc.exists) {
                const userData = doc.data();
                userNameElement.textContent = userData.name;
                userAvatar.textContent = userData.name.charAt(0).toUpperCase();
                
                // Update avatar background
                const colors = ['#00b894', '#0984e3', '#6c5ce7', '#e17055', '#fdcb6e'];
                const colorIndex = userData.name.length % colors.length;
                userAvatar.style.backgroundColor = colors[colorIndex];
            }
        });
    }
}

// Load Admin Stats
async function loadAdminStats() {
    try {
        // Get total users
        const usersSnapshot = await db.collection('users').get();
        document.getElementById('totalUsers').textContent = usersSnapshot.size;
        
        // Get total drivers
        const driversSnapshot = await db.collection('users')
            .where('role', '==', 'driver')
            .get();
        document.getElementById('totalDrivers').textContent = driversSnapshot.size;
        
        // Get total completed rides
        const ridesSnapshot = await db.collection('rides')
            .where('status', '==', 'completed')
            .get();
        document.getElementById('totalRides').textContent = ridesSnapshot.size;
        
        // Calculate total revenue (20% commission on all completed rides)
        let totalRevenue = 0;
        ridesSnapshot.forEach(doc => {
            const ride = doc.data();
            totalRevenue += ride.fare * 0.2; // 20% platform commission
        });
        document.getElementById('totalRevenue').textContent = `₹${Math.round(totalRevenue)}`;
        
    } catch (error) {
        console.error('Error loading admin stats:', error);
    }
}

// Setup Event Listeners
function setupEventListeners() {
    // User search
    const userSearch = document.getElementById('userSearch');
    if (userSearch) {
        userSearch.addEventListener('input', debounce(searchUsers, 300));
    }
    
    // Add promo button
    const addPromoBtn = document.getElementById('addPromoBtn');
    if (addPromoBtn) {
        addPromoBtn.addEventListener('click', openPromoModal);
    }
    
    // Save promo button
    const savePromoBtn = document.getElementById('savePromoBtn');
    if (savePromoBtn) {
        savePromoBtn.addEventListener('click', savePromoCode);
    }
    
    // Save settings button
    const saveSettingsBtn = document.getElementById('saveSettingsBtn');
    if (saveSettingsBtn) {
        saveSettingsBtn.addEventListener('click', savePlatformSettings);
    }
    
    // Analytics period change
    const analyticsPeriod = document.getElementById('analyticsPeriod');
    if (analyticsPeriod) {
        analyticsPeriod.addEventListener('change', loadAnalytics);
    }
    
    // Close modal buttons
    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', closePromoModal);
    });
    
    // Close modal on background click
    const modal = document.getElementById('promoModal');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closePromoModal();
            }
        });
    }
}

// Setup Realtime Listeners
function setupRealtimeListeners() {
    // Listen for new users
    usersListener = db.collection('users')
        .orderBy('createdAt', 'desc')
        .limit(50)
        .onSnapshot((snapshot) => {
            loadUsers();
            loadAdminStats();
        });
    
    // Listen for new rides
    ridesListener = db.collection('rides')
        .where('status', 'in', ['requested', 'accepted', 'started'])
        .onSnapshot((snapshot) => {
            loadActiveRides();
            loadAdminStats();
        });
    
    // Listen for SOS alerts
    sosListener = db.collection('sosAlerts')
        .where('status', '==', 'active')
        .onSnapshot((snapshot) => {
            loadSOSAlerts();
        });
    
    // Listen for promo code changes
    promosListener = db.collection('promoCodes')
        .onSnapshot((snapshot) => {
            loadPromoCodes();
        });
}

// Load Users
async function loadUsers(searchTerm = '') {
    try {
        let query = db.collection('users').orderBy('createdAt', 'desc');
        
        // Apply search filter if any
        if (searchTerm) {
            // Note: Firestore doesn't support native text search
            // In production, use Algolia or similar for full-text search
            const usersSnapshot = await query.get();
            displayUsers(usersSnapshot, searchTerm);
            return;
        }
        
        const snapshot = await query.limit(50).get();
        displayUsers(snapshot);
        
    } catch (error) {
        console.error('Error loading users:', error);
        showNotification('Error loading users', 'error');
    }
}

// Display Users
function displayUsers(snapshot, searchTerm = '') {
    const usersList = document.getElementById('usersList');
    usersList.innerHTML = '';
    
    if (snapshot.empty) {
        usersList.innerHTML = '<p>No users found.</p>';
        return;
    }
    
    let hasResults = false;
    
    snapshot.forEach((doc) => {
        const user = { id: doc.id, ...doc.data() };
        
        // Apply client-side search filter
        if (searchTerm) {
            const searchLower = searchTerm.toLowerCase();
            const nameMatch = user.name?.toLowerCase().includes(searchLower);
            const emailMatch = user.email?.toLowerCase().includes(searchLower);
            const roleMatch = user.role?.toLowerCase().includes(searchLower);
            
            if (!nameMatch && !emailMatch && !roleMatch) {
                return;
            }
        }
        
        hasResults = true;
        const userCard = createUserCard(user);
        usersList.appendChild(userCard);
    });
    
    if (!hasResults && searchTerm) {
        usersList.innerHTML = '<p>No users match your search.</p>';
    }
}

// Create User Card
function createUserCard(user) {
    const card = document.createElement('div');
    card.className = 'ride-card';
    
    const date = user.createdAt?.toDate().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    }) || 'Date not available';
    
    const roleColor = user.role === 'admin' ? 'var(--primary-color)' :
                     user.role === 'driver' ? 'var(--secondary-color)' :
                     'var(--gray-color)';
    
    card.innerHTML = `
        <div class="ride-header">
            <div>
                <h4>${user.name}</h4>
                <p>${user.email}</p>
                <p><small>Joined: ${date}</small></p>
            </div>
            <div>
                <span class="ride-status-badge" style="background-color: ${roleColor}; color: white;">
                    ${user.role}
                </span>
                ${user.role === 'user' ? `
                    <p style="margin-top: 5px;">
                        <small>Wallet: ₹${user.walletBalance || 0}</small>
                    </p>
                ` : ''}
                ${user.role === 'driver' ? `
                    <p style="margin-top: 5px;">
                        <small>Earnings: ₹${user.totalEarnings || 0}</small>
                    </p>
                ` : ''}
            </div>
        </div>
        <div class="action-buttons" style="margin-top: 10px;">
            <button class="btn btn-secondary btn-sm edit-user" data-user-id="${user.id}">
                <i class="fas fa-edit"></i> Edit
            </button>
            ${user.role !== 'admin' ? `
                <button class="btn btn-danger btn-sm delete-user" data-user-id="${user.id}">
                    <i class="fas fa-trash"></i> Delete
                </button>
            ` : ''}
        </div>
    `;
    
    // Add event listeners
    card.querySelector('.edit-user').addEventListener('click', () => editUser(user.id));
    const deleteBtn = card.querySelector('.delete-user');
    if (deleteBtn) {
        deleteBtn.addEventListener('click', () => deleteUser(user.id));
    }
    
    return card;
}

// Search Users
function searchUsers() {
    const searchTerm = document.getElementById('userSearch').value;
    loadUsers(searchTerm);
}

// Edit User
async function editUser(userId) {
    try {
        const userDoc = await db.collection('users').doc(userId).get();
        if (!userDoc.exists) {
            showNotification('User not found', 'error');
            return;
        }
        
        const userData = userDoc.data();
        const newRole = prompt('Enter new role (user/driver/admin):', userData.role);
        
        if (newRole && ['user', 'driver', 'admin'].includes(newRole)) {
            await db.collection('users').doc(userId).update({
                role: newRole
            });
            showNotification('User role updated', 'success');
        }
        
    } catch (error) {
        console.error('Error editing user:', error);
        showNotification('Error editing user', 'error');
    }
}

// Delete User
async function deleteUser(userId) {
    if (!confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
        return;
    }
    
    try {
        // Check if user is admin
        const userDoc = await db.collection('users').doc(userId).get();
        if (userDoc.data().role === 'admin') {
            showNotification('Cannot delete admin users', 'error');
            return;
        }
        
        // Delete user from Firebase Auth (requires admin SDK - can't do from client)
        // We'll just delete the Firestore document
        await db.collection('users').doc(userId).delete();
        
        // If user is a driver, delete from drivers collection
        if (userDoc.data().role === 'driver') {
            await db.collection('drivers').doc(userId).delete();
        }
        
        showNotification('User deleted', 'success');
        
    } catch (error) {
        console.error('Error deleting user:', error);
        showNotification('Error deleting user', 'error');
    }
}

// Load Active Rides
async function loadActiveRides() {
    try {
        const snapshot = await db.collection('rides')
            .where('status', 'in', ['requested', 'accepted', 'started'])
            .orderBy('createdAt', 'desc')
            .get();
        
        const activeRidesList = document.getElementById('activeRidesList');
        activeRidesList.innerHTML = '';
        
        if (snapshot.empty) {
            activeRidesList.innerHTML = '<p>No active rides.</p>';
            return;
        }
        
        snapshot.forEach(async (doc) => {
            const ride = { id: doc.id, ...doc.data() };
            
            // Get user and driver names
            const [userDoc, driverDoc] = await Promise.all([
                db.collection('users').doc(ride.userId).get(),
                ride.driverId ? db.collection('users').doc(ride.driverId).get() : Promise.resolve(null)
            ]);
            
            const userName = userDoc.exists ? userDoc.data().name : 'Unknown';
            const driverName = driverDoc?.exists ? driverDoc.data().name : 'Not assigned';
            
            const rideCard = createActiveRideCard(ride, userName, driverName);
            activeRidesList.appendChild(rideCard);
        });
        
    } catch (error) {
        console.error('Error loading active rides:', error);
    }
}

// Create Active Ride Card
function createActiveRideCard(ride, userName, driverName) {
    const card = document.createElement('div');
    card.className = 'ride-card';
    
    const time = ride.createdAt?.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) || '--:--';
    
    const statusColors = {
        requested: '#ffeaa7',
        accepted: '#74b9ff',
        started: '#a29bfe',
        completed: '#00b894',
        cancelled: '#d63031'
    };
    
    card.innerHTML = `
        <div class="ride-header">
            <div>
                <h4>${ride.cabType?.toUpperCase()} • ${ride.distance} km • ₹${ride.fare}</h4>
                <p><strong>From:</strong> ${ride.pickup}</p>
                <p><strong>To:</strong> ${ride.drop}</p>
                <p><strong>User:</strong> ${userName}</p>
                <p><strong>Driver:</strong> ${driverName}</p>
            </div>
            <div>
                <span class="ride-status-badge" style="background-color: ${statusColors[ride.status] || '#636e72'};">
                    ${ride.status}
                </span>
                <p style="margin-top: 5px;"><small>${time}</small></p>
            </div>
        </div>
        <div class="action-buttons" style="margin-top: 10px;">
            <button class="btn btn-secondary btn-sm view-ride" data-ride-id="${ride.id}">
                <i class="fas fa-eye"></i> View Details
            </button>
            ${ride.status === 'requested' ? `
                <button class="btn btn-danger btn-sm cancel-ride" data-ride-id="${ride.id}">
                    <i class="fas fa-times"></i> Cancel
                </button>
            ` : ''}
        </div>
    `;
    
    // Add event listeners
    card.querySelector('.view-ride').addEventListener('click', () => viewRideDetails(ride.id));
    const cancelBtn = card.querySelector('.cancel-ride');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', () => cancelRideAdmin(ride.id));
    }
    
    return card;
}

// View Ride Details
async function viewRideDetails(rideId) {
    try {
        const rideDoc = await db.collection('rides').doc(rideId).get();
        if (rideDoc.exists) {
            const ride = rideDoc.data();
            const details = `
                Ride ID: ${rideId}
                Status: ${ride.status}
                Fare: ₹${ride.fare}
                Distance: ${ride.distance} km
                Pickup: ${ride.pickup}
                Drop: ${ride.drop}
                Payment Method: ${ride.paymentMethod}
                Created: ${ride.createdAt?.toDate().toLocaleString()}
            `;
            alert(details);
        }
    } catch (error) {
        console.error('Error viewing ride details:', error);
    }
}

// Cancel Ride (Admin)
async function cancelRideAdmin(rideId) {
    if (!confirm('Are you sure you want to cancel this ride?')) {
        return;
    }
    
    try {
        await db.collection('rides').doc(rideId).update({
            status: 'cancelled',
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        showNotification('Ride cancelled by admin', 'success');
        
    } catch (error) {
        console.error('Error cancelling ride:', error);
        showNotification('Error cancelling ride', 'error');
    }
}

// Load SOS Alerts
async function loadSOSAlerts() {
    try {
        const snapshot = await db.collection('sosAlerts')
            .where('status', '==', 'active')
            .orderBy('createdAt', 'desc')
            .get();
        
        const sosAlertsList = document.getElementById('sosAlertsList');
        sosAlertsList.innerHTML = '';
        
        if (snapshot.empty) {
            sosAlertsList.innerHTML = '<p>No active SOS alerts.</p>';
            return;
        }
        
        snapshot.forEach(async (doc) => {
            const alert = { id: doc.id, ...doc.data() };
            
            // Get user name
            const userDoc = await db.collection('users').doc(alert.userId).get();
            const userName = userDoc.exists ? userDoc.data().name : 'Unknown';
            
            const alertCard = createSOSAlertCard(alert, userName);
            sosAlertsList.appendChild(alertCard);
        });
        
    } catch (error) {
        console.error('Error loading SOS alerts:', error);
    }
}

// Create SOS Alert Card
function createSOSAlertCard(alert, userName) {
    const card = document.createElement('div');
    card.className = 'ride-card';
    card.style.borderLeft = '4px solid var(--danger-color)';
    
    const time = alert.createdAt?.toDate().toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit',
        second: '2-digit'
    }) || '--:--:--';
    
    card.innerHTML = `
        <div class="ride-header">
            <div>
                <h4><i class="fas fa-exclamation-triangle" style="color: var(--danger-color);"></i> SOS Alert</h4>
                <p><strong>User:</strong> ${userName}</p>
                <p><strong>Location:</strong> ${alert.location}</p>
                <p><strong>Time:</strong> ${time}</p>
                ${alert.rideId ? `<p><strong>Ride ID:</strong> ${alert.rideId}</p>` : ''}
            </div>
            <div>
                <span class="ride-status-badge" style="background-color: var(--danger-color);">
                    URGENT
                </span>
            </div>
        </div>
        <div class="action-buttons" style="margin-top: 10px;">
            <button class="btn btn-secondary btn-sm resolve-sos" data-alert-id="${alert.id}">
                <i class="fas fa-check"></i> Mark as Resolved
            </button>
            <button class="btn btn-danger btn-sm call-emergency" data-alert-id="${alert.id}">
                <i class="fas fa-phone"></i> Call Emergency
            </button>
        </div>
    `;
    
    // Add event listeners
    card.querySelector('.resolve-sos').addEventListener('click', () => resolveSOSAlert(alert.id));
    card.querySelector('.call-emergency').addEventListener('click', () => callEmergency(alert));
    
    return card;
}

// Resolve SOS Alert
async function resolveSOSAlert(alertId) {
    try {
        await db.collection('sosAlerts').doc(alertId).update({
            status: 'resolved',
            resolvedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        showNotification('SOS alert marked as resolved', 'success');
        
    } catch (error) {
        console.error('Error resolving SOS alert:', error);
        showNotification('Error resolving alert', 'error');
    }
}

// Call Emergency (Simulated)
function callEmergency(alert) {
    const phoneNumber = '100'; // Emergency number in India
    alert(`Calling emergency services: ${phoneNumber}\n\nAlert Details:\nLocation: ${alert.location}\nRide ID: ${alert.rideId || 'N/A'}`);
    
    // In a real app, this would initiate a phone call
    showNotification('Emergency services notified', 'success');
}

// Load Promo Codes
async function loadPromoCodes() {
    try {
        const snapshot = await db.collection('promoCodes')
            .orderBy('expiry', 'desc')
            .get();
        
        const promoCodesList = document.getElementById('promoCodesList');
        promoCodesList.innerHTML = '';
        
        if (snapshot.empty) {
            promoCodesList.innerHTML = '<p>No promo codes created yet.</p>';
            return;
        }
        
        snapshot.forEach((doc) => {
            const promo = { id: doc.id, ...doc.data() };
            const promoCard = createPromoCodeCard(promo);
            promoCodesList.appendChild(promoCard);
        });
        
    } catch (error) {
        console.error('Error loading promo codes:', error);
    }
}

// Create Promo Code Card
function createPromoCodeCard(promo) {
    const card = document.createElement('div');
    card.className = 'ride-card';
    
    const expiry = promo.expiry?.toDate().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    }) || 'No expiry';
    
    const now = new Date();
    const isExpired = promo.expiry && now > promo.expiry.toDate();
    
    card.innerHTML = `
        <div class="ride-header">
            <div>
                <h4 style="color: var(--primary-color);">${promo.id}</h4>
                <p><strong>Discount:</strong> ${promo.discount}%</p>
                <p><strong>Max Discount:</strong> ₹${promo.maxDiscount || 'No limit'}</p>
                <p><strong>Min Amount:</strong> ₹${promo.minAmount || 'No minimum'}</p>
                <p><strong>Usage Limit:</strong> ${promo.usageLimit} per user</p>
            </div>
            <div>
                <span class="ride-status-badge ${isExpired ? 'cancelled' : 'completed'}">
                    ${isExpired ? 'EXPIRED' : 'ACTIVE'}
                </span>
                <p style="margin-top: 5px;"><small>Expires: ${expiry}</small></p>
            </div>
        </div>
        <div class="action-buttons" style="margin-top: 10px;">
            <button class="btn btn-danger btn-sm delete-promo" data-promo-id="${promo.id}">
                <i class="fas fa-trash"></i> Delete
            </button>
        </div>
    `;
    
    // Add event listener
    card.querySelector('.delete-promo').addEventListener('click', () => deletePromoCode(promo.id));
    
    return card;
}

// Open Promo Modal
function openPromoModal() {
    const modal = document.getElementById('promoModal');
    if (modal) {
        modal.style.display = 'flex';
        
        // Set minimum date to today
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('promoExpiry').min = today;
        
        // Set default expiry to 30 days from now
        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + 30);
        document.getElementById('promoExpiry').value = futureDate.toISOString().split('T')[0];
    }
}

// Close Promo Modal
function closePromoModal() {
    const modal = document.getElementById('promoModal');
    if (modal) {
        modal.style.display = 'none';
        
        // Reset form
        document.getElementById('newPromoCode').value = '';
        document.getElementById('promoDiscount').value = '';
        document.getElementById('promoMaxDiscount').value = '';
        document.getElementById('promoMinAmount').value = '';
        document.getElementById('promoUsageLimit').value = '1';
    }
}

// Save Promo Code
async function savePromoCode() {
    const code = document.getElementById('newPromoCode').value.trim().toUpperCase();
    const discount = parseInt(document.getElementById('promoDiscount').value);
    const maxDiscount = document.getElementById('promoMaxDiscount').value;
    const minAmount = document.getElementById('promoMinAmount').value;
    const expiry = document.getElementById('promoExpiry').value;
    const usageLimit = parseInt(document.getElementById('promoUsageLimit').value);
    
    if (!code || !discount || !expiry) {
        showNotification('Please fill all required fields', 'error');
        return;
    }
    
    if (discount < 1 || discount > 100) {
        showNotification('Discount must be between 1% and 100%', 'error');
        return;
    }
    
    try {
        const promoData = {
            discount: discount,
            maxDiscount: maxDiscount ? parseInt(maxDiscount) : null,
            minAmount: minAmount ? parseInt(minAmount) : null,
            expiry: firebase.firestore.Timestamp.fromDate(new Date(expiry)),
            usageLimit: usageLimit || 1,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            createdBy: auth.currentUser.uid
        };
        
        await db.collection('promoCodes').doc(code).set(promoData);
        
        closePromoModal();
        showNotification('Promo code created successfully!', 'success');
        
    } catch (error) {
        console.error('Error saving promo code:', error);
        showNotification('Error saving promo code', 'error');
    }
}

// Delete Promo Code
async function deletePromoCode(promoId) {
    if (!confirm('Are you sure you want to delete this promo code?')) {
        return;
    }
    
    try {
        await db.collection('promoCodes').doc(promoId).delete();
        showNotification('Promo code deleted', 'success');
    } catch (error) {
        console.error('Error deleting promo code:', error);
        showNotification('Error deleting promo code', 'error');
    }
}

// Save Platform Settings
async function savePlatformSettings() {
    const baseFare = parseInt(document.getElementById('baseFare').value);
    const perKmRate = parseInt(document.getElementById('perKmRate').value);
    const perMinRate = parseInt(document.getElementById('perMinRate').value);
    const commission = parseInt(document.getElementById('platformCommission').value);
    
    if (!baseFare || !perKmRate || !perMinRate || !commission) {
        showNotification('Please fill all fields', 'error');
        return;
    }
    
    if (commission < 0 || commission > 100) {
        showNotification('Commission must be between 0% and 100%', 'error');
        return;
    }
    
    try {
        await db.collection('platformSettings').doc('pricing').set({
            baseFare: baseFare,
            perKmRate: perKmRate,
            perMinRate: perMinRate,
            platformCommission: commission,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedBy: auth.currentUser.uid
        }, { merge: true });
        
        showNotification('Platform settings saved!', 'success');
        
    } catch (error) {
        console.error('Error saving platform settings:', error);
        showNotification('Error saving settings', 'error');
    }
}

// Load Analytics
async function loadAnalytics() {
    const period = document.getElementById('analyticsPeriod').value;
    const now = new Date();
    let startDate;
    
    switch (period) {
        case 'today':
            startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            break;
        case 'week':
            startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
            break;
        case 'month':
            startDate = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
            break;
        case 'year':
            startDate = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
            break;
        default:
            startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
    }
    
    try {
        const snapshot = await db.collection('rides')
            .where('createdAt', '>=', firebase.firestore.Timestamp.fromDate(startDate))
            .where('status', '==', 'completed')
            .get();
        
        // Group rides by date
        const ridesByDate = {};
        let totalRevenue = 0;
        let totalRides = 0;
        
        snapshot.forEach(doc => {
            const ride = doc.data();
            const date = ride.createdAt.toDate().toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short'
            });
            
            if (!ridesByDate[date]) {
                ridesByDate[date] = { count: 0, revenue: 0 };
            }
            
            ridesByDate[date].count++;
            ridesByDate[date].revenue += ride.fare * 0.2; // 20% commission
            totalRides++;
            totalRevenue += ride.fare * 0.2;
        });
        
        // Display analytics
        const analyticsChart = document.getElementById('analyticsChart');
        const dates = Object.keys(ridesByDate);
        const counts = dates.map(date => ridesByDate[date].count);
        const revenues = dates.map(date => Math.round(ridesByDate[date].revenue));
        
        analyticsChart.innerHTML = `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
                <div>
                    <h4>Total Rides: ${totalRides}</h4>
                    <p>Revenue: ₹${Math.round(totalRevenue)}</p>
                </div>
                <div>
                    <h4>Rides by Date</h4>
                    <div style="margin-top: 10px;">
                        ${dates.map((date, i) => `
                            <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                                <span>${date}</span>
                                <span>${counts[i]} rides (₹${revenues[i]})</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
        
    } catch (error) {
        console.error('Error loading analytics:', error);
        document.getElementById('analyticsChart').innerHTML = 
            '<p>Error loading analytics data.</p>';
    }
}

// Debounce function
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
        if (currentUser && userRole === 'admin') {
            initializeAdminApp();
        }
    });
} else {
    if (currentUser && userRole === 'admin') {
        initializeAdminApp();
    }
}