import '../styles/albuminfo.css';

export default function AlbumInfo({ user, date }) {
    return (
        <h4 className='albuminfo'>
            <div className='mb-3'>Chosen By: {user?.username}</div>
            <div>Release Year: {date}</div>
        </h4>
    );
}
