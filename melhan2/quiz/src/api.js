// API Utility Functions
const API_BASE = 'http://localhost:5000/api';

// Helper function to get auth headers
const getHeaders = (options = {}) => {
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers
    };
    
    const token = localStorage.getItem('token');
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    
    return headers;
};

// API GET request
export const apiGet = async (endpoint, options = {}) => {
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            method: 'GET',
            headers: getHeaders(options),
            ...options
        });
        
        // Handle 401 Unauthorized (token expired)
        if (response.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/login';
            throw new Error('Session expired. Please login again.');
        }
        
        return response;
    } catch (error) {
        console.error('API GET Error:', error);
        throw error;
    }
};

// API POST request
export const apiPost = async (endpoint, data, options = {}) => {
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            method: 'POST',
            headers: getHeaders(options),
            body: JSON.stringify(data),
            ...options
        });
        
        if (response.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/login';
            throw new Error('Session expired. Please login again.');
        }
        
        return response;
    } catch (error) {
        console.error('API POST Error:', error);
        throw error;
    }
};

// API PUT request
export const apiPut = async (endpoint, data, options = {}) => {
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            method: 'PUT',
            headers: getHeaders(options),
            body: JSON.stringify(data),
            ...options
        });
        
        if (response.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/login';
            throw new Error('Session expired. Please login again.');
        }
        
        return response;
    } catch (error) {
        console.error('API PUT Error:', error);
        throw error;
    }
};

// API DELETE request
export const apiDelete = async (endpoint, options = {}) => {
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            method: 'DELETE',
            headers: getHeaders(options),
            ...options
        });
        
        if (response.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/login';
            throw new Error('Session expired. Please login again.');
        }
        
        return response;
    } catch (error) {
        console.error('API DELETE Error:', error);
        throw error;
    }
};

// Helper to check if user is authenticated
export const isAuthenticated = () => {
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user');
    return !!(token && user);
};

// Get current user
export const getCurrentUser = () => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
        try {
            return JSON.parse(userStr);
        } catch (e) {
            return null;
        }
    }
    return null;
};