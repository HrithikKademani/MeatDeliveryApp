import React, { useEffect, useState, useRef } from 'react';
import { Marker } from 'react-leaflet';

const SmoothAnimatedMarker = ({ position, icon, children, duration = 1000 }) => {
    const [currentPos, setCurrentPos] = useState(position);
    const prevPosRef = useRef(position);
    const animationRef = useRef(null);

    useEffect(() => {
        // If position is the same as previous, do nothing
        if (position[0] === prevPosRef.current[0] && position[1] === prevPosRef.current[1]) {
            return;
        }

        const startPos = prevPosRef.current;
        const endPos = position;
        const startTime = performance.now();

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

    return <Marker position={currentPos} icon={icon}>{children}</Marker>;
};

export default SmoothAnimatedMarker;
