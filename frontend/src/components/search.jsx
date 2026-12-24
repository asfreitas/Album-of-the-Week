import { useState } from 'react';
import { useCookies } from 'react-cookie';
import Button from 'react-bootstrap/Button';
import CardGroup from 'react-bootstrap/CardGroup';
import Form from 'react-bootstrap/Form';
import SelectableAlbum from './albums/selAlbum';
import { API_URL } from '../config';
import { generateAlbum, getAlbums } from '../helpers/searchHelper';

import './albums/styles/album.css';
import '../styles/search.css';

export default function Search() {
    const [cookies] = useCookies(['token']);
    const [searchQuery, setSearchQuery] = useState('');
    const [albums, setAlbums] = useState([]);

    async function handleSubmit(event) {
        event.preventDefault();
        const url = API_URL + '/backend/addNew?q=' + searchQuery;
        const results = await getAlbums(url, cookies.token);
        setAlbums(results ? generateAlbum(results) : []);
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
                <Button variant='primary' type='submit'>
                    Submit
                </Button>
            </Form>
            <CardGroup className='AlbumGrid justify-content-start'>
                {albums.map(album => (
                    <SelectableAlbum key={album.album_id} album={album} addAlbum />
                ))}
            </CardGroup>
        </section>
    );
}
