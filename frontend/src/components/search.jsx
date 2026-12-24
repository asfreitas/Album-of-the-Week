import { useState } from 'react';
import Button from 'react-bootstrap/Button';
import CardGroup from 'react-bootstrap/CardGroup';
import Form from 'react-bootstrap/Form';
import SelectableAlbum from './albums/selAlbum';
import { API_URL } from '../config';
import { getData } from '../helpers/fetch';

import './albums/styles/album.css';
import '../styles/search.css';

export default function Search() {
    const [searchQuery, setSearchQuery] = useState('');
    const [albums, setAlbums] = useState([]);
    const [searching, setSearching] = useState(false);
    const [message, setMessage] = useState('');

    async function handleSubmit(event) {
        event.preventDefault();
        setSearching(true);
        setMessage('');

        const results = await getData(API_URL + '/backend/addNew?q=' + encodeURIComponent(searchQuery));

        setAlbums(results ?? []);
        setSearching(false);
        if (!results) {
            setMessage('The search failed, please try again');
        }
        else if (results.length === 0) {
            setMessage('No albums found');
        }
    }

    return (
        <section className='searchMain'>
            <title>Find a New Album</title>
            <Form className='searchBar' onSubmit={handleSubmit}>
                <Form.Control
                    type='text'
                    placeholder='Search'
                    aria-label='Search'
                    value={searchQuery}
                    onChange={event => setSearchQuery(event.target.value)}
                />
                <Button variant='primary' type='submit' disabled={searching}>
                    {searching ? 'Searching...' : 'Submit'}
                </Button>
                {message && <p className='text-light mt-3' role='status'>{message}</p>}
            </Form>
            <CardGroup className='AlbumGrid justify-content-start'>
                {albums.map(album => (
                    <SelectableAlbum key={album.album_id} album={album} addAlbum />
                ))}
            </CardGroup>
        </section>
    );
}
