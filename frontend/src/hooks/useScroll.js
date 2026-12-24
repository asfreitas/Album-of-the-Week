import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

const scrollTo = top => window.scrollTo({ top, behavior: 'instant' });

// Starts at the top of each newly opened page. Going back or forward is left to the browser.
export function useScrollToTop() {
    const { pathname } = useLocation();
    const navigationType = useNavigationType();
    const previousPathname = useRef(pathname);

    useLayoutEffect(() => {
        if (pathname !== previousPathname.current && navigationType !== 'POP') {
            scrollTo(0);
        }
        previousPathname.current = pathname;
    }, [pathname, navigationType]);
}

// For long pages that load their content first, where the browser can't restore the position.
// Returns a function that remembers the position, for when someone comes back to the page.
export function useSavedScroll(loaded) {
    const key = `scroll-${useLocation().key}`;
    const navigationType = useNavigationType();

    useLayoutEffect(() => {
        const saved = sessionStorage.getItem(key);

        if (loaded && saved && navigationType === 'POP') {
            scrollTo(Number(saved));
        }
    }, [loaded, key, navigationType]);

    return () => sessionStorage.setItem(key, window.scrollY);
}
