import '../styles/status.css';

export function Loading({ children = 'Loading' }) {
    return <p className='status loading' role='status'>{children}&hellip;</p>;
}

export function LoadError({ children = 'This page could not be loaded.', onRetry }) {
    return (
        <div className='status' role='alert'>
            <p>{children}</p>
            <button type='button' className='button' onClick={onRetry}>Try again</button>
        </div>
    );
}

// For when there is nothing to show, with children for what to do next
export function Empty({ message, children }) {
    return (
        <div className='status'>
            <p>{message}</p>
            {children}
        </div>
    );
}
