import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';

const AdminSettings = ({ apiBaseUrl }) => {
    const [shopAddress, setShopAddress] = useState('');
    const [coords, setCoords] = useState(null);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    // 1. Fetch existing settings on mount
    useEffect(() => {
        const fetchSettings = async () => {
            try {
                const { data, error } = await supabase
                    .from('site_settings')
                    .select('*')
                    .eq('key', 'main_shop')
                    .single();

                if (error && error.code !== 'PGRST116') throw error;

                if (data) {
                    setShopAddress(data.address_text || '');
                    if (data.latitude && data.longitude) {
                        setCoords([data.latitude, data.longitude]);
                    }
                }
            } catch (err) {
                console.error("Failed to load settings:", err);
                setMessage({ type: 'error', text: 'Failed to load current settings.' });
            }
        };
        fetchSettings();
    }, []);

    // 2. Handle Update with Robust Fallback
    const handleUpdate = async (e) => {
        e.preventDefault();
        setLoading(true);
        setMessage({ type: '', text: '' });

        const baseUrl = apiBaseUrl || 'http://localhost:5000/api';
        const endpoint = baseUrl.endsWith('/api') ? `${baseUrl}/geocode` : `${baseUrl}/api/geocode`;

        // Helper: Direct fetch
        const fetchGeo = async (q) => {
            console.log(`[Settings] 🔍 Geocoding attempt: "${q}"`);
            try {
                const res = await fetch(`${endpoint}?q=${encodeURIComponent(q)}&limit=1&countrycodes=in`, {
                    headers: { 'User-Agent': 'MelhanUniversal-Admin' }
                });

                // Safety check for non-JSON responses
                const contentType = res.headers.get('content-type');
                if (!res.ok || !contentType || !contentType.includes('application/json')) {
                    console.warn('[Settings] Valid geocode JSON not received');
                    return null;
                }

                const data = await res.json();
                return (data && data.length > 0) ? data[0] : null;
            } catch (e) {
                console.error('[Settings] Geocode fetch failed:', e);
                return null;
            }
        };

        try {
            if (!shopAddress) throw new Error("Address cannot be empty.");

            let geoData = null;
            let currentQuery = shopAddress;

            // STRATEGY: Progressive fallback by removing specific details (e.g. flat number)
            // Nominatim often fails on "1st Floor, Building X". It needs "Building X" or just "Street, City".
            // We loop max 5 times stripping the first comma-separated component each time.

            for (let i = 0; i < 5; i++) {
                geoData = await fetchGeo(currentQuery);

                if (geoData) break; // Found it!

                // Prepare next attempt: Remove first part (e.g. "1st Floor, Street" -> "Street")
                const parts = currentQuery.split(',');
                if (parts.length <= 2) break; // Don't strip too much (e.g. "Bengaluru, India")

                parts.shift(); // Remove first part
                currentQuery = parts.join(',').trim();

                // Safety delay to prevent self-ddos
                await new Promise(r => setTimeout(r, 800));
            }

            // Final Attempt: Try adding City context if still failing
            if (!geoData) {
                console.log('[Settings] ⚠️ Detailed attempts failed. Trying broad city search...');
                geoData = await fetchGeo(`${shopAddress}, Bengaluru, Karnataka`);
            }

            if (!geoData) {
                throw new Error("Could not locate this address even after simplifying it. Please check the spelling or try a major landmark.");
            }

            const newLat = parseFloat(geoData.lat);
            const newLng = parseFloat(geoData.lon);
            const newCoords = [newLat, newLng];

            console.log(`[Settings] ✅ Success:`, newCoords);

            // Step B: Save to Supabase
            const { error: upsertError } = await supabase
                .from('site_settings')
                .upsert({
                    key: 'main_shop',
                    address_text: shopAddress, // We save the FULL original text for display
                    latitude: newLat,
                    longitude: newLng,
                    updated_at: new Date()
                }, { onConflict: 'key' });

            if (upsertError) throw upsertError;

            setCoords(newCoords);
            setMessage({ type: 'success', text: `Shop location updated! Lat: ${newLat}, Lng: ${newLng}` });

        } catch (err) {
            console.error("Update failed:", err);
            setMessage({ type: 'error', text: err.message || "Failed to update location." });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="admin-page">
            <div className="admin-header">
                <h1>⚙️ Store Settings</h1>
                <p>Manage global configuration for your store.</p>
            </div>

            <div className="admin-content" style={{ maxWidth: '600px', margin: '0 auto' }}>
                <div className="admin-card">
                    <h2 style={{ borderBottom: '1px solid #eee', paddingBottom: '10px', marginBottom: '20px' }}>
                        📍 Primary Shop Location
                    </h2>

                    <p style={{ color: '#666', fontSize: '14px', marginBottom: '20px' }}>
                        This location is used as the <strong>starting point</strong> for delivery routes
                        before the driver starts the trip. Changing this will affect all future route calculations.
                    </p>

                    <form onSubmit={handleUpdate}>
                        <div className="form-group">
                            <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '8px' }}>
                                Full Shop Address
                            </label>
                            <input
                                type="text"
                                className="form-input"
                                value={shopAddress}
                                onChange={(e) => setShopAddress(e.target.value)}
                                placeholder="e.g. 123 Main St, Ambur, Tamil Nadu"
                                style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #ddd' }}
                            />
                        </div>

                        {coords && (
                            <div style={{
                                background: '#f0f9ff', padding: '10px', borderRadius: '6px',
                                marginTop: '10px', marginBottom: '20px', border: '1px solid #bae6fd',
                                fontSize: '13px', color: '#0369a1'
                            }}>
                                <strong>Current Coordinates:</strong> {coords[0]}, {coords[1]}
                            </div>
                        )}

                        {message.text && (
                            <div className={`message ${message.type}`} style={{
                                padding: '10px', borderRadius: '6px', marginBottom: '15px',
                                background: message.type === 'error' ? '#fef2f2' : '#f0fdf4',
                                color: message.type === 'error' ? '#ef4444' : '#16a34a',
                                border: `1px solid ${message.type === 'error' ? '#fca5a5' : '#86efac'}`
                            }}>
                                {message.type === 'error' ? '⚠️ ' : '✅ '} {message.text}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="btn-primary"
                            style={{
                                background: '#2563eb', color: 'white', padding: '10px 20px',
                                border: 'none', borderRadius: '6px', cursor: loading ? 'not-allowed' : 'pointer',
                                fontWeight: 'bold'
                            }}
                        >
                            {loading ? 'Updating...' : 'Update Location'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default AdminSettings;
