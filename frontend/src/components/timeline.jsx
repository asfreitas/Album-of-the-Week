import { useEffect, useState } from 'react';
import ItemCard from './itemCard';
import { LoadError, Loading } from './status';
import { getPickableYears, getTimelineYears } from '../helpers/years';
import { useApi } from '../hooks/useApi';
import { useSavedScroll } from '../hooks/useScroll';

import '../styles/timeline.css';

// Every year gets a place on the timeline, also the empty ones in between
function getSections(items, years) {
    const byYear = Map.groupBy(items, item => Number(item.releaseDate));
    const unknown = items.filter(item => !item.releaseDate);

    return [
        ...years.map(year => ({ id: year, label: year, items: byYear.get(year) ?? [] })),
        ...(unknown.length > 0 ? [{ id: 'unknown', label: 'Unknown year', items: unknown, extra: true }] : [])
    ];
}

const pickRandom = list => list[Math.floor(Math.random() * list.length)];
const getElementId = id => `timeline-${id}`;

function scrollToYear(year, block = 'start') {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    document.getElementById(getElementId(year)).scrollIntoView({ block, behavior: reduceMotion ? 'instant' : 'smooth' });
}

function DecadeButtons({ years }) {
    const starts = years.filter((year, index) => index === 0 || year % 10 === 0);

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

function TimelineContent({ kind, items, onOpen }) {
    const [pickedYear, setPickedYear] = useState();
    const usedYears = items.filter(item => item.releaseDate).map(item => Number(item.releaseDate));
    // the picked year can be outside the years that have something
    const years = getTimelineYears(pickedYear ? [...usedYears, pickedYear] : usedYears);
    const emptyYears = getPickableYears(usedYears).filter(year => !usedYears.includes(year));

    // for deciding which year the next pick should come from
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
            section.items.length === 0 && 'empty',
            section.extra && 'extra',
            section.id === pickedYear && 'picked'
        ].filter(Boolean).join(' ');
    }

    return (
        <>
            <div className='timelineTools'>
                {years.length > 10 && <DecadeButtons years={years} />}
                {emptyYears.length > 0 && (
                    <button type='button' className='button' onClick={pickYear}>Pick a random empty year</button>
                )}
            </div>
            <p className='visuallyHidden' role='status'>{pickedYear && `Picked ${pickedYear}`}</p>
            {getSections(items, years).map(section => (
                <section key={section.id} id={getElementId(section.id)} className={getClass(section)}>
                    <h2>{section.label}</h2>
                    <div className='timelineItems'>
                        {section.id === pickedYear && <p>Find {kind.oneOf} from {pickedYear}</p>}
                        {section.items.map(item => (
                            <ItemCard
                                key={item[kind.idField]}
                                kind={kind}
                                item={item}
                                showYear={false}
                                onClick={onOpen}
                            />
                        ))}
                    </div>
                </section>
            ))}
        </>
    );
}

export default function Timeline({ kind }) {
    const { data: items, error, reload } = useApi(kind.api.all);
    const saveScroll = useSavedScroll(items !== undefined);
    const title = `${kind.name === 'movie' ? 'Movie' : 'Album'} timeline`;

    return (
        <div className='page'>
            <title>{title}</title>
            <h1>{title}</h1>
            {error && <LoadError onRetry={reload}>The {kind.plural} could not be loaded.</LoadError>}
            {!items && !error && <Loading />}
            {items && <TimelineContent kind={kind} items={items} onOpen={saveScroll} />}
        </div>
    );
}
