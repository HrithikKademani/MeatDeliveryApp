import React, { useEffect, useState, useRef } from 'react';
import { Marker } from 'react-leaflet';
import L from 'leaflet';

// Helper for degree to radians
const toRad = (v) => (v * Math.PI) / 180;

// Helper to calculate bearing between two points
const getBearing = (start, end) => {
    if (!start || !end) return 0;
    const startLat = toRad(start[0]);
    const startLng = toRad(start[1]);
    const endLat = toRad(end[0]);
    const endLng = toRad(end[1]);

    const dLng = endLng - startLng;
    const y = Math.sin(dLng) * Math.cos(endLat);
    const x = Math.cos(startLat) * Math.sin(endLat) -
        Math.sin(startLat) * Math.cos(endLat) * Math.cos(dLng);
    const bearing = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    return bearing;
};

const SmoothAnimatedMarker = ({ position, icon, children, duration = 1000 }) => {
    const markerRef = useRef(null);
    const [currentPos, setCurrentPos] = useState(position);
    const [rotation, setRotation] = useState(0);
    const prevPosRef = useRef(position);
    const animationRef = useRef(null);

    useEffect(() => {
        if (!position) return;

        // If position is the same as previous, do nothing
        if (prevPosRef.current && position[0] === prevPosRef.current[0] && position[1] === prevPosRef.current[1]) {
            return;
        }

        const startPos = prevPosRef.current || position;
        const endPos = position;
        const startTime = performance.now();

        // Update rotation based on movement
        const newBearing = getBearing(startPos, endPos);
        if (newBearing !== 0) {
            setRotation(newBearing);
        }

        const animate = (currentTime) => {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);

            // easeInOutQuad interpolation
            const easing = progress < 0.5
                ? 2 * progress * progress
                : 1 - Math.pow(-2 * progress + 2, 2) / 2;

            const nextLat = startPos[0] + (endPos[0] - startPos[0]) * easing;
            const nextLng = startPos[1] + (endPos[1] - startPos[1]) * easing;

            setCurrentPos([nextLat, nextLng]);

            if (progress < 1) {
                animationRef.current = requestAnimationFrame(animate);
            } else {
                prevPosRef.current = endPos;
            }
        };

        if (animationRef.current) cancelAnimationFrame(animationRef.current);
        animationRef.current = requestAnimationFrame(animate);

        return () => {
            if (animationRef.current) cancelAnimationFrame(animationRef.current);
        };
    }, [position, duration]);

    // Apply rotation to marker element
    useEffect(() => {
        if (markerRef.current) {
            const el = markerRef.current.getElement();
            if (el) {
                el.style.transition = 'transform 0.4s ease-out';
                // Leaflet usually has its own transform, so we might need to be careful.
                // For divIcons (emojis), we can just set rotation.
                el.style.transform = `${el.style.transform} rotate(${rotation - 90}deg)`;
            }
        }
    }, [rotation, currentPos]);

    return <Marker position={currentPos} icon={icon} ref={markerRef}>{children}</Marker>;
};

export default SmoothAnimatedMarker;
