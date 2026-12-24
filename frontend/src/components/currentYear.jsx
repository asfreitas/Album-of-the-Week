import { useState } from 'react';
import Form from 'react-bootstrap/Form';
import Button from 'react-bootstrap/Button';
import AlbumList from './albumlist';
import { useApi } from '../hooks/useApi';

import '../styles/currentYear.css';

const FIRST_YEAR = 1965;
const LAST_YEAR = 2021;

// Picks a random year that doesn't have any albums yet
function getRandomYear(usedYears) {
    const unusedYears = Array.from(
        { length: LAST_YEAR - FIRST_YEAR + 1 },
        (_, index) => FIRST_YEAR + index
    ).filter(year => !usedYears.includes(year));

    return unusedYears[Math.floor(Math.random() * unusedYears.length)];
}

export default function CurrentYear() {
    const releaseYears = useApi('/backend/album/getYears');
    const weeklyAlbum = useApi('/backend/album/getWeeklyAlbum');
    const [selectedYear, setSelectedYear] = useState();
    const [newYear, setNewYear] = useState();

    if (!releaseYears || !weeklyAlbum) {
        return null;
    }

    const years = releaseYears.map(Number).sort((a, b) => a - b);
    const year = selectedYear ?? weeklyAlbum.releaseDate;

    return (
        <>
            <title>{`Albums - ${year}`}</title>
            <div className='getNewYear'>
                <Button onClick={() => setNewYear(getRandomYear(years))}>
                    Get a new year
                </Button>
                {newYear && <h4>{newYear}</h4>}
            </div>
            <Form className='dateSelect'>
                <Form.Select
                    name='years'
                    aria-label='Year'
                    value={year}
                    onChange={event => setSelectedYear(event.target.value)}
                >
                    {years.map(value => (
                        <option key={value} value={value}>{value}</option>
                    ))}
                </Form.Select>
            </Form>
            <AlbumList currentYear year={year} />
        </>
    );
}
