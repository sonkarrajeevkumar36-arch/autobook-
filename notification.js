// Notification System

// Global Variables
let notificationListener = null;
let fcmToken = null;

// Initialize Notifications
async function initializeNotifications() {
    console.log('Initializing notifications...');
    
    // Request notification permission
    await requestNotificationPermission();
    
    // Initialize FCM
    await initializeFCM();
    
    // Listen for notifications
    setupNotificationListener();
}

// Request Notification Permission
async function requestNotificationPermission() {
    if (!('Notification' in window)) {
        console.log('This browser does not support notifications');
        return;
    }
    
    if (Notification.permission === 'default') {
        const permission = await Notification.requestPermission();
        
        if (permission === 'granted') {
            console.log('Notification permission granted');
            showNotification('Notifications enabled!', 'success');
        }
    }
}

// Initialize Firebase Cloud Messaging
async function initializeFCM() {
    try {
        // Check if messaging is supported
        if (!firebase.messaging.isSupported()) {
            console.log('FCM not supported in this browser');
            return;
        }
        
        const messaging = firebase.messaging();
        
        // Get FCM token
        fcmToken = await messaging.getToken({
            vapidKey: 'YOUR_VAPID_KEY_HERE' // Replace with your VAPID key
        });
        
        if (fcmToken) {
            console.log('FCM token:', fcmToken);
            await saveFCMToken(fcmToken);
        } else {
            console.log('No registration token available.');
        }
        
        // Handle token refresh
        messaging.onTokenRefresh(async () => {
            try {
                fcmToken = await messaging.getToken();
                await saveFCMToken(fcmToken);
                console.log('FCM token refreshed:', fcmToken);
            } catch (error) {
                console.error('Unable to refresh token:', error);
            }
        });
        
        // Handle incoming messages
        messaging.onMessage((payload) => {
            console.log('Message received:', payload);
            handleIncomingMessage(payload);
        });
        
    } catch (error) {
        console.error('Error initializing FCM:', error);
    }
}

// Save FCM Token to Firestore
async function saveFCMToken(token) {
    try {
        const user = auth.currentUser;
        if (!user) return;
        
        await db.collection('users').doc(user.uid).update({
            fcmToken: token,
            fcmTokenUpdated: firebase.firestore.FieldValue.serverTimestamp()
        });
        
    } catch (error) {
        console.error('Error saving FCM token:', error);
    }
}

// Setup Notification Listener
function setupNotificationListener() {
    const user = auth.currentUser;
    if (!user) return;
    
    // Clear previous listener
    if (notificationListener) {
        notificationListener();
    }
    
    // Listen for user notifications
    notificationListener = db.collection('notifications')
        .where('userId', '==', user.uid)
        .orderBy('createdAt', 'desc')
        .limit(10)
        .onSnapshot((snapshot) => {
            snapshot.docChanges().forEach((change) => {
                if (change.type === 'added') {
                    const notification = change.doc.data();
                    showInAppNotification(notification);
                }
            });
        });
}

// Handle Incoming FCM Message
function handleIncomingMessage(payload) {
    const { title, body, icon, click_action } = payload.notification;
    
    // Show notification
    if (Notification.permission === 'granted') {
        const notification = new Notification(title, {
            body: body,
            icon: icon || '/icon.png',
            tag: 'ride-notification'
        });
        
        notification.onclick = function() {
            window.focus();
            if (click_action) {
                window.location.href = click_action;
            }
            this.close();
        };
    }
    
    // Also show in-app notification
    showInAppNotification({
        title: title,
        message: body,
        type: 'info'
    });
}

