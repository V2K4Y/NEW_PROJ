import { useEffect } from 'react';
import { isPWAApp } from '../Constant';

export default function usePWAConfig() {
    useEffect(() => {
        if (!isPWAApp()) return;

        // Configurations for PWA
        const meta = document.createElement("meta");
        meta.name = "viewport";
        meta.content = "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no";
        const preventDefault = e => e.preventDefault();
        const body = document.getElementsByTagName("body")[0];

        document.getElementsByTagName("head")[0].appendChild(meta);
        body.addEventListener('selectstart', preventDefault);
        body.addEventListener('contextmenu', preventDefault);

        // Cleanup function to remove event listeners when the component unmounts
        return () => {
            body.removeEventListener('selectstart', preventDefault);
            body.removeEventListener('contextmenu', preventDefault);
        };
    }, []);
}
