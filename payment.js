// Payment Functions

// Global Variables
let paymentListener = null;

// Initialize Payment System
function initializePaymentSystem() {
    // Load payment methods
    loadPaymentMethods();
    
    // Setup event listeners
    setupPaymentListeners();
}

// Load Payment Methods
async function loadPaymentMethods() {
    try {
        const userDoc = await db.collection('users').doc(auth.currentUser.uid).get();
        const userData = userDoc.data();
        
        // Update wallet balance if user
        if (userData.role === 'user') {
            document.getElementById('walletBalance').textContent = `₹${userData.walletBalance || 0}`;
        }
        
    } catch (error) {
        console.error('Error loading payment methods:', error);
    }
}

// Setup Payment Listeners
function setupPaymentListeners() {
    // Wallet recharge button (would be in a modal)
    const rechargeBtn = document.getElementById('rechargeBtn');
    if (rechargeBtn) {
        rechargeBtn.addEventListener('click', rechargeWallet);
    }
    
    // Payment method change
    const paymentMethodSelect = document.getElementById('paymentMethod');
    if (paymentMethodSelect) {
        paymentMethodSelect.addEventListener('change', handlePaymentMethodChange);
    }
}

// Handle Payment Method Change
function handlePaymentMethodChange() {
    const method = document.getElementById('paymentMethod').value;
    
    // Show/hide additional fields based on payment method
    const upiFields = document.getElementById('upiFields');
    const cardFields = document.getElementById('cardFields');
    
    if (upiFields) upiFields.style.display = method === 'upi' ? 'block' : 'none';
    if (cardFields) cardFields.style.display = method === 'card' ? 'block' : 'none';
}

