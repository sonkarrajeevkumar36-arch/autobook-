// Utility Functions

// Format Currency
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 0
    }).format(amount);
}

// Format Date
function formatDate(date, format = 'medium') {
    const dateObj = date?.toDate ? date.toDate() : new Date(date);
    
    const options = {
        short: {
            day: 'numeric',
            month: 'short'
        },
        medium: {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        },
        long: {
            weekday: 'short',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        },
        time: {
            hour: '2-digit',
            minute: '2-digit'
        },
        datetime: {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }
    };
    
    return dateObj.toLocaleDateString('en-IN', options[format] || options.medium);
}

// Calculate Distance Between Two Points (Haversine formula)
function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's radius in km
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = 
        Math.sin(dLat/2) * Math.sin(dLat/2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * 
        Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}

function toRad(degrees) {
    return degrees * (Math.PI / 180);
}

// Debounce Function
function debounce(func, wait, immediate) {
    let timeout;
    return function executedFunction(...args) {
        const context = this;
        const later = function() {
            timeout = null;
            if (!immediate) func.apply(context, args);
        };
        const callNow = immediate && !timeout;
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
        if (callNow) func.apply(context, args);
    };
}

// Throttle Function
function throttle(func, limit) {
    let inThrottle;
    return function() {
        const args = arguments;
        const context = this;
        if (!inThrottle) {
            func.apply(context, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

// Validate Email
function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

// Validate Phone Number (Indian)
function validatePhone(phone) {
    const re = /^[6-9]\d{9}$/;
    return re.test(phone);
}

// Generate Unique ID
function generateId() {
    return 'id_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

// Copy to Clipboard
function copyToClipboard(text) {
    return new Promise((resolve, reject) => {
        if (navigator.clipboard) {
            navigator.clipboard.writeText(text)
                .then(() => resolve(true))
                .catch(() => reject(false));
        } else {
            // Fallback for older browsers
            const textArea = document.createElement('textarea');
            textArea.value = text;
            document.body.appendChild(textArea);
            textArea.select();
            try {
                document.execCommand('copy');
                resolve(true);
            } catch (err) {
                reject(false);
            }
            document.body.removeChild(textArea);
        }
    });
}

// Get URL Parameters
function getUrlParams() {
    const params = {};
    const queryString = window.location.search.substring(1);
    const pairs = queryString.split('&');
    
    for (let i = 0; i < pairs.length; i++) {
        const pair = pairs[i].split('=');
        params[decodeURIComponent(pair[0])] = decodeURIComponent(pair[1] || '');
    }
    
    return params;
}

// Set URL Parameter
function setUrlParam(key, value) {
    const url = new URL(window.location);
    url.searchParams.set(key, value);
    window.history.pushState({}, '', url);
}

// Remove URL Parameter
function removeUrlParam(key) {
    const url = new URL(window.location);
    url.searchParams.delete(key);
    window.history.pushState({}, '', url);
}

// Detect Mobile Device
function isMobile() {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

// Format Time Duration
function formatDuration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (hours > 0) {
        return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
}

// Calculate Estimated Time of Arrival
function calculateETA(distanceKm, speedKmph = 30) {
    const timeHours = distanceKm / speedKmph;
    const timeMinutes = Math.ceil(timeHours * 60);
    return timeMinutes;
}

// Parse Address Components
function parseAddress(place) {
    const address = {
        street: '',
        city: '',
        state: '',
        country: '',
        postalCode: '',
        fullAddress: place.formatted_address || ''
    };
    
    if (place.address_components) {
        place.address_components.forEach(component => {
            const types = component.types;
            
            if (types.includes('street_number')) {
                address.street = component.long_name + ' ' + address.street;
            } else if (types.includes('route')) {
                address.street += component.long_name;
            } else if (types.includes('locality')) {
                address.city = component.long_name;
            } else if (types.includes('administrative_area_level_2')) {
                address.city = address.city || component.long_name;
            } else if (types.includes('administrative_area_level_1')) {
                address.state = component.long_name;
            } else if (types.includes('country')) {
                address.country = component.long_name;
            } else if (types.includes('postal_code')) {
                address.postalCode = component.long_name;
            }
        });
    }
    
    return address;
}

// Calculate Fare
function calculateFare(distanceKm, timeMinutes, cabType) {
    const rates = {
        'auto': { base: 30, perKm: 10, perMin: 1 },
        'mini': { base: 50, perKm: 15, perMin: 2 },
        'sedan': { base: 70, perKm: 20, perMin: 3 },
        'suv': { base: 100, perKm: 25, perMin: 4 }
    };
    
    const rate = rates[cabType] || rates.mini;
    const distanceFare = distanceKm * rate.perKm;
    const timeFare = timeMinutes * rate.perMin;
    const totalFare = rate.base + distanceFare + timeFare;
    
    return Math.ceil(totalFare);
}

// Generate Random Color
function getRandomColor() {
    const colors = [
        '#00b894', '#0984e3', '#6c5ce7', '#e17055', '#fdcb6e',
        '#00cec9', '#a29bfe', '#fd79a8', '#55efc4', '#74b9ff'
    ];
    return colors[Math.floor(Math.random() * colors.length)];
}

// Get Initials from Name
function getInitials(name) {
    if (!name) return '?';
    return name.split(' ')
        .map(word => word.charAt(0))
        .join('')
        .toUpperCase()
        .substring(0, 2);
}

// Safe Parse JSON
function safeParseJSON(str, defaultValue = {}) {
    try {
        return JSON.parse(str);
    } catch (error) {
        return defaultValue;
    }
}

// Delay Function
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Check if Element is in Viewport
function isInViewport(element) {
    const rect = element.getBoundingClientRect();
    return (
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
        rect.right <= (window.innerWidth || document.documentElement.clientWidth)
    );
}

// Scroll to Element
function scrollToElement(elementId, offset = 100) {
    const element = document.getElementById(elementId);
    if (element) {
        const elementPosition = element.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - offset;
        
        window.scrollTo({
            top: offsetPosition,
            behavior: 'smooth'
        });
    }
}

// Format File Size
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Get Query String from Object
function objectToQueryString(obj) {
    return Object.keys(obj)
        .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(obj[key])}`)
        .join('&');
}

// Deep Clone Object
function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
}

// Merge Objects
function mergeObjects(...objects) {
    return objects.reduce((merged, obj) => {
        return { ...merged, ...obj };
    }, {});
}

// Capitalize First Letter
function capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

// Truncate Text
function truncateText(text, maxLength = 100) {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
}

// Toggle Fullscreen
function toggleFullscreen(element) {
    if (!document.fullscreenElement) {
        element.requestFullscreen().catch(err => {
            console.error(`Error attempting to enable fullscreen: ${err.message}`);
        });
    } else {
        document.exitFullscreen();
    }
}

// Detect Dark Mode
function isDarkMode() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

// Get Current Location
function getCurrentLocation() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(new Error('Geolocation not supported'));
            return;
        }
        
        navigator.geolocation.getCurrentPosition(
            position => {
                resolve({
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                    accuracy: position.coords.accuracy
                });
            },
            error => {
                reject(error);
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    });
}

// Export functions for use in other modules
window.utils = {
    formatCurrency,
    formatDate,
    calculateDistance,
    debounce,
    throttle,
    validateEmail,
    validatePhone,
    generateId,
    copyToClipboard,
    getUrlParams,
    setUrlParam,
    removeUrlParam,
    isMobile,
    formatDuration,
    calculateETA,
    parseAddress,
    calculateFare,
    getRandomColor,
    getInitials,
    safeParseJSON,
    delay,
    isInViewport,
    scrollToElement,
    formatFileSize,
    objectToQueryString,
    deepClone,
    mergeObjects,
    capitalize,
    truncateText,
    toggleFullscreen,
    isDarkMode,
    getCurrentLocation
};