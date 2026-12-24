import { useEffect, useState } from 'react';
import AlbumCard from './albumCard';
import { LoadError, Loading } from './status';
import { FIRST_YEAR, getYears } from '../helpers/years';
import { useApi } from '../hooks/useApi';
import { useSavedScroll } from '../hooks/useScroll';

import '../styles/timeline.css';

// Every year gets a place on the timeline, also the ones without albums.
// Albums from outside those years are added before and after, so none are missing.
function getSections(albums) {
    const years = getYears();
    const byYear = Map.groupBy(albums, album => Number(album.releaseDate));
    const isBefore = album => album.releaseDate && Number(album.releaseDate) < FIRST_YEAR;
    const isAfter = album => Number(album.releaseDate) > years.at(-1);
    const byReleaseDate = (a, b) => a.releaseDate - b.releaseDate;

    return [
        { id: 'before', label: `Before ${FIRST_YEAR}`, albums: albums.filter(isBefore).sort(byReleaseDate), extra: true },
        ...years.map(year => ({ id: year, label: year, albums: byYear.get(year) ?? [] })),
        { id: 'after', label: 'Upcoming', albums: albums.filter(isAfter).sort(byReleaseDate), extra: true },
        { id: 'unknown', label: 'Unknown year', albums: albums.filter(album => !album.releaseDate), extra: true }
    ].filter(section => !section.extra || section.albums.length > 0);
}

const pickRandom = list => list[Math.floor(Math.random() * list.length)];
const getElementId = id => `timeline-${id}`;

function scrollToYear(year, block = 'start') {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    document.getElementById(getElementId(year)).scrollIntoView({ block, behavior: reduceMotion ? 'instant' : 'smooth' });
}

function DecadeButtons() {
    const starts = getYears().filter(year => year === FIRST_YEAR || year % 10 === 0);

    return (
        <nav className='decades' aria-label='Jump to a decade'>
            {starts.map(year => (
                <button key={year} type='button' className='textButton' onClick={() => scrollToYear(year)}>
                    {Math.floor(year / 10) * 10}s
                </button>
            ))}
        </nav>
    );
}

function TimelineContent({ albums, onOpen }) {
    const [pickedYear, setPickedYear] = useState();
    const sections = getSections(albums);
    const emptyYears = sections.filter(section => section.albums.length === 0).map(section => section.id);

    // for deciding which year the next album should come from
    function pickYear() {
        const others = emptyYears.filter(year => year !== pickedYear);

        setPickedYear(pickRandom(others) ?? pickedYear);
    }

    // after the year has been drawn larger
    useEffect(() => {
        if (pickedYear) {
            scrollToYear(pickedYear, 'center');
        }
    }, [pickedYear]);

    function getClass(section) {
        return [
            'timelineYear',
            section.albums.length === 0 && 'empty',
            section.extra && 'extra',
            section.id === pickedYear && 'picked'
        ].filter(Boolean).join(' ');
    }

    return (
        <>
            <div className='timelineTools'>
                <DecadeButtons />
                {emptyYears.length > 0 && (
                    <button type='button' className='button' onClick={pickYear}>Pick a random empty year</button>
                )}
            </div>
            <p className='visuallyHidden' role='status'>{pickedYear && `Picked ${pickedYear}`}</p>
            {sections.map(section => (
                <section key={section.id} id={getElementId(section.id)} className={getClass(section)}>
                    <h2>{section.label}</h2>
                    <div className='timelineAlbums'>
                        {section.id === pickedYear && <p>Find an album from {pickedYear}</p>}
                        {section.albums.map(album => (
                            <AlbumCard key={album.album_id} album={album} showYear={Boolean(section.extra)} onClick={onOpen} />
                        ))}
                    </div>
                </section>
            ))}
        </>
    );
}

export default function Timeline() {
    const { data: albums, error, reload } = useApi('/backend/album');
    const saveScroll = useSavedScroll(albums !== undefined);

    return (
        <div className='page'>
            <title>Timeline</title>
            <h1>Timeline</h1>
            {error && <LoadError onRetry={reload}>The albums could not be loaded.</LoadError>}
            {!albums && !error && <Loading />}
            {albums && <TimelineContent albums={albums} onOpen={saveScroll} />}
        </div>
    );
}