// Process Payment
async function processPayment(rideId, amount, paymentMethod, paymentDetails = {}) {
    try {
        const user = auth.currentUser;
        
        // Different logic based on payment method
        switch (paymentMethod) {
            case 'cash':
                // Cash payment - just update payment status
                await db.collection('rides').doc(rideId).update({
                    paymentStatus: 'pending_cash',
                    paymentMethod: 'cash'
                });
                return { success: true, message: 'Cash payment selected' };
                
            case 'wallet':
                // Wallet payment - deduct from wallet
                const userDoc = await db.collection('users').doc(user.uid).get();
                const walletBalance = userDoc.data().walletBalance || 0;
                
                if (walletBalance < amount) {
                    return { 
                        success: false, 
                        message: 'Insufficient wallet balance' 
                    };
                }
                
                // Deduct from wallet
                await db.collection('users').doc(user.uid).update({
                    walletBalance: walletBalance - amount
                });
                
                // Create transaction record
                await db.collection('transactions').add({
                    userId: user.uid,
                    rideId: rideId,
                    amount: amount,
                    type: 'debit',
                    method: 'wallet',
                    status: 'completed',
                    description: `Ride payment for ${rideId}`,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                
                // Update ride payment status
                await db.collection('rides').doc(rideId).update({
                    paymentStatus: 'completed',
                    paymentMethod: 'wallet',
                    paidAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                
                return { 
                    success: true, 
                    message: 'Payment completed from wallet' 
                };
                
            case 'upi':
                // UPI payment simulation
                // In production, integrate with UPI SDK
                const upiId = paymentDetails.upiId;
                
                if (!upiId || !upiId.includes('@')) {
                    return { 
                        success: false, 
                        message: 'Invalid UPI ID' 
                    };
                }
                
                // Simulate UPI payment
                await simulateUPIPayment(rideId, amount, upiId);
                
                return { 
                    success: true, 
                    message: 'UPI payment initiated' 
                };
                
            case 'card':
                // Card payment simulation
                // In production, integrate with Stripe/Razorpay
                const cardDetails = paymentDetails;
                
                if (!validateCardDetails(cardDetails)) {
                    return { 
                        success: false, 
                        message: 'Invalid card details' 
                    };
                }
                
                // Simulate card payment
                await simulateCardPayment(rideId, amount, cardDetails);
                
                return { 
                    success: true, 
                    message: 'Card payment initiated' 
                };
                
            default:
                return { 
                    success: false, 
                    message: 'Invalid payment method' 
                };
        }
        
    } catch (error) {
        console.error('Error processing payment:', error);
        return { 
            success: false, 
            message: 'Payment processing failed' 
        };
    }
}

// Simulate UPI Payment
async function simulateUPIPayment(rideId, amount, upiId) {
    // In production, this would redirect to UPI app
    // For simulation, we'll just update the status after a delay
    
    showNotification('Redirecting to UPI app...', 'info');
    
    setTimeout(async () => {
        try {
            await db.collection('rides').doc(rideId).update({
                paymentStatus: 'completed',
                paymentMethod: 'upi',
                paidAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            showNotification('UPI payment completed!', 'success');
            
        } catch (error) {
            console.error('Error updating UPI payment:', error);
        }
    }, 3000);
}

// Simulate Card Payment
async function simulateCardPayment(rideId, amount, cardDetails) {
    // Simulate payment gateway
    showNotification('Processing card payment...', 'info');
    
    setTimeout(async () => {
        try {
            // In production, verify with payment gateway
            const paymentSuccess = Math.random() > 0.1; // 90% success rate for simulation
            
            if (paymentSuccess) {
                await db.collection('rides').doc(rideId).update({
                    paymentStatus: 'completed',
                    paymentMethod: 'card',
                    paidAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                
                showNotification('Card payment completed!', 'success');
            } else {
                await db.collection('rides').doc(rideId).update({
                    paymentStatus: 'failed',
                    paymentMethod: 'card'
                });
                
                showNotification('Card payment failed. Please try again.', 'error');
            }
            
        } catch (error) {
            console.error('Error processing card payment:', error);
        }
    }, 2000);
}

// Validate Card Details
function validateCardDetails(cardDetails) {
    const { cardNumber, expiry, cvv, name } = cardDetails;
    
    // Basic validation
    if (!cardNumber || cardNumber.replace(/\s/g, '').length !== 16) {
        return false;
    }
    
    if (!expiry || !expiry.match(/^(0[1-9]|1[0-2])\/?([0-9]{2})$/)) {
        return false;
    }
    
    if (!cvv || cvv.length !== 3) {
        return false;
    }
    
    if (!name || name.length < 3) {
        return false;
    }
    
    return true;
}

// Recharge Wallet
async function rechargeWallet(amount, paymentMethod = 'upi') {
    try {
        const user = auth.currentUser;
        
        // Show loading
        showNotification('Processing recharge...', 'info');
        
        // In production, integrate with payment gateway
        // For simulation, we'll add amount to wallet after "payment"
        
        setTimeout(async () => {
            try {
                const userDoc = await db.collection('users').doc(user.uid).get();
                const currentBalance = userDoc.data().walletBalance || 0;
                
                await db.collection('users').doc(user.uid).update({
                    walletBalance: currentBalance + amount
                });
                
                // Record transaction
                await db.collection('transactions').add({
                    userId: user.uid,
                    amount: amount,
                    type: 'credit',
                    method: paymentMethod,
                    status: 'completed',
                    description: 'Wallet recharge',
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                
                showNotification(`Wallet recharged with ₹${amount}!`, 'success');
                
                // Update UI
                if (document.getElementById('walletBalance')) {
                    document.getElementById('walletBalance').textContent = `₹${currentBalance + amount}`;
                }
                
            } catch (error) {
                console.error('Error updating wallet:', error);
                showNotification('Error recharging wallet', 'error');
            }
        }, 2000);
        
    } catch (error) {
        console.error('Error recharging wallet:', error);
        showNotification('Error recharging wallet', 'error');
    }
}

// Get Payment History
async function getPaymentHistory() {
    try {
        const snapshot = await db.collection('transactions')
            .where('userId', '==', auth.currentUser.uid)
            .orderBy('createdAt', 'desc')
            .limit(20)
            .get();
        
        const transactions = [];
        snapshot.forEach(doc => {
            transactions.push({ id: doc.id, ...doc.data() });
        });
        
        return transactions;
        
    } catch (error) {
        console.error('Error getting payment history:', error);
        return [];
    }
}

// Calculate Driver Earnings
async function calculateDriverEarnings(driverId, startDate, endDate) {
    try {
        const snapshot = await db.collection('rides')
            .where('driverId', '==', driverId)
            .where('status', '==', 'completed')
            .where('createdAt', '>=', firebase.firestore.Timestamp.fromDate(startDate))
            .where('createdAt', '<=', firebase.firestore.Timestamp.fromDate(endDate))
            .get();
        
        let totalEarnings = 0;
        const rides = [];
        
        snapshot.forEach(doc => {
            const ride = doc.data();
            totalEarnings += ride.fare * 0.8; // 80% for driver, 20% platform commission
            rides.push({ id: doc.id, ...ride });
        });
        
        return {
            totalEarnings: Math.round(totalEarnings),
            rideCount: rides.length,
            rides: rides
        };
        
    } catch (error) {
        console.error('Error calculating earnings:', error);
        return { totalEarnings: 0, rideCount: 0, rides: [] };
    }
}

// Send Payment Notification
async function sendPaymentNotification(rideId, userId, amount, status) {
    try {
        const notificationRef = db.collection('notifications').doc();
        
        const notificationData = {
            userId: userId,
            type: 'payment',
            title: status === 'completed' ? 'Payment Successful' : 'Payment Failed',
            message: status === 'completed' 
                ? `Payment of ₹${amount} completed successfully`
                : `Payment of ₹${amount} failed. Please try again.`,
            rideId: rideId,
            amount: amount,
            status: status,
            read: false,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        await notificationRef.set(notificationData);
        
        // Also send push notification if permission granted
        if (Notification.permission === 'granted') {
            new Notification(notificationData.title, {
                body: notificationData.message,
                icon: '/icon.png'
            });
        }
        
    } catch (error) {
        console.error('Error sending payment notification:', error);
    }
}

// Initialize when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializePaymentSystem);
} else {
    initializePaymentSystem();
}