// Show In-App Notification
function showInAppNotification(notificationData) {
    const container = document.getElementById('notificationsContainer');
    if (!container) return;
    
    const notificationId = 'notification-' + Date.now();
    const notification = document.createElement('div');
    notification.id = notificationId;
    notification.className = 'notification';
    
    // Set icon based on type
    let icon = 'fa-info-circle';
    let bgColor = 'var(--primary-color)';
    
    switch (notificationData.type) {
        case 'success':
            icon = 'fa-check-circle';
            bgColor = 'var(--primary-color)';
            break;
        case 'error':
            icon = 'fa-exclamation-circle';
            bgColor = 'var(--danger-color)';
            break;
        case 'warning':
            icon = 'fa-exclamation-triangle';
            bgColor = 'var(--warning-color)';
            break;
        case 'ride_update':
            icon = 'fa-car';
            bgColor = 'var(--secondary-color)';
            break;
        case 'payment':
            icon = 'fa-rupee-sign';
            bgColor = '#27ae60';
            break;
    }
    
    notification.innerHTML = `
        <i class="fas ${icon}" style="color: ${bgColor}; font-size: 20px;"></i>
        <div>
            <strong>${notificationData.title || 'Notification'}</strong>
            <p style="margin: 5px 0 0 0; font-size: 14px;">${notificationData.message}</p>
        </div>
        <button class="close-notification" style="background: none; border: none; cursor: pointer; margin-left: auto;">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    container.appendChild(notification);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        const notif = document.getElementById(notificationId);
        if (notif) {
            notif.style.animation = 'slideIn 0.3s ease reverse';
            setTimeout(() => notif.remove(), 300);
        }
    }, 5000);
    
    // Close button
    notification.querySelector('.close-notification').addEventListener('click', () => {
        notification.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => notification.remove(), 300);
    });
}

// Send Push Notification (Admin Function)
async function sendPushNotification(userId, title, message, data = {}) {
    try {
        // Get user's FCM token
        const userDoc = await db.collection('users').doc(userId).get();
        const fcmToken = userDoc.data()?.fcmToken;
        
        if (!fcmToken) {
            console.log('User has no FCM token');
            return false;
        }
        
        // In production, you would call your server or Cloud Function
        // For client-side simulation, we'll create a notification in Firestore
        
        const notificationRef = db.collection('notifications').doc();
        
        const notificationData = {
            userId: userId,
            type: data.type || 'info',
            title: title,
            message: message,
            data: data,
            read: false,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        await notificationRef.set(notificationData);
        
        return true;
        
    } catch (error) {
        console.error('Error sending push notification:', error);
        return false;
    }
}

// Send Ride Update Notification
async function sendRideUpdateNotification(rideId, userId, status) {
    const statusMessages = {
        'requested': 'Looking for a driver...',
        'accepted': 'Driver has accepted your ride!',
        'started': 'Your ride has started!',
        'completed': 'Ride completed successfully!',
        'cancelled': 'Ride has been cancelled'
    };
    
    const message = statusMessages[status] || 'Ride status updated';
    
    await sendPushNotification(userId, 'Ride Update', message, {
        rideId: rideId,
        type: 'ride_update',
        status: status
    });
}

// Mark Notification as Read
async function markNotificationAsRead(notificationId) {
    try {
        await db.collection('notifications').doc(notificationId).update({
            read: true,
            readAt: firebase.firestore.FieldValue.serverTimestamp()
        });
    } catch (error) {
        console.error('Error marking notification as read:', error);
    }
}

// Get Unread Notifications Count
async function getUnreadNotificationsCount(userId) {
    try {
        const snapshot = await db.collection('notifications')
            .where('userId', '==', userId)
            .where('read', '==', false)
            .get();
        
        return snapshot.size;
        
    } catch (error) {
        console.error('Error getting unread notifications:', error);
        return 0;
    }
}

// Subscribe to Topic (for broadcast notifications)
async function subscribeToTopic(topic) {
    try {
        const messaging = firebase.messaging();
        await messaging.subscribeToTopic(fcmToken, topic);
        console.log(`Subscribed to topic: ${topic}`);
    } catch (error) {
        console.error('Error subscribing to topic:', error);
    }
}

// Unsubscribe from Topic
async function unsubscribeFromTopic(topic) {
    try {
        const messaging = firebase.messaging();
        await messaging.unsubscribeFromTopic(fcmToken, topic);
        console.log(`Unsubscribed from topic: ${topic}`);
    } catch (error) {
        console.error('Error unsubscribing from topic:', error);
    }
}

// Show Notification Function (Global)
function showNotification(message, type = 'info') {
    const title = type.charAt(0).toUpperCase() + type.slice(1);
    
    // Show in-app notification
    showInAppNotification({
        title: title,
        message: message,
        type: type
    });
    
    // Show browser notification if permission granted
    if (Notification.permission === 'granted' && type === 'success') {
        new Notification(title, {
            body: message,
            icon: '/icon.png'
        });
    }
}

// Initialize when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeNotifications);
} else {
    initializeNotifications();
}